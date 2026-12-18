import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const source = fs.readFileSync(
  fileURLToPath(new URL('../../src/views/indicator-ide/index.vue', import.meta.url)),
  'utf8'
)

test('watchlist selector searches option content beyond its internal key', () => {
  assert.match(source, /:filter-option="filterWatchlistOption"[\s\S]*?option-filter-prop="children"/)
  assert.match(source, /filterWatchlistOption \(input, option\)[\s\S]*?props\.label[\s\S]*?props\.title[\s\S]*?childText/)
})

test('watchlist actions require explicit selection when focus moves to Quick Trade', () => {
  const selector = source.match(/<a-select\s+[^>]*:value="toolbarSelectedKey"[^>]*>/)?.[0]
  assert.ok(selector)
  // Ant Design Vue also emits change on blur when the only match is the add action.
  assert.match(selector, /@select="handleWatchlistChange"/)
  assert.doesNotMatch(selector, /@change=/)
})

test('indicator selector exposes a localized search field and filters the rendered list', () => {
  assert.match(source, /v-model="indicatorSearchQuery"/)
  assert.match(source, /:placeholder="\$t\('community\.searchPlaceholder'\)"/)
  assert.match(source, /v-else-if="!filteredIndicators\.length"[\s\S]*?aiAssetAnalysis\.search\.noResults/)
  assert.match(source, /v-for="ind in filteredIndicators"/)
  assert.match(source, /filteredIndicators \(\)[\s\S]*?indicatorSearchQuery[\s\S]*?indicatorDisplayName\(indicator\)/)
})
