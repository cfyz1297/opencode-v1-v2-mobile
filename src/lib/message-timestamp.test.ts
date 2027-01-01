import { test } from "node:test"
import assert from "node:assert/strict"
import { formatMessageTimestamp } from "./message-timestamp.ts"

test("formats a valid timestamp in the requested locale", () => {
  const ts = Date.UTC(2027, 0, 1, 12, 30)
  const out = formatMessageTimestamp(ts, "en-US")
  assert.ok(out && /2027/.test(out), `expected a formatted date, got ${out}`)
})

test("returns undefined for missing or invalid timestamps", () => {
  assert.equal(formatMessageTimestamp(0), undefined)
  assert.equal(formatMessageTimestamp(-1), undefined)
  assert.equal(formatMessageTimestamp(Number.NaN), undefined)
})
