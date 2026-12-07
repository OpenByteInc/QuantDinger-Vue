import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import moment from 'moment'

test('fundamental API uses market synchronization without retired universe endpoints', () => {
  const source = fs.readFileSync(new URL('../../src/api/factor.js', import.meta.url), 'utf8')
  assert.ok(!source.includes('/fundamentals/universe'))
  assert.ok(!source.includes('UniverseFundamentals'))
  assert.ok(source.includes('/fundamentals/market/'))
})

function harness (fetch, sync = async () => ({ code: 1 })) {
  const source = fs.readFileSync(new URL('../../src/views/settings/FundamentalSyncPanel.vue', import.meta.url), 'utf8')
  const script = source.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/^import .*$/gm, '').replace('export default', 'component =')
  const context = { moment, getMarketFundamentals: fetch, syncMarketFundamentals: sync, clearTimeout, setTimeout }
  vm.runInNewContext(script, context)
  const options = context.component
  const state = { ...options.data(), $t: key => key, running: false }
  Object.entries(options.methods).forEach(([key, method]) => { state[key] = method.bind(state) })
  Object.defineProperty(state, 'includeNew', { get: () => options.computed.includeNew.call(state) })
  return state
}

test('changing the market prevents a slow old response from replacing current coverage', async () => {
  const responses = []
  const state = harness(() => new Promise(resolve => responses.push(resolve)))
  state.market = 'USStock'
  const first = state.load()
  state.market = 'HKStock'
  const second = state.load()
  responses[1]({ code: 1, data: { universe: 2 } })
  await second
  responses[0]({ code: 1, data: { universe: 1 } })
  await first
  assert.equal(state.result.universe, 2)
  assert.equal(state.loading, false)
})

test('clearing fields while a request runs clears the spinner and ignores that response', async () => {
  let resolve
  const state = harness(() => new Promise(done => { resolve = done }))
  state.market = 'USStock'
  const pending = state.load()
  state.fields = []
  state.selectionChanged()
  assert.equal(state.loading, false)
  resolve({ code: 1, data: { old: true } })
  await pending
  assert.equal(state.result, null)
})

test('A shares use snapshot mode while Hong Kong supports history', () => {
  const state = harness(async () => ({ code: 1, data: {} }))
  state.market = 'CNStock'
  state.marketChanged()
  assert.equal(state.mode, 'current')
  assert.equal(state.asOf.format('YYYY-MM-DD'), moment().format('YYYY-MM-DD'))
  state.market = 'HKStock'
  state.marketChanged()
  assert.equal(state.mode, 'history')
})

test('switching synchronization mode resets the coverage date safely', () => {
  const state = harness(async () => ({ code: 1, data: {} }))
  state.mode = 'current'
  state.modeChanged()
  assert.equal(state.asOf.format('YYYY-MM-DD'), moment().format('YYYY-MM-DD'))

  state.mode = 'history'
  state.modeChanged()
  assert.ok(state.asOf.isBefore(moment(), 'day'))
  assert.ok(![0, 6].includes(state.asOf.day()))
})

test('manual sync defaults to incremental and full refresh is explicit', async () => {
  const requests = []
  const state = harness(async () => ({ code: 1, data: {} }), async (_, data) => {
    requests.push(data)
    return { code: 1 }
  })
  state.market = 'USStock'
  await state.start(false)
  state.forceFull = true
  await state.start(false)
  assert.equal(requests[0].incremental, true)
  assert.equal(requests[1].incremental, false)
  state.marketChanged()
  assert.equal(state.forceFull, false)
})

test('all supported fields are acceptance defaults', () => {
  const state = harness(async () => ({ code: 1, data: {} }))
  assert.equal(state.fields.length, 26)
  assert.ok(state.fields.includes('market_cap'))
  assert.ok(state.fields.includes('net_income_ttm'))
  assert.ok(state.fields.includes('debt_to_equity'))
})

test('coverage requests preserve the selected synchronization mode', async () => {
  let params
  const state = harness(async (_id, values) => {
    params = values
    return { code: 1, data: {} }
  })
  state.market = 'USStock'
  state.mode = 'history'
  await state.load()
  assert.equal(params.mode, 'history')
})

test('coverage states distinguish no data, partial data, and stale reports', () => {
  const state = harness(async () => ({ code: 1, data: {} }))
  assert.equal(state.rowState({ ready: false }), 'no_data')
  assert.equal(state.rowState({ ready: false, period_end: '2026-06-30' }), 'partial')
  assert.equal(state.rowState({ ready: false, stale: true, period_end: '2026-01-01' }), 'stale')
})

test('coverage status and field tags define readable dark-theme colors', () => {
  const source = fs.readFileSync(new URL('../../src/views/settings/FundamentalSyncPanel.vue', import.meta.url), 'utf8')
  assert.match(source, /state-tag-' \+ rowState\(row\)/)
  assert.match(source, /class="fundamental-field-tag"/)
  assert.match(source, /\.fundamental-dark[\s\S]*\.fundamental-state-tag, \.fundamental-field-tag \{ background: #25292d; border-color: #46505b; color: #d2d9e2; \}/)
})

test('new schedules include new members while legacy schedules preserve their scope', () => {
  const state = harness(async () => ({ code: 1, data: {} }))
  assert.equal(state.includeNew, true)
  state.result = { schedule: { enabled: true, include_new: false } }
  assert.equal(state.includeNew, false)
  state.result.schedule.include_new = true
  assert.equal(state.includeNew, true)
})
