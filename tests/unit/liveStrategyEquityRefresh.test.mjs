import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { equityValue, runtimeNumber, summarizeStrategyPerformance } from '../../src/utils/strategyRuntime.js'

const source = readFileSync(new URL('../../src/views/strategy-center/components/LiveOperationsTable.vue', import.meta.url), 'utf8')
function method (name, dependencies = {}) {
  dependencies = { equityValue, runtimeNumber, ...dependencies }
  const code = source.match(new RegExp(`    (?:async )?${name} \\([^\\n]*\\) \\{[\\s\\S]*?\\n    \\},`))[0]
  return new Function(...Object.keys(dependencies), `return ({${code}}).${name}`)(...Object.values(dependencies))
}
test('a lone observation shows the actual equity and time without inventing a second point', () => {
  const single = method('singleEquityPoint')
  for (const curve of [[], [null], [{ equity: null }], [{ equity: '' }], [{ equity: 'NaN' }], [{ equity: 1 }, { equity: 2 }]]) {
    assert.equal(single.call({ curve }), null)
  }
  assert.deepEqual(single.call({ curve: [{ equity: 0, time: 123 }] }), { value: 0, at: 123 })
  assert.deepEqual(single.call({ curve: [{ value: '5000', timestamp: 456 }] }), { value: 5000, at: 456 })
})
function setup () {
  const requests = []
  const vm = {
    selectedId: 111, detailRequestId: 0, detailLoading: false,
    curve: [{ equity: 100 }], tradeStats: null, renderChart () {}, $nextTick: callback => callback(),
    loadDetails: method('loadDetails', {
      getStrategyEquityCurve: id => new Promise((resolve, reject) => requests.push({ id, resolve, reject })),
      getStrategyTrades: async () => ({ code: 1, data: { trade_stats: { completed_trades: 1, wins: 0, win_rate: 0 } } })
    }),
    refreshedAt: method('refreshedAt')
  }
  return { vm, requests }
}

test('chart and summary share finite observations, including genuine zero equity', async () => {
  const { vm, requests } = setup()
  const refresh = vm.loadDetails(111)
  const zero = { equity: 0, value: 95, time: 20 }
  requests[0].resolve({ code: 1, data: [null, {}, { equity: ' ' }, zero, { equity: false }] })
  await refresh
  assert.equal(method('hasEquitySeries').call(vm), false)
  assert.deepEqual(method('singleEquityPoint').call(vm), { value: 0, at: 20 })
  assert.equal(vm.curveFailed, false)
  const invalid = vm.loadDetails(111, { background: true })
  requests[1].resolve({ code: 1, data: [{ equity: null }] })
  await invalid
  assert.equal(vm.curveFailed, true)
  assert.deepEqual(vm.curve, [zero])
  const retry = vm.loadDetails(111, { background: true })
  requests[2].resolve({ code: 1, data: [zero, null, { value: '10', time: 30 }] })
  await retry
  assert.equal(vm.curveFailed, false)
  assert.equal(method('hasEquitySeries').call(vm), true)
  assert.deepEqual(vm.curve.map(equityValue), [0, 10])
  const format = method('formatLiveMoney').bind({ hasFinancialLedger: true })
  assert.equal(format(0), '0.00')
  for (const value of [null, undefined, '', ' ', false, Infinity]) {
    assert.equal(format(value), '—')
    assert.equal(method('formatPercent')(value), '—')
  }
})

test('a bad list refresh keeps the last successful order and concurrent reloads share one follow-up', async () => {
  const center = readFileSync(new URL('../../src/views/strategy-center/index.vue', import.meta.url), 'utf8')
  const requests = []
  const model = new Function('getStrategyList', 'return ({' + center.slice(center.indexOf('    parseList ('), center.indexOf('    controlBlocked (')) + '})')(
    () => new Promise(resolve => requests.push(resolve))
  )
  const rows = [{ id: 9 }, { id: 3 }, { id: 5 }]
  const initial = model.loadStrategies()
  requests[0]({ code: 1, data: rows })
  await initial
  assert.deepEqual(model.strategies.map(row => row.id), [9, 3, 5])
  const last = model.refreshedAt
  const bad = model.loadStrategies()
  const retries = [1, 2].map(() => model.loadStrategies({ force: true }))
  requests[1]({ code: 1, data: [null] })
  await bad
  assert.equal(model.strategies, rows)
  assert.equal(model.refreshedAt, last)
  assert.equal(model.loadError, true)
  assert.equal(requests.length, 3)
  requests[2]({ code: 1, data: [] })
  await Promise.all(retries)
  assert.equal(model.loadError, false)
  assert.deepEqual(model.strategies, [])
})

test('selection and refresh return the detail request to the caller', async () => {
  const { vm, requests } = setup()
  const strategy = { id: 222 }
  Object.assign(vm, {
    strategies: [strategy], filteredStrategies: [strategy], pageSize: 10,
    selectStrategy: method('selectStrategy'), selectById: method('selectById')
  })
  const selection = vm.selectById(strategy.id)
  assert.ok(selection instanceof Promise)
  requests[0].resolve({ code: 1, data: [{ equity: 99 }] })
  await selection
  assert.equal(vm.curve[0].equity, 99)
  const refresh = vm.refreshedAt()
  assert.ok(refresh instanceof Promise)
  requests[1].resolve({ code: 1, data: [{ equity: 101 }] })
  await refresh
  assert.equal(vm.curve[0].equity, 101)
})

test('a new strategy keeps the single point or empty panel mounted throughout polling', async () => {
  const panel = source.slice(source.indexOf('ref="equityChart"'), source.indexOf('overview-positions-panel'))
  assert.doesNotMatch(panel, /detailLoading/)
  assert.match(panel, /v-if="!curveReady"/)
  for (const curve of [[], [{ time: 123, equity: 0 }]]) {
    const { vm, requests } = setup()
    const initial = vm.loadDetails(111)
    assert.equal(vm.curveReady, false)
    requests[0].resolve({ code: 1, data: curve })
    await initial
    assert.equal(vm.curveReady, true)
    const shown = vm.curve
    assert.deepEqual(shown, curve)
    const poll = vm.loadDetails(111, { background: true })
    assert.equal(vm.detailLoading, true)
    assert.equal(vm.curveReady, true)
    assert.equal(vm.curve, shown)
    requests[1].reject(new Error('offline'))
    await poll
    assert.equal(vm.curveReady, true)
    assert.equal(vm.curve, shown)
  }
})

test('unchanged series skip redraw while an updated valuation renders immediately', async () => {
  const { vm, requests } = setup()
  const curve = [{ time: 100, equity: 100 }, { time: 200, equity: 110 }]
  let renders = 0
  Object.assign(vm, { curve, isOverviewActive: true, hasEquitySeries: true, renderChart: () => { renders++ } })
  const poll = vm.loadDetails(111, { background: true })
  requests[0].resolve({ code: 1, data: curve.map(p => ({ ...p })) })
  await poll
  assert.equal(vm.curve, curve)
  assert.equal(renders, 0)
  const update = vm.loadDetails(111, { background: true })
  requests[1].resolve({ code: 1, data: [curve[0], { time: 200, equity: 0 }] })
  await update
  assert.equal(vm.curve[1].equity, 0)
  assert.equal(renders, 1)
})

test('unavailable net fill stats never fall back to gross wins from the strategy list', async () => {
  const { vm } = setup()
  vm.health = () => ({})
  vm.selectedStrategy = { id: 111, initial_capital: 100, completed_trades: 2, wins: 2, win_rate: 1 }
  const summarize = method('performanceSummary', { summarizeStrategyPerformance }).bind(vm)
  assert.equal(summarize().completedTrades, null)
  assert.equal(summarize().winRate, null)
  vm.tradeStats = { completedTrades: 2, wins: 1, winRate: 0.5 }
  assert.equal(summarize().winRate, 0.5)
  vm.loadDetails = method('loadDetails', {
    getStrategyEquityCurve: async () => ({ code: 1, data: [{ equity: 105 }] }),
    getStrategyTrades: async () => { throw new Error('offline') }
  })
  await vm.loadDetails(111, { background: true })
  assert.equal(summarize().completedTrades, null)
  assert.equal(summarize().latestEquity, 105)
})

test('hidden and paged-out strategies cannot keep runtime actions or late detail responses', async () => {
  const { vm, requests } = setup()
  const selected = method('selectedStrategy')
  vm.paginatedStrategies = [{ id: 111 }]
  assert.equal(selected.call(vm).id, 111)
  const pending = vm.loadDetails(111)
  vm.paginatedStrategies = [{ id: 112 }]
  assert.equal(selected.call(vm), null)
  let disposed = false
  vm.chart = { dispose: () => { disposed = true } }
  method('clearSelection').call(vm)
  requests[0].resolve({ code: 1, data: [{ equity: 200 }] })
  await pending
  assert.equal(vm.selectedId, null)
  assert.equal(vm.tradeStats, null)
  assert.equal(vm.detailLoading, false)
  assert.equal(disposed, true)
  assert.deepEqual(vm.curve, [])
})

test('review selection loads the selected strategy on its own page with fresh risk data', () => {
  const strategies = [{ id: 7 }, { id: 8 }]
  const loads = []
  const state = {
    pageSize: 1, strategies, filteredStrategies: strategies, selectedId: 7,
    selectStrategy: method('selectStrategy'), loadDetails: id => loads.push(id)
  }
  method('selectById').call(state, '8')
  assert.equal(state.currentPage, 2)
  assert.equal(state.selectedId, 8)
  assert.equal(state.positionSummary.unrealizedPnl, 0)
  assert.deepEqual(loads, [8])
  method('selectById').call(state, 999)
  assert.deepEqual(loads, [8])
})

test('successful list refresh updates selected strategy equity without clearing the chart', async () => {
  const { vm, requests } = setup()
  vm.refreshedAt()
  assert.equal(requests.length, 1)
  assert.equal(requests[0].id, 111)
  assert.equal(vm.curve[0].equity, 100)
  requests[0].resolve({ code: 1, data: [{ equity: 100 }, { equity: 99.98 }] })
  await new Promise(resolve => setImmediate(resolve))
  const summary = summarizeStrategyPerformance({ strategy: { initial_capital: 100 }, curve: vm.curve })
  assert.equal(summary.latestEquity, 99.98)
  assert.equal(summary.netPnl.toFixed(2), '-0.02')
  assert.deepEqual(vm.tradeStats, { completedTrades: 1, wins: 0, winRate: 0 })
  assert.equal(vm.detailLoading, false)
})

test('slow equity refreshes coalesce and a transient failure retains the previous curve', async () => {
  const { vm, requests } = setup()
  const refresh = vm.loadDetails(111, { background: true })
  vm.refreshedAt()
  assert.equal(requests.length, 1)
  requests[0].reject(new Error('temporary failure'))
  await refresh
  assert.deepEqual(vm.curve, [{ equity: 100 }])
  assert.equal(vm.detailLoading, false)
  const retry = vm.loadDetails(111, { background: true })
  requests[1].resolve({ code: 0 })
  await retry
  assert.deepEqual(vm.curve, [{ equity: 100 }])
})

test('switching strategies cannot apply the old selection response or loading state', async () => {
  const { vm, requests } = setup()
  const oldRefresh = vm.loadDetails(111, { background: true })
  vm.selectedId = 110
  const newRefresh = vm.loadDetails(110)
  assert.deepEqual(vm.curve, [])
  requests[0].resolve({ code: 1, data: [{ equity: 99.98 }] })
  await oldRefresh
  assert.deepEqual(vm.curve, [])
  assert.equal(vm.detailLoading, true)
  requests[1].resolve({ code: 1, data: [{ equity: 99.99 }] })
  await newRefresh
  assert.equal(vm.curve[0].equity, 99.99)
  assert.equal(vm.detailLoading, false)
})

test('destroyed strategy detail does not render a late response', async () => {
  const { vm, requests } = setup()
  let renders = 0
  vm.$nextTick = () => { renders++ }
  const refresh = vm.loadDetails(111, { background: true })
  const hook = source.match(/  beforeDestroy \(\) \{[\s\S]*?\n  \},/)[0]
  new Function('window', `return ({${hook}}).beforeDestroy`)({ removeEventListener () {} }).call(vm)
  requests[0].resolve({ code: 1, data: [{ equity: 99.98 }] })
  await refresh
  assert.deepEqual(vm.curve, [{ equity: 100 }])
  assert.equal(renders, 0)
})

test('equity is visible while trade statistics load and late statistics cannot cross strategies', async () => {
  const { vm } = setup()
  const statsRequests = []
  vm.loadDetails = method('loadDetails', {
    getStrategyEquityCurve: async () => ({ code: 1, data: [{ equity: 99.98 }] }),
    getStrategyTrades: (id, lang, options) => new Promise(resolve => statsRequests.push({ id, options, resolve }))
  })
  const oldRefresh = vm.loadDetails(111, { background: true })
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(vm.curve[0].equity, 99.98)
  assert.equal(vm.tradeStats, null)
  assert.deepEqual(statsRequests[0].options, { page: 1, page_size: 1 })
  vm.selectedId = 110
  const newRefresh = vm.loadDetails(110)
  statsRequests[1].resolve({ code: 1, data: { trade_stats: { completed_trades: 1, wins: 0, win_rate: 0 } } })
  await newRefresh
  statsRequests[0].resolve({ code: 1, data: { trade_stats: { completed_trades: 50, wins: 50, win_rate: 1 } } })
  await oldRefresh
  assert.deepEqual(vm.tradeStats, { completedTrades: 1, wins: 0, winRate: 0 })
})

test('delete confirmation only submits once for the same stopped strategy after refresh', () => {
  const events = []
  const state = {
    deleteTargetId: 7,
    isRunning: item => item.status === 'running',
    isStopping: item => item.status === 'stopping',
    $emit: (...args) => events.push(args)
  }
  Object.defineProperties(state, {
    canDeleteStrategy: { get: method('canDeleteStrategy') },
    deleteDialogOpen: { get: method('deleteDialogOpen') }
  })
  const options = { keep_positions: false, delete_snapshot: 'current' }
  const confirm = method('confirmDelete').bind(state)
  for (const item of [null, { id: 8 }, { id: 7, status: 'running' }, { id: 7, status: 'stopping' }]) {
    state.selectedStrategy = item
    confirm(options)
  }
  state.selectedStrategy = { id: 7, status: 'stopped' }
  state.controlLoadingId = 7
  confirm(options)
  state.controlLoadingId = null
  confirm()
  assert.deepEqual(events, [])
  confirm(options)
  confirm(options)
  assert.deepEqual(events, [['delete', state.selectedStrategy, options]])
  assert.equal(state.deleteDialogOpen, false)
})
