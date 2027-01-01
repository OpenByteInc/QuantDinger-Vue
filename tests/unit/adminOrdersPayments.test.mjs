import assert from 'node:assert/strict'
import test from 'node:test'
import vm from 'node:vm'
import { readFileSync } from 'node:fs'

import adminOrderMessages from '../../src/locales/admin-order-overrides.js'

const source = readFileSync(new URL('../../src/views/user-manage/index.vue', import.meta.url), 'utf8')

const script = source.match(/<script>([\s\S]*?)<\/script>/)[1]
  .replace(/^import .*$/gm, '').replace('export default', 'result =')

function confirmation (manualConfirmOrder) {
  const component = vm.runInNewContext(script, {
    baseMixin: {}, mapGetters: () => ({}), formatCreditBalance: String, manualConfirmOrder, result: null
  })
  const state = {
    ...component.methods,
    $t: key => key,
    $confirm: options => { state.gate = options },
    $message: {
      success: msg => { state.success = msg },
      error: msg => { state.error = msg },
      warning: msg => { state.warning = msg }
    },
    loadOrders: () => { state.reloaded = true }
  }
  Object.defineProperty(state, 'locked', { get: () => component.computed.manualReceiptLocked.call(state) })
  return state
}

test('top-ups use credit-specific confirmation and submit only payment evidence', async () => {
  const calls = []
  const state = confirmation(async (id, payload) => {
    calls.push({ id, ...payload })
    return { code: 1 }
  })
  state.openManualConfirm({ id: 11, payment_method: 'usdt', status: 'expired', plan: 'credits_custom', credits_once: 10000 })
  assert.equal(state.locked, false)
  await state.submitManualConfirm()
  assert.equal(state.warning, 'adminOrders.txHashRequired')
  assert.equal(state.gate, undefined)
  state.manualConfirmModal.txHash = ' 0xReceipt '
  await state.submitManualConfirm()
  assert.equal(state.gate.title, 'adminOrders.confirmCreditsTitle')
  assert.equal(state.gate.content, 'adminOrders.confirmCreditsDesc')
  assert.equal(calls.length, 0)
  await Promise.all([state.gate.onOk(), state.gate.onOk()])
  assert.deepEqual(calls, [{ id: 11, tx_hash: '0xReceipt', note: '' }])
  assert.equal(state.success, 'adminOrders.confirmCreditsSuccess')
  assert.ok(state.reloaded)
  assert.equal(state.manualConfirmModal.visible, false)
})

test('only a flagged unfulfilled manual credit order can be retried with its original receipt', async () => {
  const state = confirmation(async () => { throw Object.assign(new Error(), { response: { data: { msg: 'tx_hash_already_used' } } }) })
  const record = {
    id: 8, payment_method: 'usdc', status: 'confirmed', product_type: 'credits', plan: 'pack',
    matched_via: 'manual_admin', can_retry_fulfillment: true, tx_hash: 'original', admin_note: 'ticket'
  }
  for (const change of [
    { payment_method: 'stripe' }, { status: 'cancelled' }, { matched_via: 'amount_suffix' },
    { product_type: 'membership' }, { can_retry_fulfillment: false }, { tx_hash: '' }
  ]) assert.equal(state.canManualConfirm({ ...record, ...change }), false)
  state.openManualConfirm(record)
  assert.equal(state.locked, true)
  assert.equal(state.manualConfirmModal.txHash, 'original')
  assert.equal(state.manualConfirmModal.note, 'ticket')
  await state.submitManualConfirm()
  assert.equal(state.gate.title, 'adminOrders.confirmCreditsTitle')
  assert.equal(state.gate.content, 'adminOrders.retryCreditsWarning')
  await state.gate.onOk()
  assert.equal(state.error, 'adminOrders.receiptConflict')
  assert.equal(state.manualConfirmModal.submitting, false)
  assert.equal(state.manualConfirmModal.visible, true)
  assert.equal(state.success, undefined)
})

test('membership confirmations keep their own warning and success messages', async () => {
  const state = confirmation(async () => ({ code: 1 }))
  state.openManualConfirm({ id: 1, payment_method: 'usdt', status: 'paid', tx_hash: 'paid', plan: 'yearly' })
  await state.submitManualConfirm()
  assert.equal(state.gate.title, 'adminOrders.manualConfirmFinalTitle')
  await state.gate.onOk()
  assert.equal(state.success, 'adminOrders.manualConfirmSuccess')
})

test('admin order list supports USDT, USDC and Stripe with server-side filters', () => {
  assert.match(source, /orderPaymentFilter/)
  assert.match(source, /payment_method: this\.orderPaymentFilter/)
  assert.match(source, /orderPlanFilter/)
  assert.match(source, /plan: this\.orderPlanFilter/)
  assert.match(source, /value="usdc"/)
  assert.match(source, /value="stripe"/)
  assert.match(source, /dataIndex: 'payment_reference'/)
})

test('manual confirmation remains limited to on-chain orders', () => {
  assert.match(source, /\['usdt', 'usdc'\]\.indexOf\(method\)/)
  assert.doesNotMatch(source, /canManualConfirm\(record\.status\)/)
})

test('admin order additions are translated for every desktop locale', () => {
  const locales = ['en-US', 'zh-CN', 'zh-TW', 'ja-JP', 'ko-KR', 'de-DE', 'fr-FR', 'ru-RU', 'th-TH', 'vi-VN', 'ar-SA']
  const keys = Object.keys(adminOrderMessages['en-US'])
  for (const locale of locales) {
    assert.ok(adminOrderMessages[locale], `${locale} messages must exist`)
    for (const key of keys) {
      assert.equal(typeof adminOrderMessages[locale][key], 'string', `${locale} is missing ${key}`)
      assert.ok(adminOrderMessages[locale][key].trim(), `${locale}.${key} must not be empty`)
    }
  }
})

test('admin order loading failures use the localized message', () => {
  assert.match(source, /\$t\('adminOrders\.loadFailed'\)/)
  assert.doesNotMatch(source, /\$message\.error\('Failed to load orders'\)/)
})
