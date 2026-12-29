import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { mergeResearchReference, researchRequest } from '../../src/views/ai-analysis/components/researchComposer.mjs'
const source = fs.readFileSync(new URL('../../src/views/ai-analysis/components/CopilotWorkbench.vue', import.meta.url), 'utf8')
const t = key => key

test('conversation messages, composer and followups share a responsive width and gutter', () => {
  const styles = fs.readFileSync(new URL('../../src/views/ai-analysis/components/research-composer.less', import.meta.url), 'utf8')
  assert.match(styles, /\.messages\s*\{[^}]*padding: 24px var\(--research-composer-gutter\)/)
  assert.match(styles, /\.message\s*\{[^}]*max-width: var\(--research-composer-width\)/)
  assert.match(styles, /\.followup-suggestions\s*\{[^}]*width: 100%;[^}]*max-width: var\(--research-composer-width\)/)
  assert.match(source, /ref="messages"[\s\S]*?<\/article>\s*<div [^>]*class="followup-suggestions"/)
  assert.match(styles, /\.composer \.composer-box\s*\{[^}]*max-width: var\(--research-composer-width\)/)
  assert.match(styles, /@container \(max-width: 600px\)[\s\S]*--research-composer-gutter: 12px/)
  assert.match(styles, /\.chat-panel--empty \.composer \{ --research-composer-width: 880px;/)
  assert.match(styles, /\.composer > \.equity-evidence\s*\{[^}]*max-width: var\(--research-composer-width\); margin-inline: auto;/)
})

test('questions without selections need no default symbol', () => {
  assert.equal(researchRequest('  Compare market conditions  ', [], t), 'Compare market conditions')
  const load = source.match(/async loadWatchlist[\s\S]*?async refreshWatchlist/)[0]
  assert.doesNotMatch(load, /applyDefaultWatchSymbol/)
})
test('owned strategy and backtest references reach the actual sent message', () => {
  const text = researchRequest('Why the losses?', [
    { kind: 'strategy', id: 149, label: 'SuperTrend' },
    { kind: 'backtest', id: 118, label: '#118 · SuperTrend' }
  ], t)
  assert.match(text, /source_id=149/)
  assert.match(text, /run_id=118/)
  assert.match(source, /const content = appendPastedText\(researchRequest\(this.draft, this.researchReferences/)
  assert.match(source, /content: content \|\|/)
})
test('reference identity distinguishes resource types and prevents duplicates', () => {
  const item = { kind: 'strategy', id: 149, label: 'SuperTrend' }
  const list = mergeResearchReference([], item)
  assert.equal(mergeResearchReference(list, { ...item }).length, 1)
  assert.equal(mergeResearchReference(list, { ...item, kind: 'backtest' }).length, 2)
})
test('symbol context does not silently prepend an asset to a question', () => {
  assert.equal(researchRequest('Analyze AAPL', [{ kind: 'symbol', symbol: 'BTC/USDT' }], t), 'Analyze AAPL')
  assert.match(source, /const resolved = locked \|\| this\.normalizeSymbolOption\(resolvedSymbol\)/)
  assert.match(source, /const active = resolved \|\| selected/)
})
test('new chat clears references and asset context; chips are removable', () => {
  assert.match(source, /newSession \(\) \{[\s\S]*?this.clearResearchSymbol\(\)[\s\S]*?this.researchReferences = \[\]/)
  assert.match(source, /@click="removeResearchReference\(item\)"/)
  assert.match(source, /@click="clearResearchSymbol"/)
})
test('starters fill drafts, the picker and watchlist do not send requests', () => {
  assert.match(source, /@click="usePrompt\(\$t\('researchComposer\.' \+ item.key \+ 'Prompt'\)\)"/)
  const select = source.match(/selectResearchObject \(item\) \{[\s\S]*?\n    \},/)[0]
  assert.doesNotMatch(select, /sendMessage|executeProfessionalAnalysis/)
  assert.match(source, /if \(!event.isComposing && !this.objectPickerVisible\) return this.sendMessage\(\)/)
})
