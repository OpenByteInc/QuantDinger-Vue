import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { accountSummaries, strategyPositions } from '../../src/views/asset-overview/analytics.mjs'

const source = file => readFileSync(new URL('../../src/views/asset-overview/' + file, import.meta.url), 'utf8')
const options = new Function('clock', 'accountSummaries', 'strategyPositions', 'return {' + source('dashboard.js').split('  computed: {')[1]
  .replace(/^/, 'computed: {'))(() => 200, accountSummaries, strategyPositions)

test('transfer history retains the recorded destination name after renames', () => {
  const vm = { ...options.methods, analysisAccounts: [{ id: 'a', name: 'Source' }, { id: 'b', name: 'New' }], providers: new Map() }
  assert.equal(vm.activityName({ account: 'a', action: 'transfer', to: 'Original' }), 'Source → Original')
  assert.equal(vm.activityName({ account: 'a', action: 'deposit' }), 'Source')
  vm.writable = [{ id: 'paper' }]
  vm.issueKey = 'duplicate'
  vm.switchEntry(true)
  assert.equal(vm.issueKey, '')
  assert.equal(vm.form.account, 'paper')
})

test('adding positions keeps form drafts separate and submits only the active tab', async () => {
  const calls = []
  const vm = {
    ...options.methods, modal: 'save', picture: false, paper: true,
    form: { account: 'demo', market: 'USStock', symbol: 'ABC', quantity: 3, consent: false },
    preview: [{ account: 'demo', symbol: 'XYZ', quantity: 7 }], rows: [], image: null,
    $nextTick () {}, run: (op, data) => calls.push({ op, data })
  }
  for (const key of ['addingPosition', 'importing', 'canImport', 'requiresPrice']) {
    Object.defineProperty(vm, key, { get: options.computed[key] })
  }
  assert.equal(vm.requiresPrice, false)
  vm.selectEntryTab(true)
  assert.equal(vm.importing, true)
  vm.resetImport()
  assert.equal(vm.picture, true)
  vm.form.consent = true
  await vm.submit()
  assert.deepEqual(calls[0], { op: 'import', data: { rows: vm.preview } })
  vm.selectEntryTab(false)
  assert.equal(vm.form.consent, false)
  await vm.submit()
  assert.equal(calls[1].op, 'save')
  assert.equal(calls[1].data.symbol, 'ABC')
  assert.equal(calls[1].data.quantity, 3)
  assert.ok(!('rows' in calls[1].data))
  vm.form.market = 'Fund'
  assert.equal(vm.requiresPrice, true)
  vm.form.id = 'existing'
  vm.selectEntryTab(true)
  assert.equal(vm.importing, false)
  vm.modal = 'import'
  assert.equal(vm.importing, true)
})

test('daily visibility follows the saved preference for each scope even with a cached report', () => {
  const book = { daily: false, paperNotifications: { daily: true } }
  const state = { config: book, report: { text: 'live' }, paperReport: { text: 'paper' } }
  const vm = { state, hidden: false, paper: false }
  for (const key of ['book', 'preferences', 'reports', 'currentReport']) {
    Object.defineProperty(vm, key, { get: options.computed[key] })
  }
  assert.equal(vm.currentReport, null)
  vm.paper = true
  assert.equal(vm.currentReport.text, 'paper')
  vm.hidden = true
  assert.equal(vm.currentReport, null)
  vm.hidden = false
  book.paperNotifications.daily = false
  assert.equal(vm.currentReport, null)
  book.daily = true
  vm.paper = false
  assert.equal(vm.currentReport.text, 'live')
  delete state.report
  assert.deepEqual(vm.currentReport, {})
})

test('the daily card omits both current and legacy metadata without removing body lines', () => {
  const component = new Function('return ' + source('PortfolioBrief.vue').split('export default ')[1].split('</script>')[0])()
  const lines = report => component.computed.lines.call({ report })
  const header = 'Live · 2026-12-13T18:10:00+00:00'
  for (const prefix of [header, header + ' · Accounts covered 1/2']) {
    const report = { at: 100, text: prefix + '\nFocus\n\nAction' }
    assert.deepEqual(lines(report), ['Focus', 'Action'])
    assert.deepEqual(lines({ ...report, failed: true }), [])
  }
  assert.deepEqual(lines({ at: 100, text: 'ABC · watch\nDetail' }), ['ABC · watch', 'Detail'])
  assert.deepEqual(lines({}), [])
})

test('one portfolio switch appears above the brief without the sync status row', () => {
  const page = source('index.vue')
  assert.equal(page.match(/class="switch scope-switch"/g)?.length, 1)
  assert.ok(page.indexOf('class="switch scope-switch"') < page.indexOf('<PortfolioBrief'))
  assert.doesNotMatch(page, /tr\('(updated|autoRead)'\)|syncHint/)
})

test('live and paper summaries both show the non-cash position count first', () => {
  const accounts = [false, true].map(paper => ({
    paper, rows: [{ market: 'Cash' }, { market: 'USStock' }, ...(paper ? [{ market: 'Crypto' }] : [])]
  }))
  assert.deepEqual(accountSummaries({ accounts, paper: {} }).map(s => s.count), [1, 2])
  const firstMetric = source('index.vue').split('class="summary card">')[1].split('</div>')[0]
  assert.match(firstMetric, /tr\('positionCount'\)/)
  assert.match(firstMetric, /fmt\(summary\.count,\s*0\)/)
  assert.doesNotMatch(firstMetric, /\bpaper\b|\btoday\b/)
})

test('the portfolio scope switch keeps summaries, balances, holdings and activity in the same portfolio', () => {
  const accounts = [false, true, true].map((paper, i) => ({
    id: String(i), paper, kind: 'api', credential: i, enabled: true, observed: true,
    rows: [{ symbol: 'ABC', account: String(i), value: 10, market: 'USStock' }]
  }))
  const vm = {
    ...options.methods, accountLabel: a => a.id, paper: false, filter: '0', category: 'USStock', portfolio: 'one', search: 'XYZ',
    state: { config: { accounts }, snapshot: { accounts, cash: 11, paper: { cash: 22 } },
      strategies: accounts.map(a => ({ credential: a.credential, symbol: 'ABC', quantity: 1 })),
      events: accounts.map(a => ({ op: 'save', paper: a.paper, after: { account: a.id } })) }
  }
  for (const [key, get] of Object.entries(options.computed)) Object.defineProperty(vm, key, { get })
  for (const paper of [true, false]) {
    vm.switchScope(paper)
    vm.selectScope()
    const ids = paper ? ['1', '2'] : ['0']
    assert.deepEqual(vm.counts, [1, 2])
    assert.equal(vm.summary.cash, paper ? 22 : 11)
    assert.equal(vm.category, '')
    assert.deepEqual(vm.analysisAccounts.map(a => a.id), ids)
    assert.deepEqual(vm.holdings.map(r => r.account), ids)
    assert.deepEqual(vm.priced.map(r => r.account), ids)
    assert.deepEqual(vm.fillAccounts.map(a => a.id), ids)
    assert.deepEqual(vm.journal.map(e => e.after.account), ids)
    assert.deepEqual(vm.strategyRows.map(s => s.account.id), ids)
  }
  vm.state.snapshot.accounts = accounts.slice(1)
  vm.selectScope()
  assert.equal(vm.paper, true)
  assert.equal(vm.mixed, false)
})

test('cash entry becomes visible before a slow refresh, late responses cannot replace newer changes', async () => {
  let complete
  const snapshot = { accounts: [{ id: 'paper' }], at: 123 }
  const pending = { pending: true, version: 8, snapshot }
  const calls = []
  const vm = {
    state: { version: 7 }, dirtyTargets: false, loading: false, refreshingVersion: null,
    get pendingFlow () { return options.computed.pendingFlow.call(this) },
    get snap () { return options.computed.snap.call(this) },
    refreshSnapshot: options.methods.refreshSnapshot,
    request (body) {
      calls.push(body.op)
      if (body.op === 'flow') return Promise.resolve(pending)
      return new Promise(resolve => { complete = resolve })
    },
    close () { this.modal = '' },
    jump (tab) { this.tab = tab },
    selectScope () {},
    resetTargets () {}
  }
  await options.methods.run.call(vm, 'flow', { paper: true })
  assert.deepEqual(calls, ['flow', 'refresh'])
  assert.equal(vm.loading, false)
  assert.equal(vm.tab, 'journal')
  assert.equal(vm.cashLog && vm.flowSaved, true)
  assert.equal(vm.snap, snapshot)
  vm.state = { version: 9, pending: true }
  complete({ pending: false, version: 8 })
  await Promise.resolve()
  assert.equal(vm.state.version, 9)
  assert.deepEqual(vm.snap, {})
})

test('background refresh failures only affect the current portfolio version', async () => {
  for (const current of [true, false]) {
    let fail
    const vm = {
      state: { version: 1 },
      selectScope () {},
      refreshSnapshot: options.methods.refreshSnapshot,
      request (body) {
        if (!body) return Promise.resolve({ version: 1, needsSync: true })
        return new Promise((resolve, reject) => { fail = reject })
      }
    }
    await options.methods.run.call(vm)
    if (!current) vm.state = { version: 2 }
    fail(new Error('offline'))
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(vm.refreshingVersion, null)
    assert.equal(vm.issueKey, current ? 'unavailable' : '')
  }
})

test('late results from the previous selected account are ignored', async () => {
  let complete
  const query = (_, id) => id === 'a' ? new Promise(resolve => { complete = resolve }) : { code: 1, data: { items: [id], status: 'ok' } }
  const component = new Function('queryFills', 'PagedRows', 'MetricHint', 'return ' + source('RecentFills.vue').split('export default ')[1].split('</script>')[0])(query, {}, {})
  const vm = { sequence: 0, selected: 'a' }
  const first = component.methods.read.call(vm)
  vm.selected = 'b'
  await component.methods.read.call(vm)
  complete({ code: 1, data: { items: ['a'] } })
  await first
  assert.deepEqual(vm.items, ['b'])
  assert.equal(vm.loading, false)
})

test('saving settings keeps the snapshot and position edits refresh without blocking', async () => {
  const snapshot = { accounts: [{ id: 'a' }], at: 1 }
  let finish
  const calls = []
  const vm = {
    state: { version: 1, snapshot }, hasSource: true, book: { accounts: [] },
    get snap () { return options.computed.snap.call(this) },
    refreshSnapshot: options.methods.refreshSnapshot,
    request ({ op }) {
      calls.push(op)
      if (op === 'refresh') return new Promise(resolve => { finish = resolve })
      return Promise.resolve({ version: this.state.version + 1, snapshot, pending: op === 'save' })
    },
    close () {}, selectScope () {}
  }
  await options.methods.run.call(vm, 'settings')
  assert.deepEqual(calls, ['settings'])
  await options.methods.run.call(vm, 'save')
  assert.deepEqual(calls, ['settings', 'save', 'refresh'])
  assert.equal(vm.loading, false)
  assert.equal(vm.snap, snapshot)
  finish({ version: 3, snapshot: { at: 2 } })
  await Promise.resolve()
  assert.equal(vm.snap.at, 2)
})

test('channel choices use the configured profile and allow opting out', () => {
  const state = { delivery: { available: ['browser', 'email'], selected: [] } }
  const items = options.computed.channelOptions.call({ state })
  assert.deepEqual(items.filter(c => c.enabled).map(c => c.id), ['browser', 'email'])
  const vm = { state, preferences: [{}, {}], manual: [], effective: [], $nextTick () {} }
  options.methods.open.call(vm, 'settings')
  assert.deepEqual(vm.form.reportChannels, [])
  vm.form.reportChannels.push('email')
  assert.deepEqual(state.delivery.selected, [])
  const view = source('index.vue')
  assert.match(view, /v-model="form.reportChannels"/)
  assert.doesNotMatch(view, /prefs\.(alerts|syncAlerts)|alert-title/)
})

test('daily consent applies only to newly enabled scopes and nested preferences are isolated', () => {
  const book = { daily: true, alerts: true, threshold: 40 }
  const preferences = options.computed.preferences.call({ book })
  const form = { ...preferences[0], paperNotifications: { ...preferences[1] } }
  const vm = { form, preferences }
  assert.equal(preferences[1].daily, false)
  assert.equal(preferences[1].alerts, false)
  assert.equal(preferences[1].threshold, 30)
  assert.equal(options.computed.needsConsent.call(vm), false)
  form.paperNotifications.daily = true
  assert.equal(options.computed.needsConsent.call(vm), true)
  assert.equal(preferences[1].daily, false)
})

test('the daily window uses UTC midnight converted to local time and is separate from alert thresholds', () => {
  const now = Date.parse('2026-12-13T15:03:00Z') / 1000
  const expected = new Date('2026-12-13T00:00:00Z')
  const local = [expected.getHours(), expected.getMinutes()].map(value => String(value).padStart(2, '0')).join(':')
  assert.equal(options.computed.reportTime.call({ now, locale: 'zh-CN' }), local)
  const view = source('index.vue')
  const daily = view.split('id="daily-title"')[1].split('id="channels-title"')[0]
  assert.match(daily, /prefs\.daily/)
  assert.match(daily, /time: reportTime/)
  assert.doesNotMatch(daily, /prefs\.(threshold|alerts|syncAlerts)/)
  const form = { daily: false, paperNotifications: { daily: false, alerts: true, threshold: 30 } }
  assert.equal(options.computed.needsConsent.call({ form, preferences: [{}, {}] }), false)
})
