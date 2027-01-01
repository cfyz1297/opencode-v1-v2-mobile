import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import { fileURLToPath } from "node:url"
import vm from "node:vm"
import ts from "typescript"
import { createStore } from "zustand/vanilla"
import { keepLoadedHistory, messageLimitForTurns, trimToTurns } from "./message-page.ts"
import { applyPartDelta, reconcileTemps } from "./message-merge.ts"
import { mergeSessionUpdate, withSessionUsage } from "./session-usage.ts"

const SESSION = "ses_refresh"

const row = (n: number) => ({
  info: { id: `m${String(n).padStart(3, "0")}`, sessionID: SESSION, role: "assistant", time: { created: n } },
  parts: [{ id: `p${n}`, messageID: `m${String(n).padStart(3, "0")}`, type: "text", text: `t${n}` }],
})

const history = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => row(from + i))

function harness(pageSize: number, previous: ReturnType<typeof history>) {
  const requests: Array<{ limit?: number } | undefined> = []
  let next: Promise<ReturnType<typeof history>> = Promise.resolve([])
  const client = {
    session: {
      messages: async (_id: string, params?: { limit?: number }) => {
        requests.push(params)
        return next
      },
      allMessages: async () => next,
    },
  }
  const connections = createStore(() => ({
    activeConnection: { id: "conn", url: "https://example.test" },
    client,
    clientForDirectory: () => client,
  }))
  const source = fs.readFileSync(fileURLToPath(new URL("../stores/sessions.ts", import.meta.url).href), "utf8")
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const exports: Record<string, any> = {}
  const deps: Record<string, unknown> = {
    zustand: { create: createStore },
    "../lib/sdk": { ApiError: class ApiError extends Error {} },
    "./connections": { useConnections: connections },
    "./settings": { useSettings: { getState: () => ({ pageSize }) } },
    "../lib/prompt-from-parts": { extractPromptFromParts: () => ({ text: "" }) },
    "../lib/message-merge": { reconcileTemps, applyPartDelta },
    "../lib/session-usage": { mergeSessionUpdate, withSessionUsage },
    "../lib/session-load-reconcile": {
      isColdSessionLoad: () => false,
      isLiveEventForSession: () => true,
    },
    "../lib/part-batch": { createPartBatcher: () => ({ push: () => {}, dispose: () => {} }) },
    "../lib/part-order": { shouldApplyPartUpdate: () => true },
    "../lib/message-page": { keepLoadedHistory, messageLimitForTurns, trimToTurns, countTurns: () => 0, isWholeSession: () => false },
    "../lib/history-storage": { offlineHistory: { remove: async () => {} } },
    "../lib/keep-alive": { setKeepAlive: () => {} },
    "../lib/file-attachment": { promptFileUrl: (f: { mime: string; uri: string }) => f.uri },
  }
  vm.runInNewContext(code, {
    exports,
    require: (name: string) => {
      assert.ok(name in deps, name)
      return deps[name]
    },
    console: { log: () => {}, warn: () => {}, error: () => {} },
    setTimeout,
    clearTimeout,
  })
  const store = exports.useSessions
  const parsed = {
    messages: previous.map((r) => r.info),
    parts: Object.fromEntries(previous.map((r) => [r.info.id, r.parts])),
  }
  store.setState({ currentSession: { id: SESSION, title: "refresh" }, ...parsed })
  return { store, requests, respond: (rows: ReturnType<typeof history>) => (next = Promise.resolve(rows)) }
}

test("a foreground refresh keeps the history already on screen", async () => {
  const h = harness(3, history(1, 120))
  // The server's default page is 50; the request must ask for the configured
  // page instead (3 prompts -> 60 messages) and keep the older 60 on screen.
  h.respond(history(61, 120))
  await h.store.getState().refreshMessages()
  assert.equal(h.requests[0]?.limit, 60)
  assert.deepEqual(
    h.store.getState().messages.map((m: { id: string }) => m.id),
    history(1, 120).map((r) => r.info.id),
    "older messages (and the subagent cards they carry) must survive a resume refresh",
  )
})

test("a resync page cannot replace the loaded transcript with its newest slice", () => {
  const h = harness(10, history(1, 120))
  h.store.getState().applyServerMessages(history(71, 120))
  assert.equal(h.store.getState().messages.length, 120)
})

test("a slow refresh for the previous session cannot overwrite the one now open", async () => {
  const h = harness(3, history(1, 120))
  h.respond(history(61, 120))
  const slow = h.store.getState().refreshMessages()
  h.store.setState({ currentSession: { id: "ses_other", title: "other" }, messages: [] })
  await slow
  assert.deepEqual(h.store.getState().messages, [], "another session's refresh must not land here")
})

test("a streamed message.part.delta appends to the matching part", () => {
  const h = harness(3, history(1, 2))
  h.store.getState().handleEvent({
    type: "message.part.delta",
    properties: { sessionID: SESSION, messageID: "m001", partID: "p1", field: "text", delta: " world" },
  })
  assert.equal(h.store.getState().parts.m001[0].text, "t1 world")
})

test("session.usage updates the open session and a later session.updated keeps it", () => {
  const h = harness(3, history(1, 2))
  h.store.setState({ sessions: [{ id: SESSION, title: "old" }] })
  h.store.getState().handleEvent({
    type: "session.usage",
    properties: { sessionID: SESSION, cost: 1.25, tokens: { input: 2, output: 3 } },
  })
  assert.equal(h.store.getState().currentSession.cost, 1.25)
  assert.equal(h.store.getState().sessions[0].cost, 1.25)
  h.store.getState().handleEvent({
    type: "session.updated",
    properties: { info: { id: SESSION, title: "renamed" } },
  })
  assert.equal(h.store.getState().currentSession.title, "renamed")
  assert.equal(h.store.getState().currentSession.cost, 1.25)
  assert.deepEqual(h.store.getState().sessions[0].tokens, { input: 2, output: 3 })
})

test("message.removed drops the message and its parts from the open transcript", () => {
  const h = harness(3, history(1, 2))
  h.store.getState().handleEvent({ type: "message.removed", properties: { sessionID: SESSION, messageID: "m001" } })
  assert.deepEqual(h.store.getState().messages.map((m: { id: string }) => m.id), ["m002"])
  assert.equal(h.store.getState().parts.m001, undefined)
})
