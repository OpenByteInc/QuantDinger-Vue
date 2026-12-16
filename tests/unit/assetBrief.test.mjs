import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { portfolioBrief, sampleBrief } from '../../src/views/asset-overview/brief.mjs'
import { validateBatch } from '../../src/views/asset-overview/analytics.mjs'
import { screenshotData } from '../../src/views/asset-overview/screenshot.mjs'

const now = 86430
const row = { market: 'USStock', symbol: 'ABC', pnl: -8, value: 120 }
function snapshot () {
  return {
    at: now, total: 300, pnl: -8, missing: [],
    accounts: [{ rows: [row], total: 300 }, { paper: true, rows: [{ ...row, symbol: 'XYZ', pnl: 100 }], total: 500 }],
    paper: { total: 500, pnl: 100, missing: [] }
  }
}

test('the illustrative portfolio balances and never supplies data to a personal brief', () => {
  const demo = sampleBrief()
  assert.equal(demo.total.toFixed(2), '128560.32')
  assert.equal(demo.pnl.toFixed(2), '1260.30')
  assert.equal(portfolioBrief({}, false, now, 30), null)
  assert.equal(portfolioBrief(snapshot(), false, now, 30).total, 300)
})

test('no closing data means floating P&L only, without mixing scopes or filling missing costs', () => {
  const s = snapshot()
  const first = portfolioBrief(s, false, now, 30)
  assert.equal(first.period, 'profit')
  assert.equal(first.pnl, -8)
  assert.equal(first.moves[0].usd, -8)
  assert.equal(first.weight, 0.4)
  assert.equal(portfolioBrief(s, true, now, 30).pnl, 100)
  s.accounts[0].rows.push({ ...row, symbol: 'Q', pnl: null })
  assert.equal(portfolioBrief(s, false, now, 30).pnl, null)
  assert.equal(portfolioBrief(s, false, now, 30).moves.length, 0)
})

test('use only comparable changes, suppress stale and incomplete valuations', () => {
  const s = snapshot()
  const day = { period: 'completed_utc_day', pnl: -200, net_deposits: 1000, unexplained: -2, main_price_effects: [] }
  s.changes = { live: { previous_day: day } }
  const b = portfolioBrief(s, false, now, 30)
  assert.equal(b.period, 'yesterday')
  assert.equal(b.pnl, -200)
  assert.equal(b.flows, 1000)
  assert.equal(b.residual, -2)
  assert.equal(portfolioBrief(s, true, now, 30).period, 'profit')
  assert.equal(portfolioBrief(s, false, now + 901, 30), null)
  s.missing = ['missing']
  assert.equal(portfolioBrief(s, false, now, 30), null)
})

test('a screenshot needs consent, has no fixed price and requires explicit confirmation', async () => {
  const source = readFileSync(new URL('../../src/views/asset-overview/dashboard.js', import.meta.url), 'utf8')
  const methods = new Function('screenshotData', 'clock', 'return {' + 'computed: {' + source.split('  computed: {')[1])(async () => 'mock', () => now)
  const calls = []
  const vm = {
    ...methods.methods, modal: 'import', image: {}, form: { account: '', consent: false, newAccount: 'First' },
    book: { positions: [] }, rows: [], picture: true, paper: true, $nextTick () {},
    state: { version: 2 }, request: async body => {
      calls.push(body)
      return { rows: [{ market: 'USStock', symbol: 'ABC', currency: 'USD', quantity: 3, price: 99, cost: 5 }] }
    }
  }
  await vm.run('extract')
  assert.equal(calls.length, 0)
  vm.form.consent = true
  await vm.run('extract')
  assert.deepEqual(calls.map(call => call.op), ['extract'])
  vm.editImport(0, 'cost', '6')
  vm.preview = validateBatch(vm.rows, [], '')
  vm.canImport = true
  vm.run = (op, data) => calls.push({ op, ...data })
  await vm.submit()
  assert.equal(calls[1].newAccount, 'First')
  assert.equal(calls[1].paper, true)
  assert.equal(calls[1].rows[0].cost, 6)
  assert.equal(calls[1].rows[0].price, undefined)
  assert.ok(!('image' in calls[1]))
})

test('unsupported or oversized images are refused before upload', async () => {
  await assert.rejects(screenshotData({ type: 'text/plain', size: 24 }), /invalid/)
  await assert.rejects(screenshotData({ type: 'image/jpeg', size: 15000001 }), /limit/)
})
