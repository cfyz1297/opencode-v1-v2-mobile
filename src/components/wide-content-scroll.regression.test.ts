import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import path from "node:path"

// GitHub issue #21 ("QA: verify DiffView + CodeBlock horizontal-scroll
// on-device with a populated diff"). The underlying fixes were:
//   - src/components/chat/DiffView.tsx: wrap diff lines in a horizontal
//     ScrollView (previously truncated with numberOfLines={1}).
//   - src/components/markdown/CodeBlock.tsx: wrap code in a horizontal
//     ScrollView (previously long lines wrapped/mangled).
//
// This repo's runtime is React Native, so these components can't be rendered
// with node:test (no react-test-renderer / RN jest preset is set up here —
// see package.json's "test" script, which only globs plain .test.ts files).
// Instead of skipping component-level coverage, this test reads the actual
// .tsx source and asserts on its structure: it's a plain-text/regex check,
// but it directly targets the two markers that would prove a regression —
// (a) the ScrollView wiring, (b) reintroducing line-truncation — so it can't
// pass on a source file where the fix was reverted.

function readComponent(relativePath: string): string {
  const dir = path.dirname(fileURLToPath(import.meta.url))
  return readFileSync(path.join(dir, relativePath), "utf8")
}

test("DiffView wraps diff lines in the shared horizontal-scroll ScrollView", () => {
  const src = readComponent("chat/DiffView.tsx")
  assert.match(src, /<ScrollView\s+\{\.\.\.WIDE_CONTENT_SCROLL_CONFIG\}/)
  assert.doesNotMatch(src, /numberOfLines/, "DiffView must not truncate diff line text with numberOfLines")
})

test("CodeBlock wraps code in the shared horizontal-scroll ScrollView", () => {
  const src = readComponent("markdown/CodeBlock.tsx")
  assert.match(src, /<ScrollView\s+\{\.\.\.WIDE_CONTENT_SCROLL_CONFIG\}/)
  assert.doesNotMatch(src, /numberOfLines/, "CodeBlock must not truncate code text with numberOfLines")
})

test("CodeBlock bounds huge code blocks without dropping content", () => {
  const src = readComponent("markdown/CodeBlock.tsx")
  assert.match(src, /MAX_INITIAL_LINES/, "large blocks mount only an initial window")
  assert.match(src, /chunkText\(line\)/, "long lines split into bounded Text chunks")
  assert.match(src, /Clipboard\.setStringAsync\(code\)/, "Copy still receives the raw code")
  assert.match(src, /code-block-expand/, "the rest is reachable by an expand action")
})

test("DiffView and CodeBlock both source the config from the shared, unit-tested module", () => {
  const diffView = readComponent("chat/DiffView.tsx")
  const codeBlock = readComponent("markdown/CodeBlock.tsx")
  assert.match(diffView, /from ["']\.\.\/\.\.\/lib\/scroll-config["']/)
  assert.match(codeBlock, /from ["']\.\.\/\.\.\/lib\/scroll-config["']/)
})

test("a swipe inside an expanded tool card cannot collapse it", () => {
  // The card used to be one TouchableOpacity, so a drag or a tap on the diff
  // bubbled up as a press and toggled the card shut while the user was trying
  // to scroll the code horizontally. Only the header may be pressable.
  const src = readComponent("chat/ToolCallCard.tsx")
  const pressableStart = src.indexOf("<TouchableOpacity")
  const pressableEnd = src.indexOf("</TouchableOpacity>")
  assert.ok(pressableStart >= 0 && pressableEnd > pressableStart)
  const pressable = src.slice(pressableStart, pressableEnd)
  assert.ok(pressable.includes("<View style={s.header}"), "the header is inside the pressable")
  assert.ok(!pressable.includes("ToolDetail"), "the expanded detail is outside the pressable")
})
