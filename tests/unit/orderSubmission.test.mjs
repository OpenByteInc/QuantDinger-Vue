import assert from 'node:assert/strict'
import test from 'node:test'
import { submitOrderOnce } from '../../src/utils/orderSubmission.js'

test('double click coalesces while pending and after an immediate acknowledgement', async () => {
  let calls = 0, resolve
  const headers = []
  const send = (data, value) => { calls++; headers.push(value); return new Promise(done => { resolve = done }) }
  const payload = { credential_id: 17, symbol: 'BTC/USDT', side: 'buy', amount: 10 }
  const first = submitOrderOnce('double', payload, send)
  const second = submitOrderOnce('double', { amount: 10, side: 'buy', symbol: 'BTC/USDT', credential_id: 17, reference_price_at_ms: 99 }, send)
  assert.equal(first, second)
  await Promise.resolve()
  assert.equal(calls, 1)
  assert.match(headers[0]['Idempotency-Key'], /^[a-f0-9]{32}$/)
  resolve({ orderId: 'only-order' })
  await first
  assert.equal(submitOrderOnce('double', payload, send), first)
})

test('nested order keys stay distinct even when they collate equally', async () => {
  const place = options => submitOrderOnce('key-order', { options }, async body => body)
  const first = place({ '\u00e9': 1, 'e\u0301': 2 })
  assert.equal(first, place({ 'e\u0301': 2, '\u00e9': 1 }))
  const changed = place({ 'e\u0301': 1, '\u00e9': 2 })
  assert.notEqual(first, changed)
  await Promise.all([first, changed])
})

test('the dispatched order remains identical to the click even when the form mutates', async () => {
  const form = { side: 'buy', quantity: 2, credential_id: 7, reference_price: 99, protection: { stop: 90 } }
  const accepted = submitOrderOnce('snapshot', form, async body => body)
  form.credential_id = 9
  form.quantity = 10
  form.protection.stop = 80
  assert.deepEqual(await accepted, { side: 'buy', quantity: 2, credential_id: 7, reference_price: 99, protection: { stop: 90 } })
})

test('nested price instructions remain distinct while top-level reference quotes coalesce', async () => {
  const place = (reference, trigger) => submitOrderOnce('protection', {
    reference_price: reference, trigger: { reference_price: trigger }
  }, async body => body)
  const first = place(100, 95)
  assert.equal(first, place(101, 95))
  assert.notEqual(first, place(100, 96))
  await first
})

test('different account, quantity and side retain independent order intents', async () => {
  const ids = new Set()
  const send = async (data, headers) => { ids.add(headers['Idempotency-Key']); return data }
  const payload = { credential_id: 1, symbol: 'AAPL', side: 'buy', quantity: 1 }
  const results = await Promise.all([
    submitOrderOnce('isolation', payload, send),
    submitOrderOnce('isolation', { ...payload, credential_id: 2 }, send),
    submitOrderOnce('isolation', { ...payload, quantity: 2 }, send),
    submitOrderOnce('isolation', { ...payload, side: 'sell' }, send)
  ])
  assert.equal(results.length, 4)
  assert.equal(ids.size, 4)
})

test('failed requests do not automatically retry on a second click in the burst', async () => {
  let calls = 0
  const send = async () => { calls++; throw new Error('network outcome unknown') }
  const first = submitOrderOnce('failure', {}, send)
  await assert.rejects(first, /unknown/)
  await assert.rejects(submitOrderOnce('failure', {}, send), /unknown/)
  assert.equal(calls, 1)
})

test('a deliberate later order has a new idempotency key', async () => {
  let now = 0
  const ids = []
  const send = async (data, headers) => ids.push(headers['Idempotency-Key'])
  await submitOrderOnce('later', {}, send, () => now)
  now = 1000
  await submitOrderOnce('later', {}, send, () => now)
  assert.equal(ids.length, 2)
  assert.notEqual(ids[0], ids[1])
})
