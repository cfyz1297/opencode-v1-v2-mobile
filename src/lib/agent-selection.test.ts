import { test } from "node:test"
import assert from "node:assert/strict"
import { resolveSendAgent } from "./agent-selection.ts"

const agents = [
  { id: "build", name: "Build" },
  { id: "review", name: "Review" },
]

test("a known agent id is sent unchanged", () => {
  assert.equal(resolveSendAgent("review", agents), "review")
})

test("a known display name resolves to the server id", () => {
  assert.equal(resolveSendAgent("Review", agents), "review")
})

test("an agent missing from the current project's catalog is dropped", () => {
  assert.equal(resolveSendAgent("stale", agents), undefined)
})

test("an empty catalog keeps the server default", () => {
  assert.equal(resolveSendAgent("build", []), undefined)
  assert.equal(resolveSendAgent("", agents), undefined)
})
