import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { accountSummaries, strategyPositions } from '../../src/views/asset-overview/analytics.mjs'

const source = file => readFileSync(new URL('../../src/views/asset-overview/' + file, import.meta.url), 'utf8')
const dashboard = new Function('clock', 'accountSummaries', 'strategyPositions', 'query', 'return {' + source('dashboard.js').split('  computed: {')[1]
  .replace(/^/, 'computed: {'))
const options = dashboard(() => 200, accountSummaries, strategyPositions)

test('an invalid account or mark refresh cannot replace the last usable portfolio', async () => {
  let data
  const previous = { version: 1, snapshot: { accounts: [{ id: 'a', rows: [] }], at: 10 } }
  const model = dashboard(() => 200, accountSummaries, strategyPositions, async () => ({ code: 1, data }))
  const view = { ...model.methods, state: previous, snap: previous.snapshot, loading: false }
  const valid = { config: { accounts: [], positions: [] }, credentials: [], version: 2, snapshot: { accounts: [] } }
  for (data of [null, {}, { ...valid, credentials: {} }, { ...valid, snapshot: { accounts: [{ rows: [null] }] } }]) {
    await view.run()
    assert.equal(view.issueKey, 'unavailable')
    assert.equal(view.state, previous)
    assert.equal(view.loading, false)
  }
  data = { accounts: [{ id: 'a' }], totals: {} }
  await assert.rejects(view.request({ op: 'marks' }), /unavailable/)
  data = { accounts: [{ id: 'a', rows: [] }], totals: { cash: 0 } }
  assert.equal(await view.request({ op: 'marks' }), data)
  data = { rows: [{ symbol: 'AAPL' }] }
  assert.equal(await view.request({ op: 'extract' }), data)
  data = valid
  view.selectScope = () => {}
  await view.run()
  assert.equal(view.state, valid)
  assert.equal(view.issueKey, '')
})

test('missing paper totals stay unknown without borrowing live account balances', () => {
  const [live, paper] = accountSummaries({ accounts: [{ rows: [] }, { paper: true, rows: [] }], pnl: 0, cash: 900 })
  assert.equal(live.pnl, 0)
  assert.equal(live.cash, 900)
  assert.equal(paper.pnl, null)
  assert.equal(paper.cash, null)
  assert.equal(paper.exposure, null)
})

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
  for (const key of ['addingPosition', 'importing', 'canImport']) {
    Object.defineProperty(vm, key, { get: options.computed[key] })
  }
  assert.doesNotMatch(source('index.vue'), /v-model="form.price"/)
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
  assert.equal(calls[1].data.price, undefined)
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

test('daily figures and sections stay tied to the saved observation, including zero and missing returns', () => {
  const component = new Function('return ' + source('PortfolioBrief.vue').split('export default ')[1].split('</script>')[0])()
  const { computed, methods } = component
  const summary = { accounts: 3, included: 2, currency: 'CNY', pnl: -20, references: { SPY: 0, BTC: null },
    drivers: [{ symbol: 'ABC', amount: 12.3 }, { symbol: 'BAD', amount: null }] }
  const vm = { ...methods, locale: 'en-US', tr: key => key, summary, lines: ['A takeaway', '[Impact] A moved', 'Plain paragraph'] }
  assert.deepEqual(computed.sections.call(vm)[1], { heading: 'Impact', body: 'A moved' })
  assert.equal(computed.sections.call(vm)[2].body, 'Plain paragraph')
  assert.deepEqual(computed.metrics.call(vm).map(row => row.value), ['-20.00', '0.00%'])
  assert.equal(computed.metrics.call(vm)[0].label, 'gain · CNY')
  const observed = { ...summary, returnPct: 0.0123, references: { SPY: -0.375, BTC: 1.625 } }
  assert.deepEqual(computed.metrics.call({ ...vm, summary: observed }).map(row => row.value), ['-20.00', '+0.0123%', '-0.375%', '+1.625%'])
  assert.equal(computed.drivers.call(vm)[0].value, '+12.30')
  assert.equal(computed.drivers.call(vm).length, 1)
  assert.equal(computed.summary.call({ report: { summary }, lines: [] }), null)
  assert.equal(computed.summary.call({ report: {}, lines: ['legacy'] }), null)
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
  assert.match(daily, /v-model="form.reportTime"/)
  assert.match(daily, /v-model="form.reportTimeZone"/)
  assert.match(daily, /time: nextReport/)
  const book = { reportTime: '07:30', reportTimeZone: 'Asia/Shanghai' }
  assert.equal(options.computed.reportTime.call({ book }), '07:30 · Asia/Shanghai')
  const ctx = { now, form: { ...book, daily: true }, state: {} }
  assert.equal(options.computed.nextReport.call(ctx), '2026-12-14 · 07:30')
  ctx.now = Date.parse('2026-12-13T22:00:00Z') / 1000
  assert.equal(options.computed.nextReport.call(ctx), '2026-12-14 · 07:30')
  ctx.state.reportDays = ['2026-12-14']
  assert.equal(options.computed.nextReport.call(ctx), '2026-12-15 · 07:30')
  ctx.form.daily = false
  assert.equal(options.computed.nextReport.call(ctx), '')
  assert.doesNotMatch(daily, /prefs\.(threshold|alerts|syncAlerts)/)
  const form = { daily: false, paperNotifications: { daily: false, alerts: true, threshold: 30 } }
  assert.equal(options.computed.needsConsent.call({ form, preferences: [{}, {}] }), false)
})

test('account removal uses the saved account even when filtered to a different scope', async () => {
  const calls = []
  const vm = {
    ...options.methods, modal: 'removeAccount', paper: true, positions: [], importing: false,
    form: { kind: 'manual', id: 'live' }, run: (op, data) => calls.push({ op, data }),
    book: { positions: [{ account: 'live', market: 'Cash' }, { account: 'paper', market: 'USStock' }] }
  }
  Object.defineProperty(vm, 'removalRows', { get: options.computed.removalRows })
  assert.equal(vm.removalRows.length, 1)
  assert.equal(vm.removalRows[0].market, 'Cash')
  await vm.submit()
  assert.equal(calls.length, 0)
  vm.form.confirmPositions = true
  await vm.submit()
  assert.equal(calls[0].data.positionCount, 1)
  vm.book.positions.shift()
  vm.form.confirmPositions = false
  await vm.submit()
  assert.equal(calls[1].data.positionCount, 0)
  assert.equal(calls[1].op, 'removeAccount')
})

test('quote polling replaces only the selected scope and cannot restore deleted holdings', async () => {
  const before = globalThis.document
  globalThis.document = { hidden: false }
  try {
    const paper = { id: 'paper', paper: true }
    const snapshot = { at: 100, accounts: [{ id: 'live' }, paper], paper: { total: 10 } }
    const vm = {
      ...options.methods, paper: false, state: { version: 7, snapshot },
      positions: [{ editable: true, market: 'CNStock' }],
      request: async payload => {
        assert.deepEqual(payload, { op: 'marks', version: 7, paper: false })
        return { at: 100, version: 7, accounts: [{ id: 'live', total: 30 }], totals: { pnl: 5 } }
      }
    }
    for (const key of ['snap', 'accounts']) Object.defineProperty(vm, key, { get: options.computed[key] })
    await vm.refreshMarks()
    assert.equal(vm.snap.pnl, 5)
    assert.equal(vm.accounts[0].total, 30)
    assert.equal(vm.accounts[1], paper)
    assert.equal(vm.snap.paper.total, 10)
    const pending = vm.refreshMarks()
    vm.state = { version: 8, snapshot: { at: 100, accounts: [paper] } }
    await pending
    assert.deepEqual(vm.accounts, [paper])
    assert.equal(vm.marking, false)
  } finally {
    if (before) globalThis.document = before
    else delete globalThis.document
  }
})

test('rapid saves coalesce one trailing price request for the newest version', async () => {
  const original = globalThis.document
  globalThis.document = { hidden: false }
  try {
    const calls = []
    const vm = {
      ...options.methods, state: { version: 1 }, snap: { at: 1 }, accounts: [],
      positions: [{ editable: true, market: 'CNStock' }],
      request: async ({ version }) => {
        calls.push(version)
        if (version === 1) throw new Error('conflict')
        return { version, at: 1, accounts: [], totals: { pnl: 4 } }
      }
    }
    const first = vm.refreshMarks()
    vm.state = { version: 2 }
    vm.refreshMarks()
    vm.state = { version: 3 }
    vm.refreshMarks()
    await first
    assert.deepEqual(calls, [1, 3])
    assert.equal(vm.state.snapshot.pnl, 4)
  } finally {
    if (original) globalThis.document = original
    else delete globalThis.document
  }
})

test('full refresh excludes concurrent marks and rechecks edits made in flight', async () => {
  const original = globalThis.document
  globalThis.document = { hidden: false }
  try {
    const requests = []
    const vm = {
      ...options.methods, state: { version: 1 }, positions: [{ editable: true, market: 'CNStock' }],
      request: async ({ op }) => { requests.push(op); return { version: 1 } },
      run: () => requests.push('reload')
    }
    const refresh = vm.refreshSnapshot(1)
    const marks = vm.refreshMarks()
    vm.state = { version: 2, pending: true, busy: true }
    await Promise.all([marks, refresh])
    vm.state.pending = false
    await vm.refreshMarks()
    assert.deepEqual(requests, ['refresh', 'reload'])
    assert.equal(vm.state.version, 2)
  } finally {
    if (original) globalThis.document = original
    else delete globalThis.document
  }
})

test('quotes from a newer full valuation trigger reconciliation without mixing timestamps', async () => {
  const original = globalThis.document
  globalThis.document = { hidden: false }
  try {
    const vm = {
      ...options.methods, paper: false, state: { version: 5 }, snap: { at: 100 }, lastCheck: 100,
      positions: [{ editable: true, market: 'USStock' }], request: async () => ({ version: 5, at: 110 })
    }
    await vm.refreshMarks()
    assert.equal(vm.lastCheck, 0)
    assert.equal(vm.snap.at, 100)
    assert.equal(vm.marking, false)
    assert.equal(options.computed.missingMarks.call({ state: null }), 0)
    assert.equal(options.computed.missingMarks.call(vm), 1)
    assert.equal(options.computed.todayChange.call({ ...vm, now: 1500, totals: {}, snap: { at: 100, changes: { live: { today: { pnl: 1 } } } } }), null)
  } finally {
    if (original) globalThis.document = original
    else delete globalThis.document
  }
})

test('removing the last holding keeps the account unless removal was explicitly selected', async () => {
  const calls = []
  const vm = {
    ...options.methods, modal: 'delete', importing: false, form: { id: 'lot' },
    book: {
      accounts: [{ id: 'a', kind: 'manual', paper: false }],
      positions: [{ id: 'lot', account: 'a' }, { id: 'cash', account: 'a', market: 'Cash' }]
    },
    run: (op, data) => calls.push({ op, data })
  }
  for (const key of ['manualCounts', 'lastEntryAccount']) Object.defineProperty(vm, key, { get: options.computed[key] })
  assert.equal(vm.lastEntryAccount, null)
  vm.book.positions.pop()
  assert.equal(vm.lastEntryAccount.id, 'a')
  await vm.submit()
  assert.equal(calls[0].op, 'delete')
  vm.form.removeEmptyAccount = true
  await vm.submit()
  assert.deepEqual(calls[1], { op: 'removeAccount', data: { id: 'a', positionCount: 1, confirmPositions: true } })
})
