import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import Vue from 'vue'
import { createUniverseMemberLoader, findBacktestUniverse, hasCurrentUniverseMembers } from '../../src/utils/backtestUniverse.js'

const source = readFileSync(new URL('../../src/views/backtest-center/UniversePreview.vue', import.meta.url), 'utf8')
const script = source.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/^import .*$/m, '').replace('export default', 'return')
const options = new Function('findBacktestUniverse', 'hasCurrentUniverseMembers', script)(findBacktestUniverse, hasCurrentUniverseMembers)
const pool = { id: 7, code: 'example-123', name: 'My portfolio', member_count: 999 }
const deferred = () => {
  let resolve, reject
  const promise = new Promise((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}
const flush = async () => { await Vue.nextTick(); await Promise.resolve(); await Vue.nextTick() }
const makePreview = (loadMembers, props = {}) => new Vue({
  ...options,
  propsData: { reference: 'POOL:example-123', universes: [pool], asOf: '2025-01-01', loadMembers, ...props }
})

test('pool and index references resolve with the same aliases as the backtest service', () => {
  const nasdaq = { id: 2, code: 'NASDAQ100' }
  const csi = { id: 3, code: 'CSI300' }
  assert.equal(findBacktestUniverse([pool], 'pool:EXAMPLE-123'), pool)
  assert.equal(findBacktestUniverse([nasdaq], 'INDEX:NDX'), nasdaq)
  assert.equal(findBacktestUniverse([csi], 'INDEX:000300.SH'), csi)
  assert.equal(findBacktestUniverse([pool], 'POOL:deleted'), null)
  assert.equal(findBacktestUniverse([{}], ''), null)
})

test('duplicate summaries share only in-flight requests, dates remain isolated, failed requests can retry', async () => {
  const first = deferred()
  const calls = []
  const load = createUniverseMemberLoader((id, params) => {
    calls.push([id, params])
    return calls.length === 1 ? first.promise : Promise.resolve({ data: { members: [] } })
  })
  const a = load(7, '2025-01-01')
  assert.equal(load(7, '2025-01-01'), a)
  await load(7, '2025-02-01')
  first.reject(new Error('offline'))
  await assert.rejects(a, /offline/)
  assert.deepEqual(await load(7, '2025-01-01'), [])
  assert.deepEqual(calls, [[7, { as_of: '2025-01-01' }], [7, { as_of: '2025-02-01' }], [7, { as_of: '2025-01-01' }]])
  await assert.rejects(createUniverseMemberLoader(async () => ({ data: {} }))(7, ''), /Invalid/)
})

test('changing the date discards stale membership and ignores the old response', async () => {
  const old = deferred()
  const fresh = deferred()
  const vm = makePreview((_id, date) => date === '2025-01-01' ? old.promise : fresh.promise)
  assert.equal(vm.members, null)
  vm.asOf = '2025-02-01'
  await flush()
  fresh.resolve([{ symbol: 'AAPL', name: 'Apple', market: 'USStock' }])
  await flush()
  old.resolve([{ symbol: 'OLD' }])
  await flush()
  assert.equal(vm.members.length, 1)
  assert.equal(vm.members[0].symbol, 'AAPL')
  assert.equal(vm.loading, false)
  vm.search = 'apple'
  assert.equal(vm.filteredMembers.length, 1)
  vm.search = 'missing'
  assert.equal(vm.filteredMembers.length, 0)
  vm.$destroy()
})

test('missing or inaccessible pools do not show current catalog counts as historical counts', async () => {
  let calls = 0
  const vm = makePreview(async () => { calls++; throw new Error('403') })
  await flush()
  assert.equal(vm.error, true)
  assert.equal(vm.members, null)
  vm.reference = 'POOL:deleted'
  await flush()
  assert.equal(vm.universe, null)
  assert.equal(vm.members, null)
  assert.equal(calls, 1)
  vm.$destroy()
})

test('zero historical constituents is a valid result and closing the modal preserves inputs', async () => {
  const vm = makePreview(async () => [])
  await flush()
  assert.ok(Array.isArray(vm.members))
  assert.equal(vm.members.length, 0)
  assert.equal(vm.error, false)
  vm.visible = true
  vm.visible = false
  assert.equal(vm.asOf, '2025-01-01')
  assert.equal(vm.reference, 'POOL:example-123')
  vm.$destroy()
})

test('watchlists and symbol-master pools are explicitly current-only and do not request a historical snapshot', async () => {
  for (const extra of [{ universe_type: 'watchlist' }, { source: 'symbol_master' }]) {
    let requested
    const vm = makePreview(async (_id, date) => { requested = date; return [] }, { universes: [{ ...pool, ...extra }] })
    await flush()
    assert.equal(vm.currentMembers, true)
    assert.equal(requested, '')
    vm.$destroy()
  }
})

test('late responses after component destruction are ignored', async () => {
  const response = deferred()
  const vm = makePreview(() => response.promise)
  vm.$destroy()
  response.resolve([{ symbol: 'OLD' }])
  await flush()
  assert.equal(vm.members, null)
})

test('watch refresh and retry expose completion and recover from a failed member request', async () => {
  const response = deferred()
  let fail = true
  const vm = makePreview(() => fail ? Promise.reject(new Error('offline')) : response.promise)
  const refresh = options.watch.requestKey.handler.call(vm)
  assert.equal(typeof refresh?.then, 'function')
  await refresh
  assert.equal(vm.error, true)
  assert.equal(vm.loading, false)

  fail = false
  const retry = vm.retry()
  assert.equal(typeof retry?.then, 'function')
  assert.equal(vm.loading, true)
  response.resolve([{ symbol: 'AAPL' }])
  await retry
  assert.equal(vm.loading, false)
  assert.equal(vm.error, false)
  assert.equal(vm.members[0].symbol, 'AAPL')
  vm.$destroy()
})
