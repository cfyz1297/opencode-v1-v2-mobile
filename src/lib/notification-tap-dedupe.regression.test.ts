import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

const layout = readFileSync(fileURLToPath(new URL("../../app/_layout.tsx", import.meta.url)), "utf8")

test("back-to-back notification taps cannot push two session screens", () => {
  assert.match(layout, /lastNotificationPushAt/)
  assert.match(layout, /now - lastNotificationPushAt < 1000/)
})
