import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import { webcrypto } from 'node:crypto'
import * as strategyRuntime from '../../src/utils/strategyRuntime.js'

test('checks the server snapshot, trade chain and previous files without the share token', async () => {
  const code = readFileSync(new URL('../../src/components/run-tools/verifyFrame.js', import.meta.url), 'utf8')
  const { canonical, verifyFrame, compareFrame } = vm.runInNewContext(
    code.replaceAll('export async function ', 'async function ') + '\n;({ canonical, verifyFrame, compareFrame })',
    { crypto: webcrypto, TextEncoder }
  )
  assert.equal(canonical({ a: 1, Z: 2, A: 3, ä: 4 }), '{"A":3,"Z":2,"a":1,"ä":4}')
  const frame = {
    name: 'Test ✓', asOf: '2026-12-24T10:00:00Z', referralCode: 'rs_test',
    trades: [{ fee: 38.42, quantity: 500, price: 22.40, grossPnl: null }, { price: 1.2e-7, quantity: 0.000004, fee: 0 }],
    curve: [[0.0, -0.0, 1e-6, 1e-7, 1e20, 1e21]],
    proof: {
      version: 'qd-run-sha256-v1', offset: 0,
      anchor: 'bf9b61020937b8c9171cfb30200077ad8604ab6bf88a3630b8c17ef28e9b1cf3',
      head: '36ee0494a58d6a64a7bb139b8541d37848971fbbfa001803d77d91916c6ea7c8',
      digest: '1d9be4de9eb7678ef470ae10df212ca0446b21b0c27c092222a1c721eb196241'
    }
  }
  assert.equal((await verifyFrame(frame)).length, 3)
  assert.equal(await compareFrame(JSON.parse(JSON.stringify(frame)), frame), 'sameHistory')
  const later = { asOf: '2026-12-24T11:00:00Z', referralCode: frame.referralCode, trades: frame.trades }
  const altered = {
    ...later, trades: [{ ...frame.trades[0], quantity: 501 }, frame.trades[1]],
    proof: { ...frame.proof, head: '8b52399ea7e40e2921eea6d52d7b49ae35185e259081232511476a4bf3974896',
      digest: 'cc0f16f87abe6b03d57142702621554dc8e180783dad5020226ad1bc77150f47' }
  }
  const appended = {
    ...later, trades: [{ price: 25, quantity: 50 }, ...frame.trades],
    proof: { ...frame.proof, head: '1af9bbe6e699ae8bfe93edfc89ea67ac1760a438c26d31c65402c4de38bf82ac',
      digest: '4a9b16e4d07e9e6c533a705540834339107791ce432580c4771ba762abf43549' }
  }
  const named = {
    ...later, symbolNames: { AAPL: { en: 'Apple' } },
    proof: { ...frame.proof, digest: 'f92d71288b4f2a77baf0ac054e0b676e6d75679261ef13322579414ef984cd72' }
  }
  assert.equal(await compareFrame(frame, altered), 'changedHistory')
  assert.equal(await compareFrame(frame, appended), 'sameHistory')
  assert.equal(await compareFrame(frame, named), 'sameHistory')
  assert.equal(await compareFrame(named, frame), 'noOverlap')
  await assert.rejects(verifyFrame({ ...frame, asOf: '2026-12-24T11:00:00Z' }))
  await assert.rejects(verifyFrame({ ...frame, trades: frame.trades.slice(1) }))
  await assert.rejects(verifyFrame({ ...frame, trades: [...frame.trades].reverse() }))
  await assert.rejects(verifyFrame({ ...frame, trades: [{ ...frame.trades[0], fee: 0 }, frame.trades[1]] }))
})

test('verified local history survives a rewritten, re-hashed server snapshot and deletion', async () => {
  const code = readFileSync(new URL('../../src/components/run-tools/verifyFrame.js', import.meta.url), 'utf8')
  const cache = new Map()
  const localStorage = { getItem: k => cache.get(k) ?? null, setItem: (k, value) => cache.set(k, value) }
  const api = vm.runInNewContext(
    code.replaceAll('export async function ', 'async function ') + '\n;({ hash, version, verifyVisit, compareFrame })',
    { crypto: webcrypto, TextEncoder, localStorage }
  )
  async function issue (trades, day, legacy = false) {
    const anchor = await api.hash([api.version, 'rs_test'])
    const proof = { anchor, version: api.version, offset: 0, head: anchor }
    const frame = { trades, referralCode: 'rs_test', asOf: '2026-12-0' + day, proof }
    if (legacy) frame.earlierTrades = true
    for (const [index, row] of [...trades].reverse().entries()) {
      proof.head = await api.hash([api.version, index + 1, proof.head, row])
    }
    proof.digest = await api.hash(frame)
    return frame
  }
  const visit = frame => api.verifyVisit(frame, 'private-token', () => true)
  const rows = Array.from({ length: 121 }, (_, i) => ({ price: 121 - i }))
  const first = await issue(rows, 1)
  assert.equal(await visit(first), 'recorded')
  assert.doesNotMatch(JSON.stringify([...cache]), /private-token|price|rs_test/)
  const later = await issue([{ price: 122 }, ...rows], 2)
  assert.equal(await visit(later), 'sameHistory')
  const checkpoint = [...cache.values()][0]
  const changed = await issue([...later.trades.slice(0, -1), { price: 99 }], 3)
  assert.equal(await visit(changed), 'changedHistory')
  assert.equal(await visit(await issue([], 3)), 'changedHistory')
  assert.equal(await visit(first), 'noOverlap')
  assert.equal([...cache.values()][0], checkpoint)
  assert.equal(await api.compareFrame(first, changed), 'changedHistory')
  assert.equal(await api.compareFrame(await issue(rows.slice(0, 50), 1, true), later), 'sameHistory')
  await assert.rejects(visit({ ...later, trades: [] }))
  localStorage.getItem = () => { throw new Error('storage disabled') }
  assert.equal(await visit(later), 'verified')
})

test('all fills, including the first, survive a refresh reusing the same public history', async () => {
  const historyId = 'f'.repeat(64)
  const original = { historyId, referralCode: 'r', curve: [[1, 0], [2, 1]],
    trades: Array.from({ length: 1237 }, (_, i) => ({ price: 1237 - i })) }
  const { state } = component('PublicRun', url => {
    if (!url.includes('?')) return original
    assert.ok(url.endsWith('?history=' + historyId))
    return { historyId, reuseHistory: true, referralCode: 'r', curve: [[3, 2]], trades: [] }
  })
  state.$route = { params: { token: 't'.repeat(43) } }
  await state.load()
  assert.equal(state.tradePages, 124)
  state.tradePage = 124
  await state.load()
  assert.equal(state.tradeRows.length, 7)
  assert.equal(state.tradeRows[6].price, 1)
  assert.equal(state.item.reuseHistory, undefined)
  assert.deepEqual(state.item.curve, [[1, 0], [3, 2]])
})

test('public decision search includes only opted-in analysis, positions require capital', () => {
  const { state } = component('HistoryList')
  const row = { action: 'hold', trigger: 'initial', changes: [],
    analysis: { outlook: 'Support', reasons: [['01044.HK', 'Monitor demand']], watch: [], levels: [], orders: [] } }
  Object.assign(state, { rows: [row], published: true, pageSize: 10, query: 'demand' })
  assert.equal(state.count, 1)
  state.query = '01044.hk'
  assert.equal(state.count, 1)
  const form = component('RunShare').state
  assert.equal(form.unavailable('positionDetails', ['positions', 'pnl']), true)
  assert.equal(form.unavailable('decisionDetails', ['decisions', 'pnl', 'capital']), true)
  const page = component('PublicRun').state
  page.item = { trades: Array.from({ length: 21 }, (_, index) => index) }
  assert.equal(page.tradePages, 3)
  assert.equal(page.tradeRows.length, 10)
  page.tradePage = 3
  assert.equal(page.tradeRows[0], 20)
})

test('public positions and fills page independently, clamp on refresh and reset with the link', () => {
  const { state, watch } = component('PublicRun')
  const rows = n => Array.from({ length: n }, (_, k) => ({ symbol: 'T' + k }))
  state.item = { trades: rows(30), positions: rows(21) }
  state.$nextTick = () => {}
  assert.equal(state.positionPages, 3)
  assert.equal(state.positionRows.length, 10)
  state.turnPage('positions', 3)
  state.turnPage('trades', 2)
  assert.equal(state.positionRows.length, 1)
  assert.equal(state.positionRows[0].symbol, 'T20')
  assert.equal(state.tradeRows[0].symbol, 'T10')
  state.item.positions = rows(9)
  watch.positionPages.call(state, state.positionPages)
  assert.equal(state.positionPage, 1)
  assert.equal(state.tradePage, 2)
  state.load = () => {}
  watch['$route.params.token'].call(state)
  assert.equal(state.tradePage, 1)
  assert.equal(state.positionPage, 1)
})

test('public pager shows the last partial range and bounds navigation for a long list', () => {
  const { state } = component('RecordPager')
  Object.assign(state, { current: 3, pageSize: 10, total: 21 })
  assert.equal(state.start, 21)
  assert.equal(state.end, 21)
  assert.deepEqual([...state.numbers], [1, 2, 3])
  state.current = 12
  state.total = 195
  assert.deepEqual([...state.numbers], [1, -1, 12, -2, 20])
})

test('catalog labels change with locale, preserve unknown tickers and match decision searches', () => {
  const page = component('PublicRun').state
  page.item = { symbolNames: { '01044.HK': { en: 'HENGAN', 'zh-CN': '恒安国际' } } }
  page.$i18n = { locale: 'zh-CN' }
  assert.equal(page.security('01044.HK'), '01044.HK · 恒安国际')
  assert.equal(page.security('ABC'), 'ABC')
  const list = component('HistoryList').state
  Object.assign(list, { published: true, pageSize: 10, names: page.names, rows: [
    { changes: [{ symbol: '01044.HK' }] }, { changes: [{ symbol: 'ABC' }] }
  ], query: '恒安' })
  assert.equal(list.count, 1)
  page.$i18n.locale = 'ko-KR'
  assert.equal(page.security('01044.HK'), '01044.HK · HENGAN')
  list.names = page.names
  list.query = 'hengan'
  assert.equal(list.count, 1)
})

function component (name, callRun, dependencies = {}) {
  const file = new URL('../../src/components/run-tools/' + name + '.vue', import.meta.url)
  const script = readFileSync(file, 'utf8').split('<script>')[1].split('</script>')[0]
  const options = vm.runInNewContext(script.replace(/^import .*$/gm, '').replace('export default', 'result ='), {
    SelectLang: {}, TOGGLE_NAV_THEME: 'theme',
    HistoryList: {},
    InvestmentAudit: {},
    InvestmentLearning: {},
    RecordPager: {},
    RunProof: {},
    PositionMix: {},
    ...dependencies,
    callRun, shareLink: token => 'link/' + token, clearTimeout, setTimeout: () => 1
  })
  const state = { ...options.data?.(), ...options.methods, $t: key => key }
  for (const [key, get] of Object.entries(options.computed)) Object.defineProperty(state, key, { get })
  return { state, watch: options.watch }
}

test('ten records keep the pager visible and only the newest decision starts expanded', () => {
  const { state } = component('HistoryList')
  const rows = Array.from({ length: 10 }, (_, at) => ({ at: String(at), ref: String(at + 11) }))
  Object.assign(state, { rows, total: 10, page: 1, pageSize: 10 })
  assert.equal(state.pages, 1)
  assert.equal(state.visible.length, 10)
  assert.deepEqual(rows.filter(state.isOpen.bind(state)), [rows[0]])
  state.toggle(rows[0])
  state.toggle(rows[2])
  state.rows = rows.map(row => ({ ...row }))
  assert.deepEqual(state.visible.filter(state.isOpen.bind(state)), [rows[2]])
  let payload
  state.$emit = (name, data) => { payload = data }
  state.total = 11
  state.request(2)
  assert.equal(payload.page, 2)
  state.page = 2
  state.rows = [{ ref: 'old', at: 'old' }]
  assert.equal(state.pages, 2)
  assert.equal(state.start, 10)
  assert.equal(state.isOpen(state.rows[0]), false)
  state.query = '  00175  '
  state.filter('failed')
  assert.equal(payload.action, 'failed')
  assert.equal(payload.query, '00175')
  assert.equal(payload.page, 1)
})

test('public history searches only published fields across both pages without requesting private data', () => {
  const { state, watch } = component('HistoryList')
  const rows = Array.from({ length: 20 }, (_, n) => ({
    at: String(n), trigger: 'retry', factor: 'macro', action: n < 14 ? 'hold' : 'rebalance',
    changes: n < 14 ? [] : [{ symbol: 'AAPL' }], outlook: 'hidden'
  }))
  Object.assign(state, { rows, published: true, pageSize: 10 })
  assert.equal(state.visible.length, 10)
  assert.equal(state.isOpen(rows[0]), true)
  state.request(2)
  assert.equal(state.visible.length, 10)
  assert.equal(state.visible[0], rows[10])
  assert.equal(state.isOpen(rows[10]), false)
  state.query = 'aapl'
  watch.query.call(state)
  assert.equal(state.current, 1)
  assert.equal(state.count, 6)
  assert.equal(state.isOpen(rows[14]), true)
  state.filter('hold')
  assert.equal(state.count, 0)
  state.query = 'macro'
  assert.equal(state.count, 14)
  state.query = 'hidden'
  assert.equal(state.count, 0)
})

test('owner search uses server pagination, encodes input and clears filters on view change', async () => {
  const urls = []
  const { state } = component('InvestmentHistory', url => {
    urls.push(url)
    return { items: [], pageSize: 10, page: 1 }
  })
  Object.assign(state, { strategyId: 7, view: 'decisions' })
  await state.requestHistory({ page: 2, query: '#A&B', action: 'hold' })
  assert.equal(urls[0], 'strategies/7/ai-usage?view=decisions&page=2&q=%23A%26B&action=hold')
  state.view = 'credits'
  await state.reset()
  assert.equal(urls[1], 'strategies/7/ai-usage?view=credits&page=1')
  assert.equal(state.query, '')
  assert.equal(state.filterAction, '')
})

test('deferred decisions have specific localized reasons and never appear as pending fills', () => {
  const { state } = component('InvestmentHistory')
  const status = 'deferred'
  for (const reason of ['no_live_quote', 'removed_from_pool', 'direction_changed', 'review_price_changed', 'insufficient_cash']) {
    assert.equal(state.executionText({ status, reason }), 'runTools.deferred_' + reason)
  }
  assert.equal(state.executionText({ status, reason: 'below_board_lot' }), 'runTools.review_lotDeferred')
  assert.equal(state.executionText({ status, reason: 'unknown' }), 'runTools.notSubmitted')
  for (const reason of ['position_cap', 'lotUnavailable']) {
    assert.equal(state.executionText({ status, reason }), 'runTools.deferred_' + reason)
  }
  for (const reason of ['lotSize', 'lotChanged', 'localCheck', 'inflight', 'budget', 'queueUnavailable']) {
    assert.equal(state.executionText({ status: 'notSubmitted', reason }), 'runTools.notSubmitted · runTools.reject_' + reason)
  }
  assert.equal(state.executionText({ status: 'notSubmitted', reason: 'private' }), 'runTools.notSubmitted')
  assert.equal(state.executionText({ status: 'filled' }), 'runTools.orderFilled')
})

test('private history separates model calls from plans, keeps precision and drops stale responses', async () => {
  let finish
  const urls = []
  const { state } = component('InvestmentHistory', url => {
    urls.push(url)
    if (url.includes('/7/')) return new Promise(resolve => { finish = resolve })
    return { items: [], calls: 11, credits: '5.000009', pageSize: 10, page: 1 }
  })
  state.$i18n = { locale: 'en-US' }
  state.strategyId = 7
  state.view = 'decisions'
  const previous = state.load(1)
  state.strategyId = 70
  state.view = 'credits'
  await state.reset()
  finish({ items: [{ ref: 'old' }] })
  await previous
  assert.deepEqual(urls, ['strategies/7/ai-usage?view=decisions&page=1', 'strategies/70/ai-usage?view=credits&page=1'])
  assert.equal(state.result.calls, 11)
  assert.equal(state.number(state.result.credits), '5.000009')
  assert.equal(state.charge({ state: 'settled', credits: '0.000001' }), '0.000001')
  for (const status of ['running', 'unknown']) assert.equal(state.charge({ state: status }), 'runTools.unsettled')
  for (const status of ['failed', 'released']) assert.equal(state.charge({ state: status }), 'runTools.noCharge')
  assert.equal(state.stage('allocate2'), 'runTools.allocationStage · 2')
  assert.equal(state.stage('screen2'), 'runTools.screenStage · 2')
  assert.equal(state.issueText({ state: 'failed', issue: 'scope' }), 'runTools.review_scope')
  assert.equal(state.issueText({ state: 'failed', issue: 'untrusted' }), '')
  const alert = { watch: { A: 3 }, levels: { B: { above: 22.5, below: 21 } } }
  assert.deepEqual([...state.priceAlerts(alert)], ['A ±3%', 'B ≥ 22.5', 'B ≤ 21'])
  assert.equal(state.priceAlerts({ ...alert, state: 'discarded' }).length, 0)
  assert.equal(state.action({ state: 'discarded', action: 'rebalance' }), 'runTools.expiredPlan')
  assert.equal(state.action({ insufficient: true }), 'runTools.noCredits')
  assert.equal(state.trigger('other'), 'runTools.review')
  assert.equal(state.result.items.length, 0)
})

test('usage errors never look like zero consumption', async () => {
  const { state } = component('InvestmentHistory', () => { throw new Error('offline') })
  state.strategyId = 8
  state.view = 'credits'
  await state.load(1)
  assert.equal(state.error, true)
  assert.equal(state.result, null)
  assert.equal(state.busy, false)
})

test('share actions return their requests and cancellation keeps the link active', async () => {
  const methods = []
  let confirmed = false
  const { state } = component('RunShare', async (_, method) => {
    methods.push(method)
    return { active: method === 'get' }
  }, { window: { confirm: () => confirmed } })
  state.strategyId = 7
  const fetch = state.open()
  assert.equal(typeof fetch.then, 'function')
  await fetch
  assert.equal(state.active, true)
  state.confirmAction('delete')
  assert.deepEqual(methods, ['get'])
  confirmed = true
  const revoke = state.confirmAction('delete')
  assert.equal(typeof revoke.then, 'function')
  await revoke
  assert.deepEqual(methods, ['get', 'delete'])
  assert.equal(state.active, false)
})

test('new links start with attribution and relative performance and discards late link responses', async () => {
  let reply
  const { state, watch } = component('RunShare', (_, method) => method === 'get'
    ? { active: false, byline: { name: 'Demo' } }
    : new Promise(resolve => { reply = resolve }))
  state.strategyId = 7
  await state.save('get')
  assert.deepEqual([...state.fields], ['author', 'returnPct', 'curve', 'drawdown'])
  assert.ok(!state.available.includes('model'))
  state.ai = true
  assert.ok(state.available.includes('model'))
  watch.fields.call(state, ['pnl', 'trades'])
  assert.deepEqual([...state.fields], ['trades'])
  const request = state.save('post')
  state.clear()
  reply({ active: true, token: 'private' })
  await request
  assert.equal(state.link, '')
  assert.equal(state.active, false)
})

test('public performance chart handles empty, flat and irregular observations without adding private fields', () => {
  const { state } = component('PublicRun')
  state.$i18n = { locale: 'en-US' }
  state.item = { curve: [] }
  assert.deepEqual([...state.metrics], [])
  assert.deepEqual([...state.lists], [])
  assert.equal(state.chart, null)
  const time = n => new Date(Date.UTC(2026, 11, 14, 6, 0, n)).toISOString()
  state.item.curve = [[time(0), 0], [time(15), 0], [time(60), 0]]
  assert.equal(state.chart.points[1].x, 25)
  assert.equal(state.chart.points[1].y, 50)
  assert.equal(state.chart.grid.length, 1)
  state.item.curve[2][1] = -0.0061
  assert.equal(state.metric('returnPct', -0.0061), '-0.0061%')
  assert.equal(state.metric('pnl', -0.06100974), '-0.06')
  assert.equal(state.metric('capital', 1000), '1,000.00')
  assert.equal(state.price(0.00005125), '0.00005125')
  state.seek({ clientX: 24, currentTarget: { getBoundingClientRect: () => ({ left: 0, width: 100 }) } })
  assert.equal(state.cursorIndex, 1)
  state.item.curve = [[time(0), 0], [time(0), 1]]
  assert.equal(state.chart, null)
})

test('a revoked share clears the previous snapshot, including when requests overlap', async () => {
  let reply
  const { state } = component('PublicRun', () => new Promise(resolve => { reply = resolve }))
  state.$route = { params: { token: 'a'.repeat(43) } }
  state.item = { name: 'previous' }
  const previous = state.load()
  state.$route.params.token = 'invalid'
  await state.load()
  reply({ name: 'old data' })
  await previous
  assert.equal(state.item, null)
  assert.equal(state.error, true)
})

test('AI guidance and account confirmation use theme colors inside the Ant form', () => {
  const source = readFileSync(new URL('../../src/components/run-tools/InvestmentForm.vue', import.meta.url), 'utf8')
  for (const selector of ['.manager-note', '.manager-intro', 'small']) {
    const block = source.split('<style').pop().split('}').find(rule => rule.includes('.manager-form ' + selector))
    assert.match(block, /color:\s*var\(--qd-text-secondary\)/)
    assert.doesNotMatch(block, /opacity:/)
  }
  assert.match(source, /\.manager-form \.ant-checkbox-wrapper\s*\{\s*color:\s*var\(--qd-text\)/)
})

test('AI form saves a stopped simulation and resets account confirmation on market change', async () => {
  const requests = []
  const { state } = component('InvestmentForm', (...args) => {
    requests.push(args)
    return { id: 42 }
  })
  state.$i18n = { locale: 'en-US' }
  state.$emit = () => {}
  state.symbols = 'aapl, nvda'
  state.form.model = 'selected'
  assert.deepEqual([...new Set(Object.values(state.form.weights))], [20])
  const source = readFileSync(new URL('../../src/components/run-tools/InvestmentForm.vue', import.meta.url), 'utf8')
  assert.doesNotMatch(source, /v-model[^=]*="form\.(weights|preference)/)
  await state.save()
  assert.equal(requests.length, 1)
  const [url, method, data] = requests[0]
  assert.equal(url, 'strategies/ai-investment')
  assert.equal(method, 'post')
  assert.equal(data.mode, 'signal')
  assert.deepEqual([...data.symbols], ['AAPL', 'NVDA'])
  assert.equal(data.weights.events, 20)
  assert.equal(data.model, 'selected')
  assert.equal(data.drawdown, null)
  for (const key of ['cap', 'stop', 'take']) assert.ok(!(key in data))
  for (const value of ['0', -5, 101, 'NaN']) {
    state.form.drawdown = value
    await state.save()
  }
  assert.equal(requests.length, 1)
  state.form.drawdown = '8.5'
  await state.save()
  assert.equal(requests[1][2].drawdown, 8.5)
  state.form.drawdown = ''
  await state.save()
  assert.equal(requests[2][2].drawdown, null)
  state.form.credentialId = 5
  state.form.confirmed = true
  state.resetMarket()
  assert.equal(state.form.credentialId, '')
  assert.equal(state.form.confirmed, false)
  assert.equal(state.basket.length, 0)
})

test('share settings can recover from an unavailable service without publishing', async () => {
  const attempts = []
  const { state } = component('RunShare', (_, method) => {
    attempts.push(method)
    if (attempts.length === 1) throw new Error('offline')
    return { active: false }
  })
  state.open()
  assert.equal(state.visible, true)
  assert.equal(state.loaded, false)
  assert.ok(state.notice)
  await state.save('get')
  assert.equal(state.loaded, true)
  assert.equal(state.notice, '')
  assert.deepEqual(attempts, ['get', 'get'])
  assert.ok(!state.available.includes('author'))
  assert.deepEqual([...state.fields], ['returnPct', 'curve', 'drawdown'])
  state.clear()
  assert.equal(state.visible, false)
})

test('adaptive manager submits a single market pool and never mixes in custom picks', async () => {
  const requests = []
  const { state } = component('InvestmentForm', (_, method, body) => {
    requests.push(body)
    return { id: 17 }
  })
  state.$i18n = { locale: 'en-US' }
  state.$emit = () => {}
  state.form.model = 'model'
  state.pools = [
    { id: 1, name: 'Index', market: 'USStock', code: 'nasdaq100', member_count: 101 },
    { id: 2, name: 'HK', market: 'HKStock', code: 'hk_tech30', member_count: 30 }
  ]
  state.pools[0].name = ''
  state.pools[0].name_i18n_key = 'universe.catalog.nasdaq100'
  state.$te = k => k.endsWith('.nasdaq100')
  state.chooseScope()
  assert.match(state.suggestedName, /nasdaq100/)
  assert.equal(state.poolLabel({ code: 'fallback' }), 'fallback')
  state.symbols = 'AAPL'
  await state.save()
  assert.equal(requests[0].poolId, 1)
  assert.equal(requests[0].frequency, 'adaptive')
  assert.deepEqual([...requests[0].symbols], [])
  state.form.market = 'HKStock'
  state.resetMarket()
  assert.equal(state.poolId, 2)
  state.form.mode = 'live'
  await state.save()
  assert.equal(requests.length, 1)
  state.form.mode = 'signal'
  state.poolId = 0
  for (let n = 0; n < 16; n++) state.toggle(String(1000 + n))
  await state.save()
  assert.equal(requests[1].poolId, null)
  assert.equal(requests[1].symbols.length, 16)
})

test('trade disclosure requires all amount permissions and AI history is opt-in', () => {
  const { state, watch } = component('RunShare')
  assert.ok(!state.available.includes('decisions'))
  state.ai = true
  assert.ok(state.available.includes('decisions'))
  const all = ['tradeDetails', 'trades', 'pnl', 'capital']
  assert.equal(state.unavailable('tradeDetails', all), false)
  for (const removed of all.slice(1)) {
    state.fields = all.filter(k => k !== removed)
    watch.fields.call(state, state.fields)
    assert.ok(!state.fields.includes('tradeDetails'))
  }
})

test('shared trade details distinguish missing, zero, fees and losses', () => {
  const { state } = component('PublicRun')
  state.$i18n = { locale: 'en-US' }
  state.item = { trades: [{ price: 1 }] }
  assert.equal(state.detailed, false)
  state.item.trades[0].quantity = 1
  assert.equal(state.detailed, true)
  assert.equal(state.amount(null, true), '—')
  assert.equal(state.amount(0, true), '0.00')
  assert.equal(state.amount(-0.04102025, true), '-0.04102025')
  assert.equal(state.amount(0.00998449), '0.00998449')
})

test('paper labels require an exact broker, account and demo environment', async () => {
  const client = readFileSync(new URL('../../src/components/run-tools/client.js', import.meta.url), 'utf8')
  const sandbox = { exchange_id: 'forthright', environment: 'sandbox', gateway: 'https://test-openapi-gw.techfx88.com/' }
  const items = [
    { exchange_id: 'alpaca', environment: 'demo', id: 13 },
    { ...sandbox, id: 14 }, { ...sandbox, id: 15, environment: 'live' },
    { ...sandbox, id: 16, gateway: 'https://example.com/' }, { ...sandbox, id: 17, gateway: null }
  ]
  const http = async () => ({ code: 1, data: { items } })
  const { isPaperRun, paperAccounts, isForthrightPaper } = vm.runInNewContext(
    client.replace(/^import .*$/gm, '').replaceAll('export ', '') + '\n({ isPaperRun, paperAccounts, isForthrightPaper })', { http, ...strategyRuntime })
  const { state } = component('InvestmentForm', http, { isForthrightPaper })
  state.accounts = [...items.map(a => ({ ...a, account_type: 'securities' })), { ...sandbox, id: 18, account_type: 'futures' }]
  state.form.mode = 'live'
  for (const id of [13, 14, 15, 16, 17, 18]) {
    state.form.credentialId = id
    assert.equal(state.isForthrightSandbox, id === 14)
  }
  assert.equal(state.eligibleAccounts.some(a => a.id === 18), false)
  const modes = await paperAccounts()
  const isPaper = run => isPaperRun(run, modes)
  const row = { execution_mode: 'live', exchange_config: { exchange_id: 'alpaca', credential_id: '13' } }
  assert.equal(isPaper(row), true)
  assert.equal(isPaper({ ...row, exchange_config: JSON.stringify(row.exchange_config) }), true)
  assert.equal(isPaperRun(row, null), null)
  assert.equal(isPaperRun({ ...row, execution_mode: 'signal' }, null), false)
  assert.equal(isPaperRun({ ...row, exchange_config: { exchange_id: 'okx' } }, null), false)
  assert.equal(isPaper({ ...row, execution_mode: 'signal' }), false)
  assert.equal(isPaper({ ...row, exchange_config: { exchange_id: 'ibkr', credential_id: 13 } }), false)
  assert.equal(isPaper({ execution_mode: 'live', trading_config: row.exchange_config }), true)
  assert.equal(isPaper({ ...row, exchange_config: { exchange_id: 'forthright', credential_id: 13 } }), null)
  for (const id of [14, 15, 16, 17]) {
    assert.equal(isPaper({ ...row, exchange_config: { exchange_id: 'forthright', credential_id: id } }), id === 14)
  }
})

test('public runs use the application palette and language control without a native select', () => {
  const source = readFileSync(new URL('../../src/components/run-tools/PublicRun.vue', import.meta.url), 'utf8')
  assert.doesNotMatch(source, /<select\b(?!-)|prefers-color-scheme|#101215|#191c21/)
  assert.match(source, /<select-lang\b/)
  assert.match(source, /--page: var\(--qd-page\)/)
  assert.match(source, /--panel: var\(--qd-surface\)/)
  assert.match(source, /\.rp-language:focus-visible\s*\{[^}]*text-decoration: underline/)
})

test('the public page reads both application dark modes and uses the shared toggle', () => {
  const { state } = component('PublicRun')
  const app = { theme: 'dark' }
  state.$store = { state: { app }, commit (key, mode) { assert.equal(key, 'theme'); app.theme = mode } }
  assert.equal(state.dark, true)
  state.toggleTheme()
  assert.equal(state.dark, false)
  state.toggleTheme()
  assert.equal(app.theme, 'realdark')
  assert.equal(state.dark, true)
})

test('existing shares stay anonymous until their owner enables attribution', async () => {
  const { state } = component('RunShare', () => ({ active: true, byline: { name: 'Demo' }, fields: ['name', 'curve'] }))
  state.strategyId = 20
  await state.save('get')
  assert.deepEqual([...state.fields], ['name', 'curve'])
  state.toggle('author')
  assert.ok(state.fields.includes('author'))
  state.toggle('author')
  assert.ok(!state.fields.includes('author'))
})

test('the public byline falls back to initials and never embeds arbitrary links', () => {
  const { state } = component('PublicRun')
  state.item = {}
  assert.equal(state.avatar, '')
  state.item.author = { name: '李经理', avatar: '/avatar2.jpg' }
  assert.equal(state.initial, '李')
  assert.equal(state.avatar, '/avatar2.jpg')
  state.failedAvatar = state.avatar
  assert.equal(state.avatar, '')
  for (const url of ['//malicious.test', 'javascript:alert(1)', 'https://avatars.githubusercontent.com/u/1?token=secret']) {
    state.item.author.avatar = url
    assert.equal(state.avatar, '')
  }
  const source = readFileSync(new URL('../../src/components/run-tools/PublicRun.vue', import.meta.url), 'utf8')
  assert.match(source, /rp-join[\s\S]*rel="noopener noreferrer"[\s\S]*rp-legal[\s\S]*runTools.noticeRisk/)
})

test('select all includes dependent amounts and only available fields, reopening restores the saved link', async () => {
  const { state, watch } = component('RunShare', () => ({ active: true, fields: ['curve'], token: 'example', byline: { name: 'Demo' } }))
  state.strategyId = 20
  await state.save('get')
  assert.equal(state.link, 'link/example')
  for (const ai of [false, true]) {
    state.ai = ai
    state.toggleAll()
    watch.fields.call(state, state.fields)
    assert.equal(state.allSelected, true)
    assert.ok(state.fields.includes('tradeDetails'))
    assert.ok(state.fields.includes('author'))
    assert.equal(state.fields.includes('decisions'), ai)
    state.toggleAll()
    assert.equal(state.fields.length, 0)
  }
  state.clear()
  assert.equal(state.link, '')
  await state.save('get')
  assert.equal(state.link, 'link/example')
  assert.deepEqual([...state.fields], ['curve'])
})

test('registration uses the public referral and never the read token or broker badge', () => {
  const { state } = component('PublicRun', null, { window: { location: { origin: 'https://app.test', pathname: '/base/' } } })
  state.item = { referralCode: 'rs_' + 'a'.repeat(32), mode: 'paper' }
  assert.equal(state.visitUrl, 'https://app.test/base/#/user/login?ref=' + state.item.referralCode)
  state.item.referralCode = 'https://example.org'
  assert.equal(state.visitUrl, 'https://www.quantdinger.com/')
  const source = readFileSync(new URL('../../src/components/run-tools/PublicRun.vue', import.meta.url), 'utf8')
  assert.doesNotMatch(source, /item\.mode\b/)
  assert.equal(source.match(/:href="visitUrl"/g).length, 3)
})

test('public run tabs respect grants, preserve independent pages and reset for a different link', () => {
  const { state, watch } = component('PublicRun')
  state.item = { capital: 1000, pnl: -5.77, positions: [], trades: Array(111).fill({}), decisions: [{}] }
  assert.equal(state.headline, 'currentEquity')
  assert.deepEqual([...state.tabs], ['positions', 'trades', 'decisions'])
  assert.equal(state.activeTab, 'trades')
  state.tradePage = 11
  state.selectedTab = 'positions'
  assert.equal(state.activeTab, 'positions')
  state.selectedTab = 'trades'
  assert.equal(state.tradeRows.length, 10)
  state.item = { returnPct: 0, decisions: [] }
  assert.equal(state.activeTab, 'decisions')
  assert.equal(state.headline, 'returnPct')
  assert.equal(state.hasSidebar, false)
  state.item = { curve: [], model: 'demo', decisions: [] }
  assert.equal(state.hasSidebar, true)
  assert.equal(state.splitOverview, false)
  state.item = { returnPct: 1, positions: [{ symbol: 'BTC', side: 'long' }] }
  assert.equal(state.splitOverview, false)
  state.item.positions[0].marketValue = 1
  assert.equal(state.splitOverview, true)
  state.item = { name: 'Anonymous' }
  assert.equal(state.tabs.length, 0)
  assert.equal(state.headline, undefined)
  state.hours = 24
  state.sideOpen = true
  state.load = () => {}
  watch['$route.params.token'].call(state)
  assert.equal(state.sideOpen, false)
  assert.equal(state.selectedTab, null)
  assert.equal(state.hours, 0)
  assert.equal(state.tradePage, 1)
})

test('public run ranges use the snapshot clock and keep the full curve for verification', () => {
  const { state } = component('PublicRun')
  const curve = Object.freeze(Array.from({ length: 80 }, (_, i) => [new Date(3600000 * i).toISOString(), i - 90]))
  state.item = { curve }
  assert.deepEqual([...state.periods], [6, 24])
  state.setPeriod(24)
  assert.equal(state.chart.points.length, 25)
  assert.equal(state.visibleCurve[0][1], -35)
  assert.equal(state.cursor[1], -11)
  state.seek({ clientX: 0, currentTarget: { getBoundingClientRect: () => ({ left: 0, width: 100 }) } })
  assert.equal(state.cursor[1], -35)
  state.setPeriod(0)
  assert.equal(state.cursorIndex, 79)
  assert.equal(state.visibleCurve, curve)
  state.item = { curve: [curve[0], curve[79]] }
  assert.equal(state.periods.length, 0)
})

test('position mix groups symbols, retains the tail and never fills in missing prices', () => {
  const { state } = component('PositionMix')
  const rows = Array.from({ length: 8 }, (_, i) => ({ symbol: 'A' + i, marketValue: i + 1, side: 'long' }))
  state.rows = [...rows, { symbol: 'A0', marketValue: 11, side: 'short' }]
  assert.equal(state.symbolCount, 8)
  assert.equal(state.sides.short, 1)
  assert.equal(state.sides.long, 8)
  assert.equal(state.breakdown[0].name, 'A0')
  assert.equal(state.breakdown[0].value, 12)
  assert.equal(state.breakdown.length, 6)
  assert.equal(state.breakdown[5].value, 9)
  assert.equal(state.total, 47)
  state.rows = [...rows, { symbol: 'B', marketValue: null, side: 'long' }]
  assert.equal(state.breakdown.length, 0)
  state.rows = [{ symbol: 'B', weight: 2.5, side: 'short' }]
  assert.equal(state.total, 2.5)
  assert.equal(state.share(2.5), '100%')
  state.rows = [{ symbol: 'B', side: 'short' }]
  assert.equal(state.breakdown.length, 0)
})
