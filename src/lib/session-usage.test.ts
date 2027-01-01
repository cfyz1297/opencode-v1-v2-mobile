import { test } from "node:test"
import assert from "node:assert/strict"
import { mergeSessionUpdate, withSessionUsage } from "./session-usage.ts"
import type { Session } from "./sdk.ts"

const base = { id: "s1", title: "one" } as Session

test("an update without usage keeps the cumulative usage already known", () => {
  const prior = { ...base, cost: 1.5, tokens: { input: 10, output: 5 } } as Session
  const next = mergeSessionUpdate(prior, { ...base, title: "renamed" })
  assert.equal(next.title, "renamed")
  assert.equal(next.cost, 1.5)
  assert.deepEqual(next.tokens, { input: 10, output: 5 })
})

test("an update carrying usage replaces it", () => {
  const prior = { ...base, cost: 1.5 } as Session
  const next = mergeSessionUpdate(prior, { ...base, cost: 2, tokens: { input: 1, output: 1 } })
  assert.equal(next.cost, 2)
  assert.deepEqual(next.tokens, { input: 1, output: 1 })
})

test("session usage merges only the fields present and never touches messages", () => {
  const withCost = withSessionUsage(base, { cost: 0.4 })
  assert.equal(withCost.cost, 0.4)
  assert.equal(withCost.tokens, undefined)
  const withTokens = withSessionUsage(withCost, { tokens: { input: 2, output: 3 } })
  assert.equal(withTokens.cost, 0.4)
  assert.deepEqual(withTokens.tokens, { input: 2, output: 3 })
})
