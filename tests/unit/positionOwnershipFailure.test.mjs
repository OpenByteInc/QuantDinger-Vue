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
