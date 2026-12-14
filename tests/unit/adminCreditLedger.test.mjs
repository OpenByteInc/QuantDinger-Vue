import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import messages from '../../src/locales/lang/admin-ledger.js'
import { creditActionLabel, ledgerAmount } from '../../src/utils/creditLedger.js'

const read = path => readFileSync(new URL('../../src/' + path, import.meta.url), 'utf8')
const script = read('views/user-manage/UserCreditLedger.vue').match(/<script>([\s\S]*?)<\/script>/)[1]
  .replace(/^import .*$/gm, '').replace('export default', 'result =')

function ledger (getUserCreditsLog) {
  const component = vm.runInNewContext(script, { getUserCreditsLog, result: null })
  return { ...component.data(), user: { id: 17 }, ...component.methods }
}

test('the admin reads the chosen user and page, with no adjustment on either entry point', async () => {
  const source = read('views/user-manage/index.vue')
  assert.match(source, /ledgerUser = record/)
  assert.match(source, /ledgerUser = creditsEditingUser/)
  assert.match(source, /:key="ledgerUser.id"/)
  assert.match(read('api/user.js'), /getUserCreditsLog \(params\)[\s\S]*?url: '\/api\/users\/credits-log',\s*method: 'get'/)
  let query
  const state = ledger(async params => {
    query = { ...params }
    return { code: 1, data: { view: 'spending', items: [], total: 0, page: 1 } }
  })
  await state.load(state.view, 2)
  assert.deepEqual(query, { user_id: 17, page: 2, page_size: 10, view: 'spending' })
  assert.equal(state.page, 1)
  assert.equal(state.failed, false)
  assert.equal(state.loading, false)
})

test('switching views drops stale results and never labels legacy reservations as spending', async () => {
  let resolve
  const state = ledger(({ view }) => view === 'spending'
    ? new Promise(done => { resolve = done })
    : Promise.resolve({ code: 1, data: { items: [{ id: 3 }], total: 11, page: 2 } }))
  const first = state.load('spending', 1)
  await state.load('raw', 2)
  resolve({ code: 1, data: { view: 'spending', items: [], total: 0 } })
  await first
  assert.equal(state.items[0].id, 3)
  assert.equal(state.total, 11)
  assert.equal(state.page, 2)
  const legacy = ledger(async () => ({ code: 1, data: { items: [{ action: 'ai_hold' }], total: 1 } }))
  await legacy.load('spending', 1)
  assert.equal(legacy.view, 'raw')
  assert.equal(legacy.views.includes('spending'), false)
})

test('failed reads clear previous rows and retry the same page', async () => {
  let attempts = 0
  const state = ledger(async () => ++attempts === 1 ? { code: 0 } : { code: 1, data: { items: [{ id: 1 }], total: 12 } })
  state.items = [{ id: 99 }]
  await state.load('raw', 2)
  assert.equal(state.failed, true)
  assert.equal(state.items.length, 0)
  await state.load(state.view, state.page)
  assert.equal(state.failed, false)
  assert.equal(state.page, 2)
  assert.equal(state.items[0].id, 1)
})

test('ledger preserves signed microcredits and distinguishes holds from charges', () => {
  assert.equal(ledgerAmount('-0.000001', 'zh-CN'), '-0.000001')
  assert.equal(ledgerAmount(null, 'en-US'), '—')
  assert.equal(ledgerAmount(0, 'en-US'), '0.00')
  assert.equal(creditActionLabel('ai_hold', String), 'aiToken.ai_hold')
  assert.equal(creditActionLabel('ai_charge', String), 'aiToken.ai_charge')
  assert.equal(creditActionLabel('unknown', String), 'unknown')
  assert.equal(Object.keys(messages).length, 11)
  for (const copy of Object.values(messages)) {
    for (const key of Object.keys(messages['en-US'])) assert.ok(copy[key])
  }
})
