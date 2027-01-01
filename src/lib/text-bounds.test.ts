import { test } from "node:test"
import assert from "node:assert/strict"
import { MAX_TEXT_CHARS, boundForDisplay, chunkText } from "./text-bounds.ts"

test("chunkText returns ordinary text unchanged", () => {
  assert.deepEqual(chunkText("hello world"), ["hello world"])
})

test("chunkText is lossless and keeps chunks within the cap", () => {
  const text = Array.from({ length: 500 }, (_, i) => `word${i}`).join(" ")
  const chunks = chunkText(text, 100)
  assert.equal(chunks.join(""), text)
  assert.ok(chunks.length > 1)
  for (const chunk of chunks) assert.ok(chunk.length <= 100)
})

test("chunkText does not split a surrogate pair at the boundary", () => {
  const emoji = "😀" // two UTF-16 code units
  const text = "a".repeat(9) + emoji + "b".repeat(5)
  const chunks = chunkText(text, 10)
  assert.equal(chunks.join(""), text)
  for (const chunk of chunks) {
    const first = chunk.charCodeAt(0)
    const last = chunk.charCodeAt(chunk.length - 1)
    assert.ok(!(last >= 0xd800 && last <= 0xdbff), "chunk must not end on a high surrogate")
    assert.ok(!(first >= 0xdc00 && first <= 0xdfff), "chunk must not start on a low surrogate")
  }
})

test("chunkText never exceeds MAX_TEXT_CHARS by default", () => {
  const chunks = chunkText("x".repeat(MAX_TEXT_CHARS * 2 + 3))
  assert.ok(chunks.every((chunk) => chunk.length <= MAX_TEXT_CHARS))
  assert.equal(chunks.join(""), "x".repeat(MAX_TEXT_CHARS * 2 + 3))
})

test("boundForDisplay leaves short text and trims long text at the cap", () => {
  assert.equal(boundForDisplay("short", 10), "short")
  assert.equal(boundForDisplay("abcdefghij", 5), "abcde")
  const text = "a".repeat(9) + "😀"
  assert.equal(boundForDisplay(text, 10), "a".repeat(9), "must not end on half an emoji")
})
