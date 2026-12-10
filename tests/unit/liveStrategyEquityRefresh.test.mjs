import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { summarizeStrategyPerformance } from '../../src/utils/strategyRuntime.js'

const source = readFileSync(new URL('../../src/views/strategy-center/components/LiveOperationsTable.vue', import.meta.url), 'utf8')
function method (name, dependencies = {}) {
  const code = source.match(new RegExp(`    (?:async )?${name} \\([^\\n]*\\) \\{[\\s\\S]*?\\n    \\},`))[0]
  return new Function(...Object.keys(dependencies), `return ({${code}}).${name}`)(...Object.values(dependencies))
}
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
