import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('../../src/utils/forthrightDesk.js', import.meta.url), 'utf8')
const { stockOptions, bindingText, previewText } = new Function(source
  .replace(/^import .*$/gm, '')
  .replace(/export /g, '') + '\nreturn {stockOptions, bindingText, previewText}')()
const t = key => key.split('.').pop()

test('regular and native orders never share old parameters or account overrides', () => {
  const fields = { slo_order_price: '10', slo_trigger_price: '12', trade_account: 'other' }
  assert.deepEqual(stockOptions('0', fields, '0'), { trade_type: '0' })
  const saved = stockOptions('1', fields, '1')
  fields.slo_order_price = 20
  assert.deepEqual(saved, { trade_type: '1', strategy_type: '1', fields: { slo_trigger_price: 12, slo_order_price: 10 } })
  assert.throws(() => stockOptions('3', fields, '1'), /invalidOrder/)
  assert.throws(() => stockOptions('2', { spo_trigger_price: 'NaN', spo_order_price: 1 }, '0'), /invalidOrder/)
})

test('HK order type and dated validity stay scoped to the reviewed ticket', () => {
  const terms = { market: 'HKStock', code: 'ELO', validity: '1', until: new Date(Date.now() + 172800000).toISOString().slice(0,10) }
  const order = stockOptions('0', {}, '0', terms)
  assert.equal(order.order_type, 'ELO')
  assert.ok(order.order_valid_enddate > order.order_valid_begindate)
  assert.throws(() => stockOptions('0', {}, '0', { ...terms, until: '2099-12-01' }), /invalidOrder/)
})

test('distinguish unavailable fees from zero, blocked side from permitted side', () => {
  assert.match(previewText({ maximum: 0, fee: null }, 'buy', t), /maxBuy 0\npreview noEstimate/)
  assert.match(previewText({ maximum: 1, fee: { total: 0, commission: 0, market_charge: 0, currency: 'USD' } }, 'sell', t), /maxSell 1\npreview 0 USD/)
  const text = bindingText({ accounts: [{ account_type: 'futures' }, {
    account_type: 'securities', credential_id: 5,
    restrictions: { available: true, client_status: 'A', markets: ['US', 'HK'], not_allow_buy: 0, not_allow_sell: 1 }
  }] }, t)
  assert.match(text, /#5 .*US \/ HK.*buy allowed.*sell restricted/)
  assert.ok(!text.includes('undefined'))
})

const depthScript = readFileSync(new URL('../../src/components/ForthrightDepth.vue', import.meta.url), 'utf8')
  .split('<script>')[1].split('</script>')[0].replace(/^import .*$/gm, '').replace('export default', 'return')
function depthPanel (read) {
  const panel = new Function('fdCall', 'document', depthScript)(read, { hidden: false })
  return { ...panel.data(), ...panel.methods, $el: { open: true, getClientRects: () => [1] },
    credentialId: 3, symbol: 'AAPL', market: 'USStock', pending: false }
}

test('one-sided, stale and collapsed books never expose a fictitious ticket reference', () => {
  const panel = depthPanel(() => assert.fail('closed book should not refresh'))
  const { computed } = new Function('fdCall', 'document', depthScript)(null, { hidden: false })
  panel.context = computed.context.call(panel)
  panel.book = { precision: 2, bids: [[10.25, 3], [10, 5]], asks: [] }
  const quotes = () => computed.bestPrices.call(panel)
  assert.equal(quotes().bid, panel.format(10.25, 2))
  assert.equal(quotes().ask, '—')
  panel.delayed = true
  assert.equal(quotes(), null)
  panel.delayed = false
  panel.$el.open = false
  panel.toggle()
  assert.equal(quotes(), null)
})

test('depth clears on account changes, never restores late data and does not poll a hidden panel', async () => {
  const calls = []
  const panel = depthPanel((route, id, params) => new Promise(resolve => calls.push({ route, id, params, resolve })))
  const first = panel.refresh()
  assert.equal(calls[0].route, 'order-book')
  assert.equal(calls[0].id, 3)
  panel.book = { bids: [[1, 20]] }
  panel.credentialId = 8
  panel.symbol = 'NVDA'
  panel.restart()
  assert.equal(panel.book, null)
  assert.equal(calls[1].id, 8)
  assert.equal(calls[1].params.symbol, 'NVDA')
  const current = { source: 'forthright', bids: [[3, 50]], asks: [], stale: true }
  calls[1].resolve(current)
  calls[0].resolve({ ...current, bids: [[2, 100]] })
  await first
  assert.equal(panel.book, current)
  assert.equal(panel.delayed, true)
  panel.$el.open = false
  panel.nextRead = 0
  await panel.refresh()
  panel.$el.open = true
  panel.$el.getClientRects = () => []
  await panel.refresh()
  assert.equal(calls.length, 2)
})

test('depth requires a credential, rejects fallback quotes and clears failed reads', async () => {
  let calls = 0
  const panel = depthPanel(async () => {
    if (++calls === 1) return { source: 'other', bids: [[22, 1]], asks: [] }
    throw new Error('offline')
  })
  panel.credentialId = null
  await panel.refresh()
  assert.equal(calls, 0)
  panel.credentialId = 3
  await panel.refresh()
  assert.equal(panel.book, null)
  panel.nextRead = 0
  panel.book = { bids: [[100, 3]] }
  await panel.refresh()
  assert.equal(panel.book, null)
  assert.equal(calls, 2)
})
