import { test } from "node:test"
import assert from "node:assert/strict"
import { isAuthError } from "./api-error.ts"
import { streamSseText, type SseXhrLike } from "./sse-xhr.ts"

class FakeXhr implements SseXhrLike {
  readyState = 0
  status = 0
  responseText = ""
  onreadystatechange: (() => void) | null = null
  onprogress: (() => void) | null = null
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  onabort: (() => void) | null = null
  method = ""
  url = ""
  headers: Record<string, string> = {}
  aborted = false
  private readonly script: (xhr: FakeXhr) => void
  constructor(script: (xhr: FakeXhr) => void) {
    this.script = script
  }
  open(method: string, url: string) {
    this.method = method
    this.url = url
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value
  }
  send() {
    this.script(this)
  }
  abort() {
    this.aborted = true
    this.onabort?.()
  }
  headersOk(status: number) {
    this.readyState = 2
    this.status = status
    this.onreadystatechange?.()
  }
  progress(text: string) {
    this.readyState = 3
    this.responseText = text
    this.onprogress?.()
  }
  finish() {
    this.readyState = 4
    this.onload?.()
  }
}

async function collect(gen: AsyncGenerator<string>): Promise<string[]> {
  const out: string[] = []
  for await (const slice of gen) out.push(slice)
  return out
}

test("XHR streaming yields each new response slice and reports activity", async () => {
  let header = ""
  const xhr = new FakeXhr((x) => {
    x.headersOk(200)
    queueMicrotask(() => {
      x.progress("data: one\n")
      x.progress("data: one\ndata: two\n")
      x.finish()
    })
  })
  let activity = 0
  const chunks = await collect(
    streamSseText({
      url: "http://example.test/api/event",
      headers: { Authorization: "Basic abc" },
      createXhr: () => xhr,
      onActivity: () => {
        activity += 1
      },
    }),
  )
  assert.equal(xhr.method, "GET")
  assert.equal(xhr.headers.Authorization, "Basic abc")
  assert.equal(chunks.join(""), "data: one\ndata: two\n")
  assert.ok(activity >= 2)
})

test("XHR streaming maps non-2xx responses to the API error type", async () => {
  const xhr = new FakeXhr((x) => {
    x.headersOk(401)
    x.onload?.()
  })
  await assert.rejects(
    collect(streamSseText({ url: "http://example.test/api/event", headers: {}, createXhr: () => xhr })),
    (err: unknown) => isAuthError(err),
  )
})

test("XHR streaming drops an idle stream after the heartbeat deadline", async () => {
  const xhr = new FakeXhr((x) => {
    x.headersOk(200)
  })
  await assert.rejects(
    collect(
      streamSseText({
        url: "http://example.test/api/event",
        headers: {},
        createXhr: () => xhr,
        dialTimeoutMs: 1000,
        idleTimeoutMs: 20,
      }),
    ),
    /idle/i,
  )
})

test("XHR streaming reconnects cleanly once responseText hits the buffer cap", async () => {
  const xhr = new FakeXhr((x) => {
    x.headersOk(200)
    queueMicrotask(() => {
      x.progress("data: 123456789\n")
    })
  })
  const chunks = await collect(
    streamSseText({
      url: "http://example.test/api/event",
      headers: {},
      createXhr: () => xhr,
      bufferLimitChars: 10,
    }),
  )
  assert.equal(chunks.join(""), "data: 123456789\n")
  assert.equal(xhr.aborted, true)
})

test("aborting the parent signal ends XHR streaming cleanly", async () => {
  const controller = new AbortController()
  const xhr = new FakeXhr((x) => {
    x.headersOk(200)
    queueMicrotask(() => controller.abort())
  })
  const chunks = await collect(
    streamSseText({
      url: "http://example.test/api/event",
      headers: {},
      signal: controller.signal,
      createXhr: () => xhr,
    }),
  )
  assert.deepEqual(chunks, [])
  assert.equal(xhr.aborted, true)
})
