import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { formatCreditBalance } from '../../src/utils/creditBalance.js'
import messages from '../../src/locales/credit-topup.js'

const source = readFileSync(new URL('../../src/views/billing/index.vue', import.meta.url), 'utf8')
const script = source.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/^import .*$/gm, '').replace('export default', 'result =')
const component = vm.runInNewContext(script, { result: null, formatCreditBalance, mapState: () => ({}) })

function state(amount) {
  const context = { topup: { enabled: true, min_usd: 10, max_usd: 1000, credits_per_usd: 500 }, topupAmount: amount }
  context.validTopup = component.computed.validTopup.call(context)
  return context
}

test('top-up preview rejects invalid input and computes the two limits', () => {
  for (const amount of ['', null, -1, 0, 9, 1001, 9.99, 10.01, 20.5, '20.00', '1e2', 1000.01, '10.001', NaN, Infinity]) assert.equal(state(amount).validTopup, false)
  for (const [amount, credits] of [[10, 5000], [21, 10500], [1000, 500000]]) {
    assert.equal(component.computed.topupCredits.call(state(amount)), credits)
  }
})

test('credit products never appear among VIP offers and have a recharge CTA', () => {
  const context = { planItems: [{ code: 'monthly' }, { code: 'new_vip', product_type: 'membership' }, { code: 'pack', product_type: 'credits' }] }
  assert.equal(component.computed.membershipPlans.call(context).map(p => p.code).join(','), 'monthly,new_vip')
  assert.equal(component.computed.creditPlans.call(context)[0].code, 'pack')
  const t = { $t: key => key }
  assert.equal(component.methods.planActionLabel.call(t, { code: 'new_vip' }), 'creditTopup.subscribe')
  assert.equal(component.methods.planActionLabel.call(t, { product_type: 'credits' }), 'creditTopup.recharge')
})

test('opening checkout freezes custom amount and clears it for fixed plans', async () => {
  const context = { ...state(20), purchasing: '', creatingOrder: false }
  await component.methods.buy.call(context, 'credits_custom')
  context.topupAmount = 100
  assert.equal(context.pendingAmount, '20')
  assert.equal(context.pendingPlan, 'credits_custom')
  await component.methods.buy.call(context, 'yearly')
  assert.equal(context.pendingAmount, undefined)
})

test('typed and pasted non-integer values are rejected without changing the amount', () => {
  const context = { topupAmount: '20' }
  for (const value of ['20.5', '-20', '2e2', '+20', '1,000']) {
    const event = { target: { value } }
    component.methods.onTopupAmountInput.call(context, event)
    assert.equal(context.topupAmount, '20')
    assert.equal(event.target.value, '20')
  }
  for (const value of ['', '21', '1000']) {
    component.methods.onTopupAmountInput.call(context, { target: { value } })
    assert.equal(context.topupAmount, value)
  }
})

test('all product and top-up labels are available in every desktop language', () => {
  const keys = Object.keys(messages['en-US']).sort()
  assert.equal(Object.keys(messages).length, 11)
  for (const copy of Object.values(messages)) {
    assert.deepEqual(Object.keys(copy).sort(), keys)
    assert.ok(Object.values(copy).every(value => typeof value === 'string' && value.trim()))
  }
})

test('credit balances display exactly two decimals with thousands separators', () => {
  assert.equal(component.methods.formatCreditBalance('3463.369'), '3,463.37')
  assert.equal(component.methods.formatCreditBalance(0), '0.00')
  assert.equal(component.methods.formatCreditBalance(32.5), '32.50')
  assert.equal(component.methods.formatCreditBalance(-12.345), '-12.35')
})
