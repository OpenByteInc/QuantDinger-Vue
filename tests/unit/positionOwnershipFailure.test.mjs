import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('../../src/views/strategy-center/components/PositionRecords.vue', import.meta.url), 'utf8')
const methods = source.slice(source.indexOf('    resetOwnership ()'), source.indexOf('    formatOwnershipQty ('))
const createMethods = new Function('getStrategyPositionOwnership', 'repairStrategyPositionOwnership', `return ({${methods}})`)

function setup (fetch) {
  let repairs = 0
  const state = {
    strategyId: 1,
    ownershipLoading: false,
    ownershipError: '',
    ownershipRequestId: 0,
    ownershipRepairKey: '',
    ownershipRows: [{ symbol: 'CPRT', side: 'long', account_qty: 52 }],
    $t: key => key
  }
  for (const [key, fn] of Object.entries(createMethods(fetch, async () => { repairs++ }))) state[key] = fn.bind(state)
  return { state, repairs: () => repairs }
}

test('ownership hides settled zero balances but keeps real positions, shortfalls and warnings', async () => {
  const flat = {
    side: 'long', status: 'ok', repair_kind: 'none',
    account_qty: 0, strategy_qty: 0, protected_qty: 0, unknown_qty: 0
  }
  const items = [
    { ...flat, symbol: 'ADBE' },
    { ...flat, symbol: 'ADI', account_qty: 0.10728242, strategy_qty: 0.10728242 },
    { ...flat, symbol: 'AXON', account_qty: 0.07902406, protected_qty: 0.07902406, unknown_qty: 0.07902406 },
    { ...flat, symbol: 'CPRT', strategy_qty: 2, unknown_qty: -2, status: 'drift_blocked', repair_kind: 'allocation_shortfall' },
    { ...flat, symbol: 'TINY', side: 'short', strategy_qty: 1e-9, unknown_qty: -1e-9 },
    { ...flat, symbol: 'ALERT', status: 'drift_blocked' }
  ]
  const { state } = setup(async () => ({ code: 1, data: { items, exchange_id: 'alpaca' } }))
  assert.equal(await state.loadOwnership(), true)
  assert.deepEqual(state.ownershipRows.map(row => row.rowKey), [
    'ADI:long', 'AXON:long', 'CPRT:long', 'TINY:short', 'ALERT:long'
  ])
})

test('a refreshed ownership snapshot with only zero balances is a valid empty table', async () => {
  const items = [{
    symbol: '00023.HK', side: 'long', status: 'ok', repair_kind: 'none',
    account_qty: '0', strategy_qty: '0.00000000', protected_qty: 0, unknown_qty: '-0'
  }]
  const { state } = setup(async () => ({ code: 1, data: { items, exchange_id: 'forthright' } }))
  assert.equal(await state.loadOwnership(), true)
  assert.deepEqual(state.ownershipRows, [])
  assert.equal(state.ownershipError, '')
})

test('ownership read failure clears old rows and remains distinguishable from valid empty data', async () => {
  let fail = true
  const { state } = setup(async () => {
    if (fail) throw new Error('offline')
    return { code: 1, data: { items: [], exchange_id: 'forthright' } }
  })
  assert.equal(await state.loadOwnership(), false)
  assert.equal(state.ownershipError, 'offline')
  assert.deepEqual(state.ownershipRows, [])
  assert.equal(state.ownershipLoading, false)
  fail = false
  assert.equal(await state.loadOwnership(), true)
  assert.equal(state.ownershipError, '')
  assert.equal(state.ownershipExchangeId, 'forthright')
  assert.deepEqual(state.ownershipRows, [])
})

test('missing bucket and unsuccessful responses cannot masquerade as empty snapshots', async () => {
  for (const response of [{ code: 1 }, { code: 1, data: {} }, { code: 1, data: { items: {} } }, { code: 0, msg: 'positionOwnership.snapshotUnavailable' }]) {
    const { state } = setup(async () => response)
    assert.equal(await state.loadOwnership(), false)
    assert.ok(state.ownershipError)
    assert.deepEqual(state.ownershipRows, [])
  }
})

test('strategy switch invalidates old snapshots without clearing the new request loading state', async () => {
  const resolvers = []
  const { state } = setup(() => new Promise(resolve => resolvers.push(resolve)))
  const old = state.loadOwnership()
  assert.equal(await state.loadOwnership(), false)
  assert.equal(resolvers.length, 1)
  state.strategyId = 2
  state.resetOwnership()
  const current = state.loadOwnership()
  resolvers[0]({ code: 1, data: { items: [{ symbol: 'OLD' }] } })
  assert.equal(await old, false)
  assert.equal(state.ownershipLoading, true)
  assert.deepEqual(state.ownershipRows, [])
  resolvers[1]({ code: 1, data: { items: [{ symbol: 'NEW', side: 'long' }] } })
  assert.equal(await current, true)
  assert.equal(state.ownershipRows[0].symbol, 'NEW')
  assert.equal(state.ownershipLoading, false)
})

test('failed or loading snapshots cannot trigger repairs', async () => {
  const { state, repairs } = setup(async () => { throw new Error('offline') })
  state.ownershipLoading = true
  await state.repairOwnership({ rowKey: 'CPRT:long' }, 'recheck')
  state.ownershipLoading = false
  await state.loadOwnership()
  await state.repairOwnership({ rowKey: 'CPRT:long' }, 'recheck')
  assert.equal(repairs(), 0)
})

test('external exit needs just one click and never submits a client quantity', async () => {
  const calls = []
  const messages = []
  const methods = createMethods(null, async payload => {
    calls.push(payload)
    return { code: 1, data: { status: 'adjusted' } }
  })
  const state = {
    ...methods, strategyId: 7, executionMode: 'live', ownershipRequestId: 2,
    $t: key => key, $message: { success: key => messages.push(key) },
    loadPositions: async () => messages.push('refresh'), $emit: event => messages.push(event)
  }
  const row = { symbol: 'PYTH/USDT', side: 'long', strategy_qty: 69.56037, reconcile_strategy_id: 7 }
  const repair = () => state.repairOwnership(row, 'reconcile_external_close')
  assert.equal(state.canFixPosition({ ...row, reconcile_strategy_id: 42 }), false)
  await Promise.all([repair(), repair()])
  assert.deepEqual(calls, [{ id: 7, action: 'reconcile_external_close', symbol: row.symbol, side: 'long' }])
  assert.deepEqual(messages, ['strategyCenter.positionOwnership.adjusted', 'refresh', 'ownership-reconciled'])
  assert.equal(state.ownershipRepairKey, '')
})

test('pending orders produce one short message without claiming success', async () => {
  const messages = []
  const state = {
    ...createMethods(null, async () => ({ code: 1, data: { status: 'needs_review', reason: 'orders' } })),
    strategyId: 7, executionMode: 'live', $t: key => key, $message: { info: key => messages.push(key) }
  }
  await state.repairOwnership({ symbol: '00152.HK', side: 'long', reconcile_strategy_id: 7 }, 'reconcile_external_close')
  assert.deepEqual(messages, ['strategyCenter.positionOwnership.orders'])
})

test('position list ignores confirmed live spot residuals without hiding small sellable quantities', async () => {
  const positions = [
    { symbol: 'PYTH/USDT', market_type: 'spot', size: 0.00037, position_state: 'exit_residual' },
    { symbol: 'BTC/USDT', market_type: 'spot', size: 0.00037, position_state: 'open' },
    { symbol: 'MSFT', market_type: 'USStock', size: 0.01 }
  ]
  const fragment = source.slice(source.indexOf('    async loadPositions ()'), source.indexOf('    emitSummary ()'))
  const loadPositions = new Function('getStrategyPositions', `return ({${fragment}}).loadPositions`)(
    async () => ({ code: 1, data: { positions } })
  )
  const state = { strategyId: 7, positionRequestId: 0, executionMode: 'live', loadPositions, safeNumber: Number, emitSummary () {} }
  await state.loadPositions()
  assert.deepEqual(state.positions.map(row => row.symbol), ['BTC/USDT', 'MSFT'])
  state.executionMode = 'signal'
  await state.loadPositions()
  assert.equal(state.positions.length, 3)
})

test('late positions and account reconciliation cannot cross strategies or replace a newer refresh', async () => {
  const requests = []
  const summaries = []
  const fragment = source.slice(source.indexOf('    async loadPositions ()'), source.indexOf('    hasValidPrice ('))
  const state = {
    ...new Function('getStrategyPositions', 'return ({' + fragment + '})')(
      () => new Promise((resolve, reject) => requests.push({ resolve, reject }))
    ),
    strategyId: 1, positionRequestId: 0, executionMode: 'live', safeNumber: Number,
    get positionSummary () { return { count: this.positions.length } },
    $emit (event, value) { summaries.push(value.count) }
  }
  const earlier = state.loadPositions()
  state.strategyId = 2
  const next = state.loadPositions()
  requests[1].resolve({ code: 1, data: { positions: [{ symbol: 'AAPL' }], account_reconciliation: { status: 'ok' } } })
  await next
  requests[0].resolve({ code: 1, data: { positions: [{ symbol: 'MSFT' }], account_reconciliation: { status: 'mismatch' } } })
  await earlier
  assert.equal(state.positions[0].symbol, 'AAPL')
  assert.equal(state.reconciliation.status, 'ok')
  const delayed = state.loadPositions()
  const missing = state.loadPositions()
  requests[3].resolve({ code: 1, data: {} })
  await missing
  assert.equal(state.positionState, 'failed')
  assert.equal(state.positions[0].symbol, 'AAPL')
  const recovered = state.loadPositions()
  requests[4].resolve({ code: 1, data: { positions: [] } })
  await recovered
  requests[2].reject(new Error('timeout'))
  await delayed
  assert.equal(state.positionState, 'ready')
  assert.deepEqual(summaries, [1, null, 0])
})
