import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"

const root = new URL("../../", import.meta.url)
const rules = readFileSync(new URL("android/app/proguard-rules.pro", root), "utf8")
const plugin = readFileSync(new URL("plugins/with-native-customizations.js", root), "utf8")

test("release R8 keeps Expo modules, including SecureStore reflection entry points", () => {
  assert.match(rules, /-keep class expo\.modules\.\*\* \{ \*; \}/)
})

test("prebuild re-applies the Expo keep rule", () => {
  assert.match(plugin, /withProguardKeepRules/)
  assert.match(plugin, /-keep class expo\.modules\.\*\* \{ \*; \}/)
})
