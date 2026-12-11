import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createVisibilityPolling } from '../../src/utils/visibilityPolling.js'

const source = fs.readFileSync(new URL('../../src/components/QuickTradePanel/QuickTradePanel.vue', import.meta.url), 'utf8')
function method (name, dependencies = {}) {
  dependencies = { startAccountUpdates: () => () => {}, ...dependencies }
  const code = source.match(new RegExp(`    (?:async )?${name} \\([^\\n]*\\) \\{[\\s\\S]*?\\n    \\},`))[0]
  return new Function(...Object.keys(dependencies), `return ({${code}}).${name}`)(...Object.values(dependencies))
}
function deferred () {
  let resolve
  const promise = new Promise(done => { resolve = done })
  return { promise, resolve }
}
const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve() }

test('post-trade sync starts each section immediately without a repeated confirmation burst', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 20000 })
  const histories = []
  let positions = 0
  const vm = {
    selectedCredentialId: 1, currentSymbol: 'BTC/USDT', effectiveMarketType: 'swap',
    $refs: {},
    loadPosition: async () => { positions++ }, loadBalance: async () => {},
    loadHistory: () => { const task = deferred(); histories.push(task); return task.promise },
    refreshAfterTrade: method('refreshAfterTrade')
  }
  const initial = vm.refreshAfterTrade()
  await flush()
  assert.equal(positions, 1)
  t.mock.timers.tick(60000)
  await flush()
  assert.equal(positions, 1)
  assert.equal(histories.length, 1)
  vm.refreshAfterTrade()
  const next = vm.postTradeRefresh
  histories[0].resolve()
  await initial
  await flush()
  assert.equal(vm.postTradeRefresh, next)
  histories.forEach(task => task.resolve())
  await next
  assert.equal(vm.postTradeRefresh, null)
})

test('account polling runs once a minute, restarts after actions and stops on close', async t => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: 20000 })
  const counts = { positions: 0, balance: 0, history: 0 }
  const vm = {
    normalizedMarket: 'Crypto', selectedCredentialId: 1, currentSymbol: 'BTC/USDT',
    effectiveMarketType: 'swap', $refs: {}, floatingConsole: true,
    loadPrice: async () => {},
    loadPosition: async () => { counts.positions++ },
    loadBalance: async () => { counts.balance++ },
    loadHistory: async () => { counts.history++ },
    stopPolling: method('stopPolling'),
    startPolling: method('startPolling', { createVisibilityPolling }),
    refreshAfterTrade: method('refreshAfterTrade')
  }
  t.after(() => vm.stopPolling())
  vm.startPolling()
  t.mock.timers.tick(59000)
  await flush()
  assert.deepEqual(counts, { positions: 0, balance: 0, history: 0 })
  t.mock.timers.tick(1000)
  await flush()
  assert.deepEqual(counts, { positions: 1, balance: 1, history: 1 })
  t.mock.timers.tick(50000)
  await vm.refreshAfterTrade()
  assert.deepEqual(counts, { positions: 2, balance: 2, history: 2 })
  t.mock.timers.tick(10000)
  await flush()
  assert.equal(counts.positions, 2)
  t.mock.timers.tick(50000)
  await flush()
  assert.deepEqual(counts, { positions: 3, balance: 3, history: 3 })
  vm.stopPolling()
  t.mock.timers.tick(60000)
  await flush()
  assert.equal(counts.positions, 3)
})

test('stock open orders appear while fill history is still pending', async () => {
  const fills = deferred()
  const vm = {
    normalizedMarket: 'USStock', isStockMarket: true, selectedCredentialId: 1, currentSymbol: 'AAPL',
    selectedStockBrokerClient: { orders: async () => ({ data: [{ id: 'new-order', symbol: 'AAPL', qty: 2 }] }), tradeHistory: () => fills.promise },
    normalizeBrokerSymbol: value => value, apiPayload: response => response.data,
    recentOpenOrders: [], recentTrades: [], loadHistory: method('loadHistory')
  }
  const refresh = vm.loadHistory()
  await flush()
  assert.equal(vm.recentOpenOrders[0].id, 'new-order')
  vm.selectedCredentialId = 2
  fills.resolve({ data: [{ id: 'old-account-fill' }] })
  await refresh
  assert.deepEqual(vm.recentTrades, [])
})

test('slow history is coalesced without invalidating its result or blocking another account', async () => {
  const pending = []
  const vm = {
    normalizedMarket: 'Crypto', isStockMarket: false, selectedCredentialId: 1,
    currentSymbol: 'BTC/USDT', effectiveMarketType: 'spot', recentTrades: [],
    pruneMarketOrderConfirmations () {},
    loadHistory: method('loadHistory', { getQuickTradeHistory: () => {
      const task = deferred(); pending.push(task); return task.promise
    } })
  }
  const first = vm.loadHistory()
  await vm.loadHistory()
  assert.equal(pending.length, 1)
  vm.selectedCredentialId = 2
  const second = vm.loadHistory()
  assert.equal(pending.length, 2)
  pending[0].resolve({ code: 1, data: { trades: ['old-account'] } })
  await first
  assert.deepEqual(vm.recentTrades, [])
  await vm.loadHistory()
  assert.equal(pending.length, 2)
  pending[1].resolve({ code: 1, data: { trades: ['current-account'] } })
  await second
  assert.deepEqual(vm.recentTrades, ['current-account'])
  assert.equal(vm.historyPendingContext, null)
  const third = vm.loadHistory()
  assert.equal(pending.length, 3)
  pending[2].resolve({ code: 1, data: { trades: ['next-refresh'] } })
  await third
  assert.deepEqual(vm.recentTrades, ['next-refresh'])
})

test('post-trade history supersedes a pre-trade snapshot still in flight', async () => {
  const pending = []
  const vm = {
    normalizedMarket: 'Crypto', isStockMarket: false, selectedCredentialId: 1,
    currentSymbol: 'BTC/USDT', effectiveMarketType: 'swap', recentTrades: [], $refs: {},
    pruneMarketOrderConfirmations () {}, loadPosition: async () => {}, loadBalance: async () => {},
    refreshAfterTrade: method('refreshAfterTrade'),
    loadHistory: method('loadHistory', { getQuickTradeHistory: () => {
      const task = deferred(); pending.push(task); return task.promise
    } })
  }
  const before = vm.loadHistory()
  const after = vm.refreshAfterTrade()
  assert.equal(pending.length, 2)
  pending[0].resolve({ code: 1, data: { trades: ['pre-trade'] } })
  await before
  assert.deepEqual(vm.recentTrades, [])
  pending[1].resolve({ code: 1, data: { trades: ['new-order'] } })
  await after
  assert.deepEqual(vm.recentTrades, ['new-order'])
})

test('manual refresh restarts the minute interval and does not repeat account reads', async t => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: 20000 })
  let positions = 0
  const vm = {
    normalizedMarket: 'Crypto', selectedCredentialId: 1, currentSymbol: 'BTC/USDT', $refs: {},
    loadPrice: async () => {}, loadPosition: async fresh => { assert.equal(typeof fresh, 'boolean'); positions++ },
    loadBalance: async () => {}, loadHistory: async () => {},
    startPolling: method('startPolling', { createVisibilityPolling }), stopPolling: method('stopPolling'),
    refreshAfterTrade: method('refreshAfterTrade'), refreshDockData: method('refreshDockData')
  }
  t.after(() => vm.stopPolling())
  vm.startPolling()
  t.mock.timers.tick(59000)
  await vm.refreshDockData()
  t.mock.timers.tick(1000)
  await flush()
  assert.equal(positions, 1)
  t.mock.timers.tick(59000)
  await flush()
  assert.equal(positions, 2)
})

function stockPanel () {
  return {
    selectedCredentialId: 1, currentSymbol: 'AAPL', priceMarketParam: 'USStock',
    selectedStockBrokerId: 'alpaca', orderType: 'limit', limitPrice: 100, pricePrecision: 2,
    spotBuyInputMode: 'quantity', buyQuantity: 1, normalizeBrokerSymbol: value => value,
    apiSuccess: () => true, apiPayload: response => response.data, $emit () {}, $t: key => key,
    selectedStockBrokerClient: { placeOrder: async () => ({ data: { status: 'accepted' } }) },
    refreshAfterTrade: () => new Promise(() => {}),
    loadBalance: () => assert.fail('Acknowledgement must not wait for balances'),
    loadHistory: () => assert.fail('Acknowledgement must not wait for history'),
    loadPositionWithRetry: () => assert.fail('Acknowledgement must not poll for positions')
  }
}

test('stock submission returns after acknowledgement while refresh is still pending', async () => {
  const vm = stockPanel()
  let completed = false
  const submit = method('submitStockOrder', { stockQuantityPrecision: () => 6, trailingPayload: () => ({}) })
  submit.call(vm, 'buy').then(() => { completed = true })
  await flush()
  assert.equal(completed, true)
})

test('stock close releases its busy state after ACK and still validates available shares first', async () => {
  const vm = stockPanel()
  const sent = []
  Object.assign(vm, {
    isStockMarket: true, currentPrice: 100, $message: { success () {} },
    loadPosition: async () => { vm.currentPositions = [{ side: 'long', size: 2, salable_qty: 1 }] },
    selectedStockBrokerClient: { placeOrder: async payload => { sent.push(payload); return { data: {} } } }
  })
  let completed = false
  method('handleClosePosition').call(vm, { side: 'long', size: 9 }).then(() => { completed = true })
  await flush()
  assert.equal(completed, true)
  assert.equal(vm.closingPositionSide, null)
  assert.equal(sent[0].quantity, 1)
})

test('a late stock acknowledgement cannot refresh or display success on another account', async () => {
  const vm = stockPanel()
  const pending = deferred()
  vm.selectedStockBrokerClient.placeOrder = () => pending.promise
  vm.$emit = () => assert.fail('Old account success must not update the new panel')
  vm.refreshAfterTrade = () => assert.fail('Old account must not trigger a new account refresh')
  const submit = method('submitStockOrder', { stockQuantityPrecision: () => 6, trailingPayload: () => ({}) })
  const done = submit.call(vm, 'buy')
  vm.selectedCredentialId = 2
  pending.resolve({ data: { status: 'accepted' } })
  await done
})
