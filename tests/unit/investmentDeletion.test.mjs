import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import riskLocales from '../../src/locales/lang/strategy-live-risk.js'

const vue = readFileSync(new URL('../../src/views/strategy-center/components/StrategyDeleteDialog.vue', import.meta.url), 'utf8')
const script = vue.split('<script>')[1].split('</script>')[0].replace(/^import .*$/gm, '').replace('export default', 'return')
const snapshot = (positions = [{ symbol: '02313.HK', side: 'long', size: '100.00' }], version = 'a') => ({
  code: 1,
  data: { id: 129, snapshot: version, can_keep: true, positions }
})
const tick = () => new Promise(resolve => setImmediate(resolve))

function dialog ({ read = async () => snapshot(), stop, status, mode = 'live' } = {}) {
  const sent = []
  const component = new Function('getStrategyDeletePreview', 'stopStrategy', 'getStrategyCommandStatus', script)(read, stop, status)
  const state = {
    ...component.data(),
    strategy: { id: 129, execution_mode: mode },
    $emit: (...args) => sent.push(args),
    $te: key => !!riskLocales['en-US'][key]
  }
  for (const [key, getter] of Object.entries(component.computed)) Object.defineProperty(state, key, { get: getter })
  for (const [key, method] of Object.entries(component.methods)) state[key] = method.bind(state)
  return { state, sent }
}

test('keeping shares needs a choice, sends the current snapshot once, and never requests a stop', async () => {
  const { state, sent } = dialog()
  await state.refresh()
  await state.confirm()
  assert.deepEqual(sent, [])
  state.action = 'keep'
  await state.confirm()
  await state.confirm()
  assert.deepEqual(sent, [['delete', { keep_positions: true, delete_snapshot: 'a' }]])
})

test('close only submits once and partial fills require review, even after command success', async () => {
  const orders = []
  let reads = 0
  const { state, sent } = dialog({
    read: async () => ++reads === 1 ? snapshot() : snapshot([{ symbol: '02313.HK', size: '50' }], 'b'),
    stop: async (...args) => { orders.push(args); return { code: 1, data: { command_id: 71 } } },
    status: async () => ({ code: 1, data: { success: true, status: 'stopped' } })
  })
  await state.refresh()
  state.action = 'close'
  await Promise.all([state.confirm(), state.confirm()])
  await tick()
  assert.deepEqual(orders, [[129, true, 'a']])
  assert.equal(state.positions[0].size, '50')
  assert.equal(state.ready, false)
  assert.ok(!sent.some(([event]) => event === 'delete'))
})

test('pending orders, invalid preview and unexpected strategy never enable deletion', async () => {
  for (const response of [{ code: 0, msg: 'strategyV2.deletePendingOrders' }, {}, { code: 1, data: { ...snapshot([]).data, id: 130 } }]) {
    const { state, sent } = dialog({ read: async () => response })
    await state.refresh()
    await state.confirm()
    assert.ok(state.error)
    assert.deepEqual(sent, [])
  }
})

test('flat preview allows one ordinary deletion and virtual positions cannot be released', async () => {
  const { state, sent } = dialog({ read: async () => snapshot([]) })
  await state.refresh()
  await state.confirm()
  assert.deepEqual(sent, [['delete', { keep_positions: false, delete_snapshot: 'a' }]])
  const virtual = dialog({ mode: 'signal' })
  await virtual.state.refresh()
  virtual.state.action = 'keep'
  assert.equal(virtual.state.ready, false)
})

test('dismissal while waiting does not submit deletion or continue polling', async () => {
  let resolve
  const { state, sent } = dialog({
    stop: async () => ({ code: 1, data: { command_id: 8 } }),
    status: () => new Promise(done => { resolve = done })
  })
  await state.refresh()
  state.action = 'close'
  await state.confirm()
  state.cancel()
  resolve({ code: 1, data: { status: 'stopped', success: true } })
  await tick()
  assert.ok(!state.timer)
  assert.ok(!sent.some(([event]) => event === 'delete'))
})

test('a rejected close status stops polling and requires another preview', async () => {
  const { state, sent } = dialog({
    stop: async () => ({ code: 1, data: { command_id: 8 } }),
    status: async () => { throw new Error('status unavailable') }
  })
  await state.refresh()
  state.action = 'close'
  await state.confirm()
  await tick()
  assert.equal(state.error, 'strategyV2.deleteCheckFailed')
  assert.equal(state.waiting, false)
  assert.equal(state.ready, false)
  assert.ok(!state.timer)
  assert.deepEqual(sent, [['refresh'], ['refresh']])
})

test('a late status failure after dismissal cannot update the dialog or refresh the next strategy', async () => {
  let rejectStatus
  const { state, sent } = dialog({
    stop: async () => ({ code: 1, data: { command_id: 8 } }),
    status: () => new Promise((resolve, reject) => { rejectStatus = reject })
  })
  await state.refresh()
  state.action = 'close'
  await state.confirm()
  state.cancel()
  rejectStatus(new Error('late status failure'))
  await tick()
  assert.equal(state.error, '')
  assert.ok(!state.timer)
  assert.deepEqual(sent, [['refresh'], ['cancel']])
})

test('a flat preview waits for the parent stop state to clear before allowing confirmation', async () => {
  const { state, sent } = dialog({ read: async () => snapshot([]) })
  state.disabled = true
  await state.refresh()
  await state.confirm()
  assert.equal(state.submitting, false)
  assert.deepEqual(sent, [])
  state.disabled = false
  await state.confirm()
  assert.equal(sent.length, 1)
})

test('ordinary strategies cannot submit a live close from a stale signal preview', async () => {
  const data = snapshot()
  data.data.execution_mode = 'live'
  const { state, sent } = dialog({ read: async () => data, mode: 'signal' })
  await state.refresh()
  assert.equal(state.error, 'strategyV2.deleteStateChanged')
  await state.confirm()
  assert.deepEqual(sent, [])
})

test('changing strategy or starting again dismisses an outstanding deletion confirmation', () => {
  const source = readFileSync(new URL('../../src/views/strategy-center/components/LiveOperationsTable.vue', import.meta.url), 'utf8')
  const watcher = source.match(/    selectedStrategy \(strategy\) \{[\s\S]*?\n    \},/)[0]
  const onSelection = new Function(`return ({${watcher}}).selectedStrategy`)()
  const vm = { deleteTargetId: 129, isRunning: item => item.status === 'running' }
  onSelection.call(vm, { id: 129, status: 'stopped' })
  assert.equal(vm.deleteTargetId, 129)
  onSelection.call(vm, { id: 130, status: 'stopped' })
  assert.equal(vm.deleteTargetId, null)
  vm.deleteTargetId = 129
  onSelection.call(vm, { id: 129, status: 'running' })
  assert.equal(vm.deleteTargetId, null)
})

test('all locales have the same nonempty deletion prompts', () => {
  const keys = Object.keys(riskLocales['en-US']).filter(k => k.startsWith('strategyV2.delete'))
  assert.ok(keys.length >= 10)
  for (const locale of Object.values(riskLocales)) for (const key of keys) assert.ok(locale[key]?.trim())
})
