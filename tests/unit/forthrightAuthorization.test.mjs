import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const source = fs.readFileSync(new URL('../../src/views/broker-accounts/components/ForthrightUnlock.vue', import.meta.url), 'utf8')
function setup (api) {
  const scope = { broker: { forthright: api } }
  const script = source.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/^import .*$/gm, '')
  vm.runInNewContext(script.replace('export default', 'component ='), scope)
  const component = scope.component
  const state = { ...component.data(), credentialId: 18, $t: key => key, $nextTick: fn => fn(), $refs: {} }
  for (const [name, fn] of Object.entries(component.methods)) state[name] = fn.bind(state)
  return { component, state }
}
const response = state => ({ success: true, data: { state } })

test('password and SMS requests stay separate and verification only unblocks trading', async () => {
  const calls = []
  const { state } = setup({ unlock: async body => {
    calls.push(body)
    if (!body.smsCode) throw new Error('brokerAccounts.forthright.secondAuthRequired')
    return { success: true, data: { authorization: { state: 'verified' } } }
  } })
  state.password = 'temporary'
  await state.unlock('')
  assert.equal(state.phase, 'verify')
  assert.equal(state.blocked, true)
  assert.equal(state.password, '')
  state.code = '1234'
  await state.unlock(state.code)
  assert.equal(calls.length, 2)
  assert.equal(calls[0].tradePassword, 'temporary')
  assert.equal(calls[0].saveTradePassword, true)
  assert.equal(calls[1].saveTradePassword, undefined)
  assert.equal(calls[1].tradePassword, undefined)
  assert.equal(calls[1].credential_id, 18)
  assert.equal(state.code, '')
  assert.equal(state.blocked, false)
})

test('a new password replaces the saved value and reverify uses the saved password', async () => {
  const calls = []
  const { state } = setup({ unlock: async body => {
    calls.push(body)
    return { success: true, data: { authorization: { state: 'verified' } } }
  } })
  state.password = 'new-test-value'
  await state.unlock('')
  assert.equal(calls[0].saveTradePassword, true)
  await state.unlock('')
  assert.equal(calls[1].saveTradePassword, undefined)
  assert.equal(calls[1].tradePassword, undefined)
})

test('polling replaces historic verification with the worker SMS requirement without unlocking', async () => {
  let latest = 'verified'
  const { state } = setup({ authorization: async () => response(latest), unlock: () => assert.fail('Read must not unlock') })
  await state.restore()
  assert.equal(state.phase, 'unlocked')
  latest = 'needs_sms'
  await state.restore()
  assert.equal(state.phase, 'verify')
  state.code = '1234'
  await state.restore()
  assert.equal(state.code, '1234')
})

test('an old status read cannot overwrite a completed manual verification', async () => {
  let finish
  const { state } = setup({ authorization: () => new Promise(resolve => { finish = resolve }), unlock: async () => ({ success: true }) })
  const read = state.restore()
  await state.unlock('1234')
  finish(response('needs_sms'))
  await read
  assert.equal(state.phase, 'unlocked')
  assert.equal(state.busy, false)
  assert.equal(state.checking, false)
})

test('failed manual re-verification clears the historical green state', async () => {
  const { state } = setup({ unlock: async () => { throw new Error('brokerAccounts.forthright.unlockRequired') } })
  state.phase = 'unlocked'
  await state.unlock('')
  assert.equal(state.phase, 'idle')
  assert.equal(state.message, 'brokerAccounts.forthright.unlockRequired')
})

test('switching accounts ignores both stale reads and stale SMS submissions', async () => {
  let finishRead, finishUnlock
  const { component, state } = setup({
    authorization: ({ credential_id }) => credential_id === 18 ? new Promise(resolve => { finishRead = resolve }) : Promise.resolve(response('unknown')),
    unlock: () => new Promise(resolve => { finishUnlock = resolve })
  })
  const read = state.restore()
  const unlock = state.unlock('1234')
  state.credentialId = 19
  component.watch.credentialId.call(state)
  finishRead(response('verified')); finishUnlock({ success: true })
  await Promise.all([read, unlock])
  assert.equal(state.phase, 'idle')
  assert.equal(state.code, '')
  assert.equal(state.busy, false)
})

test('manual verification respects a newer broker rejection retained by the server', async () => {
  const { state } = setup({ unlock: async () => ({ success: true, data: { authorization: { state: 'needs_sms' } } }) })
  await state.unlock('1234')
  assert.equal(state.phase, 'verify')
})

test('refresh triggers only a status read and teardown clears pending verification input', async () => {
  let reads = 0, stopped = false
  const { component, state } = setup({ authorization: async () => { reads++; return response('unknown') } })
  component.watch.refreshVersion.call(state)
  await Promise.resolve()
  assert.equal(reads, 1)
  state.code = '1234'
  state.stopPolling = () => { stopped = true }
  component.beforeDestroy.call(state)
  assert.equal(stopped, true)
  assert.equal(state.code, '')
})

test('re-verification remains accessible after a successful verification', () => {
  const button = source.match(/<a-button[^>]*@click="unlock\(''\)"[^>]*>/)?.[0]
  assert.ok(button)
  assert.doesNotMatch(button, /v-if|v-show/)
  assert.match(source, /brokerAccounts\.forthright\.reverify/)
})
