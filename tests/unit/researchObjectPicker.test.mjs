import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const compiler = require('vue/compiler-sfc')
const source = fs.readFileSync(new URL('../../src/views/ai-analysis/components/ResearchObjectPicker.vue', import.meta.url), 'utf8')
const descriptor = compiler.parse({ source })
const ast = compiler.compileScript(descriptor, { id: 'research-object-picker' }).scriptAst
const methods = ast.find(node => node.type === 'ExportDefaultDeclaration').declaration.properties.find(node => node.key.name === 'methods').value.properties
const pickerMethods = methods.filter(node => ['load', 'scheduleSearch'].includes(node.key.name))
  .map(node => descriptor.script.content.slice(node.start, node.end)).join(',')
function workspace (api = async () => ({ code: 1, data: [] }), formatTime = () => '') {
  return {
    ...new Function('searchAssets', 'getScriptSourceList', 'getStrategyBacktestHistory', 'formatBacktestTime',
      `return ({ ${pickerMethods} })`)(api, api, api, formatTime),
    $i18n: { locale: 'zh-CN' },
    markets: [{ value: 'HKStock' }], $t: key => key,
    kind: 'symbol', query: '', watchlist: [], sequence: 0, results: [], loading: false, error: false
  }
}
test('initial symbols use watchlist without a remote call', async () => {
  const vm = workspace(() => { throw new Error('unexpected call') })
  vm.watchlist = [{ market: 'Crypto', symbol: 'BTC/USDT', name: 'BTC' }]
  await vm.load()
  assert.equal(vm.results[0].label, 'BTC/USDT')
  assert.equal(vm.error, false)
})
test('search can resolve an asset outside the watchlist', async () => {
  const vm = workspace(async ({ keyword, market }) => {
    assert.equal(market, 'HKStock')
    return { code: 1, data: [{ market, symbol: keyword }] }
  })
  vm.query = '0700'
  await vm.load()
  assert.equal(vm.results[0].symbol, '0700')
})
test('strategy and backtest envelopes preserve typed IDs and support filtering', async () => {
  const vm = workspace(async () => ({ code: 1, data: { items: [{ id: 149, name: 'SuperTrend' }] } }))
  vm.kind = 'strategy'
  vm.query = '149'
  await vm.load()
  assert.equal(vm.results[0].id, 149)
  assert.equal(vm.results[0].kind, 'strategy')
  assert.equal(vm.results[0].detail, '#149')
})
test('backtest references display and match the same date as local history', async () => {
  const created = '2026-12-13T20:40:51Z'
  const vm = workspace(async () => ({ code: 1, data: [{ id: 123, created_at: created, timeframe: '4h' }] }), (value, options) => {
    assert.equal(value, created)
    assert.equal(options.locale, 'zh-CN')
    return '2026/12/14 04:40'
  })
  vm.kind = 'backtest'
  vm.query = '12/14'
  await vm.load()
  assert.equal(vm.results[0].detail, '4h · 2026/12/14 04:40')
  assert.equal(vm.results[0].created_at, created)
})
test('typing invalidates clickable stale results before the next request starts', async () => {
  let finish
  const vm = workspace(() => new Promise(resolve => { finish = resolve }))
  vm.kind = 'strategy'
  const pending = vm.load()
  vm.results = [{ id: 12 }]
  vm.query = '123'
  vm.scheduleSearch()
  clearTimeout(vm.timer)
  assert.deepEqual(vm.results, [])
  finish({ code: 1, data: [{ id: 12 }] })
  await pending
  assert.deepEqual(vm.results, [])
  assert.equal(vm.loading, true)
})
test('late results cannot overwrite a newer search', async () => {
  let finish
  let calls = 0
  const vm = workspace(() => ++calls === 1 ? new Promise(resolve => { finish = resolve }) : Promise.resolve({ code: 1, data: [{ symbol: 'AAPL', market: 'USStock' }] }))
  vm.query = 'BTC'
  const pending = vm.load()
  vm.query = 'AAPL'
  await vm.load()
  finish({ code: 1, data: [{ symbol: 'BTC/USDT', market: 'Crypto' }] })
  await pending
  assert.equal(vm.results[0].symbol, 'AAPL')
})
test('load failure is not misrepresented as no matches and retry recovers', async () => {
  let calls = 0
  const vm = workspace(async () => ++calls === 1 ? { code: 0 } : { code: 1, data: [] })
  vm.kind = 'backtest'
  await vm.load()
  assert.equal(vm.error, true)
  assert.equal(vm.loading, false)
  await vm.load()
  assert.equal(vm.error, false)
  assert.deepEqual(vm.results, [])
})

test('selected objects use type-aware identity and distinguish market products', () => {
  const node = methods.find(node => node.key.name === 'isSelected')
  const vm = {
    ...new Function(`return ({ ${descriptor.script.content.slice(node.start, node.end)} })`)(),
    selected: [{ kind: 'strategy', id: 149 }],
    selectedSymbol: { market: 'Crypto', symbol: 'BTC/USDT', product_type: 'spot' }
  }
  assert.equal(vm.isSelected({ kind: 'strategy', id: '149' }), true)
  assert.equal(vm.isSelected({ kind: 'backtest', id: 149 }), false)
  assert.equal(vm.isSelected({ kind: 'symbol', market: 'Crypto', symbol: 'BTC/USDT', product_type: 'spot' }), true)
  assert.equal(vm.isSelected({ kind: 'symbol', market: 'Crypto', symbol: 'BTC/USDT', product_type: 'swap' }), false)
  assert.match(source, /:aria-pressed="isSelected\(item\)"/)
})
