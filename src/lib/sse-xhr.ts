// XHR progressive-streaming transport for the opencode SSE event stream.
//
// Why XHR and not expo/fetch (upstream #336): Expo's fetch module delivers each
// network chunk through a SharedObject JNI path whose unbounded queue can abort
// the process under memory pressure. React Native's XMLHttpRequest delivers
// progress on the JS thread without that path while keeping the stream alive.
// Node tests have no XMLHttpRequest, so they use the fetch fallback instead.
import { dialStream, SSE_IDLE_TIMEOUT_MS } from "./sse.ts"
import { apiErrorFor } from "./api-error.ts"

/** Bound on retained responseText; past it the stream ends cleanly and the
 * events store's reconnect loop redials and resyncs. */
export const SSE_BUFFER_RECONNECT_LIMIT_CHARS = 4_000_000

/** Minimal structural shape of XMLHttpRequest this transport needs. */
export interface SseXhrLike {
  open: (method: string, url: string) => void
  setRequestHeader: (name: string, value: string) => void
  send: () => void
  abort: () => void
  readonly readyState: number
  readonly status: number
  readonly responseText: string
  onreadystatechange: (() => void) | null
  onprogress: (() => void) | null
  onload: (() => void) | null
  onerror: (() => void) | null
  onabort: (() => void) | null
}

export interface StreamSseOptions {
  url: string
  headers: Record<string, string>
  signal?: AbortSignal
  onActivity?: () => void
  // Test seams: production omits them and gets the platform XMLHttpRequest,
  // with the expo/fetch fallback when XMLHttpRequest does not exist.
  createXhr?: () => SseXhrLike
  fetchImpl?: (url: string, init: RequestInit) => Promise<Response>
  dialTimeoutMs?: number
  idleTimeoutMs?: number
  bufferLimitChars?: number
}

function defaultXhr(): SseXhrLike | null {
  const ctor = (globalThis as { XMLHttpRequest?: new () => SseXhrLike }).XMLHttpRequest
  return ctor ? new ctor() : null
}

function isHighSurrogate(code: number): boolean {
  return code >= 0xd800 && code <= 0xdbff
}

function now(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now()
}

async function* streamViaXhr(xhr: SseXhrLike, options: StreamSseOptions): AsyncGenerator<string> {
  const dialMs = options.dialTimeoutMs ?? 15_000
  const idleMs = options.idleTimeoutMs ?? SSE_IDLE_TIMEOUT_MS
  const limit = options.bufferLimitChars ?? SSE_BUFFER_RECONNECT_LIMIT_CHARS
  const hardLimit = limit + 512 * 1024
  const signal = options.signal
  if (signal?.aborted) return

  const queue: string[] = []
  let offset = 0
  let headersOk = false
  let settled = false
  let failure: Error | null = null
  let parentAborted = false
  let lastProgressAt = now()
  const dialDeadline = lastProgressAt + dialMs
  let dialTimer: ReturnType<typeof setTimeout> | undefined
  let wake: (() => void) | null = null

  const notify = () => {
    const pending = wake
    wake = null
    pending?.()
  }

  const settle = (error: Error | null) => {
    if (settled) return
    settled = true
    failure = error
    notify()
  }

  const checkHeaders = (): boolean => {
    if (headersOk || settled) return headersOk
    if (xhr.readyState < 2) return false
    const status = xhr.status
    if (status === 0) {
      settle(new Error("Network request failed"))
      xhr.abort()
      return false
    }
    if (status < 200 || status >= 300 || status === 204) {
      settle(apiErrorFor(status, `Failed to connect to event stream: ${status}`))
      xhr.abort()
      return false
    }
    headersOk = true
    clearTimeout(dialTimer)
    lastProgressAt = now()
    return true
  }

  const takeSlice = (final: boolean) => {
    const text = xhr.responseText
    if (text.length <= offset) return
    // Any growth is progress data (heartbeat bytes included) and resets the
    // idle watchdog, even if the new tail is a held-back surrogate half.
    options.onActivity?.()
    lastProgressAt = now()
    let end = text.length
    if (!final && isHighSurrogate(text.charCodeAt(end - 1))) end -= 1
    if (end <= offset) return
    const slice = text.slice(offset, end)
    offset = end
    queue.push(slice)
    if (final) return
    if (offset >= hardLimit || (offset >= limit && slice.endsWith("\n"))) {
      console.log(`[SSE] buffered ${offset} chars — reconnecting to bound stream memory`)
      settle(null)
      xhr.abort()
      return
    }
    notify()
  }

  xhr.onreadystatechange = () => {
    if (settled) return
    // No slice at DONE: on a network error RN overwrites responseText with the
    // error string before dispatching done, which would yield it as SSE data.
    checkHeaders()
  }
  xhr.onprogress = () => {
    if (settled) return
    if (!checkHeaders()) return
    takeSlice(false)
  }
  xhr.onload = () => {
    if (settled) return
    if (!checkHeaders()) return
    takeSlice(true)
    settle(null)
  }
  xhr.onerror = () => {
    if (settled) return
    settle(headersOk ? null : new Error("Network request failed"))
  }
  xhr.onabort = () => {
    if (settled) return
    settle(null)
  }

  const onParentAbort = () => {
    parentAborted = true
    settle(null)
    xhr.abort()
  }
  signal?.addEventListener("abort", onParentAbort)

  try {
    xhr.open("GET", options.url)
    for (const [name, value] of Object.entries(options.headers)) {
      xhr.setRequestHeader(name, value)
    }
    dialTimer = setTimeout(() => {
      if (settled || headersOk) return
      settle(new Error(`SSE dial timed out after ${dialMs / 1000}s — server not responding`))
      xhr.abort()
    }, dialMs)
    xhr.send()

    while (true) {
      while (queue.length > 0) {
        const slice = queue.shift() as string
        yield slice
        if (parentAborted) return
      }
      if (parentAborted) return
      if (settled) {
        if (failure) throw failure
        return
      }
      const current = now()
      const idleRemaining = idleMs - (current - lastProgressAt)
      if (headersOk && idleRemaining <= 0) {
        console.warn(`[SSE] no data for ${idleMs / 1000}s — dropping dead stream`)
        settle(new Error("Event stream idle — no heartbeat received"))
        xhr.abort()
        continue
      }
      const waitMs = Math.max(headersOk ? idleRemaining : dialDeadline - current, 1)
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => {
          wake = null
          resolve()
        }, waitMs)
        wake = () => {
          clearTimeout(timer)
          resolve()
        }
      })
    }
  } finally {
    clearTimeout(dialTimer)
    signal?.removeEventListener("abort", onParentAbort)
    xhr.onreadystatechange = null
    xhr.onprogress = null
    xhr.onload = null
    xhr.onerror = null
    xhr.onabort = null
    if (!settled) xhr.abort()
  }
}

type ReadResult = { done?: boolean; value?: Uint8Array }

async function readWithIdleTimeout(reader: { read: () => Promise<ReadResult>; cancel?: () => Promise<void> }, ms: number): Promise<ReadResult | "idle"> {
  let timer: ReturnType<typeof setTimeout> | undefined
  // Swallow a late rejection from the losing read so it cannot become an
  // unhandled rejection after the idle timeout wins.
  const read = reader.read().catch(() => ({ done: true, value: undefined }))
  try {
    return await Promise.race([
      read,
      new Promise<"idle">((resolve) => {
        timer = setTimeout(() => resolve("idle"), ms)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

async function* streamViaFetch(options: StreamSseOptions): AsyncGenerator<string> {
  const fetchImpl = options.fetchImpl
  if (!fetchImpl) throw new Error("No SSE transport available")
  const dialMs = options.dialTimeoutMs ?? 15_000
  const idleMs = options.idleTimeoutMs ?? SSE_IDLE_TIMEOUT_MS
  const response = await dialStream(fetchImpl, options.url, { headers: options.headers, signal: options.signal }, dialMs)
  if (!response.ok || !response.body) {
    throw apiErrorFor(response.status, `Failed to connect to event stream: ${response.status}`)
  }
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  try {
    while (true) {
      const chunk = await readWithIdleTimeout(reader as { read: () => Promise<ReadResult>; cancel?: () => Promise<void> }, idleMs)
      if (chunk === "idle") {
        console.warn(`[SSE] no data for ${idleMs / 1000}s — dropping dead stream`)
        void reader.cancel?.().catch(() => {})
        throw new Error("Event stream idle — no heartbeat received")
      }
      const { done, value } = chunk
      if (done) break
      options.onActivity?.()
      const text = decoder.decode(value ?? new Uint8Array(), { stream: true })
      if (text) yield text
    }
  } finally {
    try {
      reader.releaseLock()
    } catch {}
  }
}

/** Stream SSE text slices from XHR when available, otherwise from expo/fetch. */
export async function* streamSseText(options: StreamSseOptions): AsyncGenerator<string> {
  const xhr = options.createXhr ? options.createXhr() : defaultXhr()
  if (xhr) {
    yield* streamViaXhr(xhr, options)
    return
  }
  yield* streamViaFetch(options)
}
