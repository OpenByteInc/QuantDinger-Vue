import test from 'node:test'
import { resolveProfessionalTask } from '../../src/utils/professionalTask.mjs'
import { blsRows, hiborRows, pollDelay, previewTiming } from '../../src/views/ai-analysis/components/equityEvidence.mjs'
import { financialPeriodKey } from '../../src/utils/researchNote.js'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import locales from '../../src/locales/lang/equity-research.js'
import { createRequire } from 'node:module'

const compiler = createRequire(import.meta.url)('vue/compiler-sfc')
const source = readFileSync(new URL('../../src/views/ai-analysis/components/EquityEvidence.vue', import.meta.url), 'utf8')
const descriptor = compiler.parse({ source })
const component = input => new Function('equityContext', 'blsRows', 'hiborRows', 'pollDelay', 'previewTiming', 'financialPeriodKey', descriptor.script.content.replace(/^import .+$/gm, '').replace('export default', 'return'))(input, blsRows, hiborRows, pollDelay, previewTiming, financialPeriodKey)

test('preview lifetime follows collection time, including on market holidays', async () => {
  const now = Date.parse('2026-12-20T15:21:00+08:00')
  const record = { status: 'ready', id: 'fresh', last_session: '2026-12-18', available_at: '2026-12-20T15:19:00+08:00' }
  assert.deepEqual(previewTiming(record, now), { expiresAt: now + 480000, refreshIn: 600000 })
  assert.ok(previewTiming({ as_of: '2026-12-20T00:39:00+08:00' }, now).expiresAt < now)
  assert.equal(previewTiming({ as_of: 'invalid' }, now).expiresAt, 0)
  record.available_at = new Date(Date.now() - 120000).toISOString()
  const events = []
  const vm = { ...component(async () => ({ data: record })).methods, market: 'HKStock', symbol: '09636', generation: 1,
    $emit: (...args) => events.push(args) }
  await vm.load(1)
  vm.cancel()
  assert.deepEqual(events, [['ready', { market: vm.market, symbol: vm.symbol, id: record.id, expiresAt: Date.parse(record.available_at) + 600000 }]])
})

test('company evidence is optional and limits labels, dates, trend rows and outbound links', () => {
  const { methods, computed } = component()
  const vm = { ...methods, view: {} }
  assert.equal(computed.hiring.call(vm), null)
  assert.deepEqual(computed.companyEvents.call(vm), [])
  vm.view.hiring = {
    title: 'Tencent', source_url: 'https://careers.tencent.com/tencentcareer/api/post/Query',
    display_url: 'https://careers.tencent.com/en-us/search.html',
    count: 0, as_of: '2026-12-20T12:30:00Z', comparisons: [{ prior_as_of: '2026-12-12', change: -3 }, null]
  }
  const hiring = computed.hiring.call(vm)
  assert.equal(hiring.count, 0)
  assert.equal(hiring.href, vm.view.hiring.display_url)
  vm.view.hiring.display_url = 'https://job-boards.greenhouse.io.example.org/'
  assert.equal(computed.hiring.call(vm).href, vm.view.hiring.source_url)
  assert.equal(vm.companyLink('https://job-boards.greenhouse.io/neteasegames'), 'https://job-boards.greenhouse.io/neteasegames')
  assert.equal(hiring.comparisons.length, 1)
  assert.deepEqual(hiring.roles, [])
  vm.view.hiring.count = null
  assert.equal(computed.hiring.call(vm), null)
  for (const url of ['javascript:alert(1)', 'http://www.sec.gov/', 'https://www.sec.gov.example.org/', 'https://u@www.sec.gov/']) {
    assert.equal(vm.companyLink(url), undefined)
  }
  vm.view.supply_chain = [
    { kind: 'upstream', date: '2026-10-20', excerpt: 'Vendor terms', source_url: 'https://www.sec.gov/Archives/' },
    { kind: 'invalid', date: '2026-10-21', title: 'Do not render' }
  ]
  vm.view.capital_events = [null, { kind: 'issuance', date: '2026-12-01', title: 'Proposal', source_url: 'javascript:alert(1)' }]
  const rows = computed.companyEvents.call(vm)
  assert.deepEqual(rows.map(row => row.kind), ['issuance', 'upstream'])
  assert.equal(rows[0].href, undefined)
  assert.equal(rows[1].href, 'https://www.sec.gov/Archives/')
  assert.equal(rows[1].title, 'Vendor terms')
  for (const locale of Object.values(locales)) {
    for (const key of ['companySignals', 'upstream', 'downstream', 'industry_chain', 'executive_change', 'insider_trade', 'buyback', 'issuance', 'newsLead', 'boardPositions', 'boardAds', 'boardScope', 'roleExamples']) {
      assert.ok(locale['equityResearch.' + key], key)
    }
  }
})

test('Form 4 distinguishes an option exercise from an insider purchase in all locales', () => {
  for (const locale of Object.values(locales)) {
    const vm = { ...component().methods, $t: (key, opts) => locale[key].replace('{id}', opts?.id) }
    assert.equal(vm.filingTitle('Form 4'), vm.filingTitle('4'))
    assert.match(vm.filingTitle('4/A'), /4\/A/)
    for (const [code, key] of Object.entries({ M: 'exercise', F: 'taxOrExercise', P: 'purchase', S: 'sale', A: 'award', G: 'gift', D: 'issuerTransfer', C: 'conversion' })) {
      const line = vm.transactionLine({ code, date: '2026-12-01', shares: '239', price: '0', side: 'A' })
      assert.ok(line.includes(locale['equityResearch.' + key]))
      assert.ok(line.includes('239') && line.includes(locale['equityResearch.unitPrice'] + ' 0'))
      assert.doesNotMatch(line, /code=|side=|kind=/)
      if (code === 'M') assert.ok(!line.includes(locale['equityResearch.purchase']))
    }
  }
})

test('daily gaps show missing sessions once without counting observed bars or guessing a legacy count', () => {
  const { methods, computed } = component()
  const view = { sessions: 116, gaps: ['daily_window', 'daily', 'news'], missing_sessions: ['2026-11-02', '2026-11-13', '2026-11-17', '2026-11-23'] }
  for (const locale of Object.values(locales)) {
    const vm = { ...methods, view, $t: key => locale[key] }
    const daily = locale['equityResearch.dailyBars']
    assert.ok(daily)
    assert.deepEqual(computed.gaps.call(vm), [daily + ' (4)', locale['equityResearch.news']])
    vm.view = { gaps: ['daily'] }
    assert.deepEqual(computed.gaps.call(vm), [daily])
    vm.view = { gaps: [] }
    assert.deepEqual(computed.gaps.call(vm), [])
  }
})

test('a selected equity only uses a matching response and reports never collect', async () => {
  const events = []
  let calls = 0
  const vm = {
    ...component(async () => {
      calls++
      return { data: { status: 'ready', id: 'abc' } }
    }).methods,
    market: 'HKStock', symbol: '00700.HK', generation: 2,
    $emit: (...args) => events.push(args)
  }
  await vm.load(1)
  assert.equal(events.length, 0)
  await vm.load(2)
  vm.cancel()
  assert.deepEqual(events[0], ['ready', { market: 'HKStock', symbol: '00700.HK', id: 'abc', expiresAt: 0 }])
  vm.evidence = { id: 'abc' }
  vm.refresh()
  assert.equal(vm.timer, null)
  vm.evidence = null
  vm.market = 'CNStock'
  vm.refresh()
  assert.equal(vm.timer, null)
  assert.equal(calls, 1)
})

function workbenchMethods () {
  const workbench = readFileSync(new URL('../../src/views/ai-analysis/components/CopilotWorkbench.vue', import.meta.url), 'utf8')
  const parsed = compiler.parse({ source: workbench })
  const ast = compiler.compileScript(parsed, { id: 'equity-opt-in' }).scriptAst
  const methods = ast.find(node => node.type === 'ExportDefaultDeclaration').declaration.properties.find(node => node.key.name === 'methods').value.properties
  const code = methods.filter(node => ['snapshotFor', 'fetchProfessionalAnalysis', 'retryProfessionalAnalysis',
    'professionalAnalysisError', 'isInProgressError'].includes(node.key.name))
    .map(node => parsed.script.content.slice(node.start, node.end)).join(',')
  return new Function('resolveProfessionalTask', 'professionalTask', 'fastAnalyze', 'return ({' + code + '})')
    .bind(null, resolveProfessionalTask, assert.fail)
}

test('retry translates missing daily evidence and clears the running state', async () => {
  const vm = workbenchMethods()(async () => ({ code: 0, msg: 'equityResearch.notReady' }))
  vm.text = { analysisRunning: 'Running' }
  vm.i18nText = () => 'Failed'
  vm.$t = key => key === 'equityResearch.notReady' ? 'Waiting for daily data' : key
  vm.loadBilling = async () => {}
  const msg = { reportTarget: { market: 'HKStock', symbol: '09636' } }
  await vm.retryProfessionalAnalysis(msg)
  assert.equal(msg.reportError, 'Waiting for daily data')
  assert.equal(msg.meta, 'Failed')
  assert.equal(msg.reportLoading, false)
  assert.equal(vm.sending, false)
})

test('daily professional requests opt in only on supported markets and keep matching evidence', async () => {
  const requests = []
  const vm = workbenchMethods()(async payload => {
    requests.push(payload)
    return { code: 1, data: {} }
  })
  vm.professionalArtifact = () => ({})
  const target = { market: 'HKStock', symbol: '00700' }
  await vm.fetchProfessionalAnalysis(target)
  assert.equal(requests[0].timeframe, '1D')
  assert.equal(requests[0].prefer_background, true)
  assert.equal(requests[0].use_equity_context, true)
  assert.equal(requests[0].equity_snapshot_id, undefined)
  vm.equityVersion = { ...target, id: 'v1' }
  assert.deepEqual(vm.snapshotFor(target), { equity_snapshot_id: 'v1' })
  await vm.fetchProfessionalAnalysis(target)
  assert.equal(requests[1].use_equity_context, true)
  assert.equal(requests[1].equity_snapshot_id, 'v1')
  vm.equityVersion = { ...target, id: 'old', expiresAt: Date.now() - 1 }
  assert.deepEqual(vm.snapshotFor(target), {})
  await vm.fetchProfessionalAnalysis(target)
  assert.equal(requests[2].use_equity_context, true)
  assert.equal(requests[2].equity_snapshot_id, undefined)
  vm.equityVersion = { ...target, id: 'fresh', expiresAt: Date.now() + 600000 }
  assert.deepEqual(vm.snapshotFor(target, true), { use_equity_context: true, equity_snapshot_id: 'fresh' })
  assert.deepEqual(vm.snapshotFor({ market: 'USStock', symbol: 'AAPL' }, true), { use_equity_context: true })
  assert.deepEqual(vm.snapshotFor({ market: 'Crypto', symbol: 'BTC/USDT' }, true), {})
  vm.equityVersion = { ...target, disabled: true }
  assert.deepEqual(vm.snapshotFor(target, true), {})
  assert.deepEqual(vm.snapshotFor(target), {})
})

test('research links are HTTPS only and labels do not render provider HTML', () => {
  const { link } = component().methods
  assert.equal(link('javascript:alert(1)'), undefined)
  assert.equal(link('https://www.sec.gov/'), 'https://www.sec.gov/')
  assert.doesNotMatch(descriptor.template.content, /v-html/)
  assert.deepEqual(compiler.compileTemplate({ source: descriptor.template.content, filename: 'EquityEvidence.vue', id: 'evidence' }).errors, [])
})

test('macro presentation reads archived BLS observations once across old and new report formats', () => {
  const report = readFileSync(new URL('../../src/views/ai-analysis/components/ProfessionalAnalysisReport.vue', import.meta.url), 'utf8')
  const method = report.slice(report.indexOf('    dimensionNarrative (item)'), report.indexOf('    legacyCryptoNarrativeCode (narrative)'))
  const vm = {
    ...new Function('blsRows', 'hiborRows', 'return ({' + method + '})')(blsRows, hiborRows),
    $i18n: { locale: 'en-US' },
    $t: (key, args) => args?.facts || key,
    narrativeSeparator: () => ' · ',
    equityEvidence: {
      macro_series: [
        { series: 'CUUR0000SA0', period: '2026-11', value: 336.04 },
        { series: 'CES0000000001', period: '2026-11', value: 159209, footnotes: [{ code: 'P' }] }
      ]
    }
  }
  for (const facts of [[], [{ source: 'bls', metric: 'cpi_u', value: 336.04 }]]) {
    const text = vm.dimensionNarrative({ key: 'macro', narrative: 'timeout', narrative_code: { facts } })
    assert.match(text, /2026-11 CPI-U 336\.04/)
    assert.equal(text.split('336.04').length, 2)
    assert.match(text, /159,209 equityResearch.preliminary/)
    assert.doesNotMatch(text, /timeout|unavailable/)
  }
  vm.equityEvidence = { macro: { HKMA: { end_of_day: '2026-11-15', overnight_pct: 1, three_month_pct: 2.5, twelve_month_pct: 0 } } }
  const fromSnapshot = vm.dimensionNarrative({ key: 'macro', narrative_code: { facts: [{ metric: 'hibor_3m', value: '2.500' }] } })
  assert.match(fromSnapshot, /2026-11-15 HIBOR O\/N 1%/)
  assert.match(fromSnapshot, /HIBOR 12M 0%/)
  assert.equal(fromSnapshot.split('HIBOR 3M').length, 2)
  vm.equityEvidence = null
  const fromFacts = vm.dimensionNarrative({ key: 'macro', narrative_code: { facts: [
    { metric: 'hibor_1m', value: 2.9, period: '2025-09-30' },
    { source: 'bls', series: 'CES0000000001', period: '2025-08', value: '159,209' }
  ] } })
  assert.match(fromFacts, /2025-09-30 HIBOR 1M 2.9%/)
  assert.match(fromFacts, /159,209/)
  assert.equal(vm.dimensionNarrative({ key: 'macro', narrative_code: { facts: [] } }), 'fastAnalysis.macroSummary.unavailable')
})

test('missing data is never converted into a zero CPI or an unrelated macro series', () => {
  const rows = blsRows({ macro_series: [
    { series: 'CUUR0000SA0', period: '2025-08', value: null },
    { series: 'OTHER', period: '2025-08', value: 33 },
    { series: 'CES0000000001', period: '2025-07', value: '' },
    null
  ] })
  assert.deepEqual(rows, [])
  assert.deepEqual(hiborRows({ macro: { HKMA: { overnight_pct: null, one_month_pct: '' } } }), [])
})

test('partial evidence retries without pinning the wrong response or losing absent statement fields', async () => {
  const payloads = [{ data: { status: 'partial' } }, { data: null }, { data: { status: 'ready' } }]
  const options = component(async () => payloads.shift())
  const vm = { ...options.methods, market: 'USStock', symbol: 'BRK.B', generation: 1, $emit: () => assert.fail('unexpected pin') }
  await vm.load(1)
  assert.ok(vm.timer)
  vm.cancel()
  await vm.load(vm.generation)
  assert.equal(vm.current.status, 'unavailable')
  await vm.load(vm.generation)
  assert.equal(vm.current.status, 'unavailable')
  vm.view = { fundamental: { financial_statements: { latest_quarter: {} } } }
  assert.equal(options.computed.quarter.call(vm), null)
  vm.view.fundamental.financial_statements.latest_quarter = { currency: 'CNY', income_statement: { total_revenue: 100 } }
  assert.equal(options.computed.quarter.call(vm).currency, 'CNY')
  assert.equal(vm.localTime(null), '')
})

test('pending and stale snapshots back off and stop after ten minutes without becoming pinned', async () => {
  for (const status of ['pending', 'stale']) {
    assert.equal(pollDelay(status, 0), 3000)
    assert.equal(pollDelay(status, 119999), 6000)
    assert.equal(pollDelay(status, 120000), 15000)
    assert.equal(pollDelay(status, 599000), 1000)
    assert.equal(pollDelay(status, 600000), 0)
    const options = component(async () => ({ data: { status, id: 'old' } }))
    const vm = { ...options.methods, market: 'HKStock', symbol: '00700', generation: 1, $emit: () => assert.fail('unexpected pin') }
    await vm.load(1, Date.now() - 125000)
    assert.ok(vm.timer)
    vm.cancel()
    await vm.load(vm.generation, Date.now() - 600001)
    assert.equal(vm.timer, null)
    assert.equal(vm.current.status, status === 'pending' ? 'unavailable' : 'stale')
  }
  assert.equal(pollDelay('partial', 600000), 0)
  assert.match(source, /!evidence && view\.status !== 'pending'.+@click="refresh"/)
})

test('a delayed request cannot restore a cancelled snapshot and inactive views release pins', async () => {
  const events = []
  let resolve
  const options = component(() => new Promise(done => { resolve = done }))
  const vm = { ...options.methods, market: 'USStock', symbol: 'MSFT', generation: 1, $emit: (...args) => events.push(args) }
  const request = vm.load(1)
  vm.suspend()
  vm.symbol = 'AAPL'
  resolve({ data: { status: 'ready', id: 'wrong' } })
  await request
  assert.equal(vm.current, null)
  assert.equal(vm.timer, null)
  assert.deepEqual(events, [])
  vm.current = { status: 'ready' }
  options.deactivated.call(vm)
  vm.refresh()
  assert.equal(vm.timer, null)
  assert.deepEqual(events, [['reset']])
})

test('missing research routes hide evidence on legacy servers while other failures remain visible', async () => {
  for (const status of [404, 405, 500, 503, 'disabled']) {
    const options = component(async () => {
      if (status === 'disabled') return { data: { status } }
      throw Object.assign(new Error('request failed'), { response: { status } })
    })
    const events = []
    const vm = { ...options.methods, market: 'USStock', symbol: 'MSFT', generation: 1, timer: null, $emit: (...args) => events.push(args) }
    await vm.load(1)
    const hidden = [404, 405, 'disabled'].includes(status)
    assert.equal(vm.current.status, hidden ? 'disabled' : 'unavailable')
    assert.equal(vm.timer, null)
    assert.deepEqual(events, hidden ? [['disabled', { market: 'USStock', symbol: 'MSFT', disabled: true }]] : [])
  }
})

test('HKMA accepts as_of and Hong Kong ratios preserve signs and zeroes', () => {
  assert.equal(hiborRows({ macro: { HKMA: { as_of: '2026-11-20', overnight_pct: 0 } } })[0].period, '2026-11-20')
  assert.equal(hiborRows(null, [{ metric: 'hibor_1m', value: 2, as_of: '2025-06-30' }])[0].period, '2025-06-30')
  const { ratios } = component().computed
  const vm = { view: { market: 'HKStock', fundamental: { profit_margin: -1.2, roe: 0, roa: 3.3 } }, $t: v => v, number: v => v }
  assert.match(ratios.call(vm).join(' '), /profit_margin -1.2%.*roe 0%/)
  vm.view.market = 'USStock'
  assert.deepEqual(ratios.call(vm), [])
})

test('financial periods show genuine zeroes and keep legacy annual points only for missing years', () => {
  const options = component()
  const view = {
    financial_periods: [
      { period_end: '2025-12-31', period_type: 'annual', currency: 'CNY', total_revenue: 100, net_income: -5 },
      { period_end: '2026-06-30', period_type: 'interim', currency: 'CNY', net_income: 0 },
      { period_end: '2024-12-31', period_type: 'ttm', currency: 'CNY', total_revenue: 123 },
      { period_end: '2026-06-30', period_type: 'quarterly', currency: 'USD', net_income: null },
      { period_end: '2026-06-30', period_type: 'quarterly', total_revenue: 432 }
    ],
    revenue: [{ period_end: '2024-12-31' }, { period_end: '2025-12-31' }]
  }
  const vm = { ...options.methods, view, $i18n: { locale: 'en-US' } }
  vm.periods = options.computed.periods.call(vm)
  assert.deepEqual(vm.periods, view.financial_periods.slice(0, 3))
  assert.equal(vm.financialPeriodKey(vm.periods[2].period_type), 'fastAnalysis.metricPart.ttm')
  assert.deepEqual(options.computed.annualHistory.call(vm), [view.revenue[0]])
  assert.equal(vm.delta(0), '0')
  assert.equal(vm.delta(-5), '-5')
  assert.equal(vm.delta(0.123), '+0.12')
  assert.doesNotMatch(source, /v-html/)
  assert.match(source, /row\.transactions/)
  assert.match(source, /item\.observed_window\.volume_vs_prior_20x/)
})

test('macro explanations override templates only when explicitly selected and nonempty', () => {
  const report = readFileSync(new URL('../../src/views/ai-analysis/components/ProfessionalAnalysisReport.vue', import.meta.url), 'utf8')
  const method = report.slice(report.indexOf('    dimensionNarrative (item)'), report.indexOf('    legacyCryptoNarrativeCode (narrative)'))
  const vm = {
    ...new Function('blsRows', 'hiborRows', 'return ({' + method + '})')(blsRows, hiborRows),
    cleanNarrative: text => text.trim(), $i18n: { locale: 'en-US' },
    $t: (key, args) => args?.facts || key, narrativeSeparator: () => ' · ',
    equityEvidence: { macro_series: [{ series: 'CUUR0000SA0', period: '2025-06', value: 333 }] }
  }
  const selected = { key: 'macro', narrative: '  Rate changes  ', narrative_code: { use_report_text: true } }
  assert.equal(vm.dimensionNarrative(selected), 'Rate changes')
  assert.match(vm.dimensionNarrative({ ...selected, narrative: ' ' }), /333/)
  assert.match(vm.dimensionNarrative({ ...selected, narrative_code: { use_report_text: false } }), /333/)
})

test('monthly changes preserve their units, signs and observation periods', () => {
  const vm = { ...component().methods, $i18n: { locale: 'en-US' }, $t: key => key }
  const months = { period: '2025-02', previous_period: '2025-01', year_ago_period: '2024-02' }
  const cpi = vm.blsChanges({ ...months, series: 'CUUR0000SA0', mom_pct: 0, yoy_pct: 4.2 })
  assert.match(cpi, /2025-01\) 0%.*2024-02\) \+4.2%/)
  assert.match(vm.blsChanges({ ...months, series: 'CES0000000001', mom_change_thousands: -2 }), /-2$/)
  assert.equal(vm.blsChanges({ series: 'CUUR0000SA0', mom_pct: 5 }), '')
  const [rate] = hiborRows({ macro: { HKMA: {
    one_month_pct: 3, end_of_day: '2026-01-12', previous_end_of_day: '2026-01-09', one_month_change_bps: 0
  } } })
  assert.equal(rate.previousDate, '2026-01-09')
  assert.equal(rate.changeBps, 0)
})
