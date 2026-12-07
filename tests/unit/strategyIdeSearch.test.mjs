import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const source = fs.readFileSync(
  fileURLToPath(new URL('../../src/views/strategy-ide/index.vue', import.meta.url)),
  'utf8'
)

test('strategy source picker exposes a localized search field and filters the rendered list', () => {
  assert.match(source, /v-model="strategySearchQuery"/)
  assert.match(source, /:placeholder="\$t\('strategyCenter\.console\.searchPlaceholder'\)"/)
  assert.match(source, /v-else-if="!filteredScriptOptions\.length"[\s\S]*?strategyIde\.marketPicker\.empty/)
  assert.match(source, /v-for="item in filteredScriptOptions"/)
  assert.match(source, /filteredScriptOptions \(\)[\s\S]*?strategySearchQuery[\s\S]*?optionLabel/)
})
