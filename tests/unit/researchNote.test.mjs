import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { chartSessionDates, latestFinancials, publicationDecision, reportQuote, researchNote, ResearchText, sourceUrl } from '../../src/utils/researchNote.js'
import translations from '../../src/locales/professional-report-overrides.js'

test('numeric tickers stay left-to-right in RTL headlines without rewriting the underlying text', () => {
  const value = '09636.HK: مقارنة مع 00700.HK عند 24.70'
  const nodes = ResearchText.render((tag, data, symbol) => ({ tag, dir: data.attrs.dir, symbol }), { props: { value } })
  assert.deepEqual(nodes.filter(node => typeof node === 'object'), [
    { tag: 'bdi', dir: 'ltr', symbol: '09636.HK' },
    { tag: 'bdi', dir: 'ltr', symbol: '00700.HK' },
    { tag: 'bdi', dir: 'ltr', symbol: '24.70' }
  ])
  assert.equal(nodes.map(node => node.symbol || node).join(''), value)
})

test('RTL price ranges preserve their original order, sign, unit and text', () => {
  const amounts = ['25.6–25.8 HKD', '23.2–22.1 HKD', '28–30 HKD', '24.70 HKD', '-10.5%', '١٬٣٢٥٫٧٠ USD', 'USD 1,240.31', '15 - 25 bps']
  const value = amounts.join('، ')
  const render = (tag, data, amount) => ({ amount, dir: data.attrs.dir })
  const nodes = ResearchText.render(render, { props: { value } })
  assert.deepEqual(nodes.filter(node => node.dir === 'ltr').map(node => node.amount), amounts)
  assert.equal(nodes.map(node => node.amount || node).join(''), value)
  const english = 'Resistance at 25.6–25.8 HKD'
  assert.deepEqual(ResearchText.render(render, { props: { value: english } }), [english])
})

test('publication links fail closed on script or credential-bearing URLs and retain document anchors', () => {
  const filing = 'https://www.sec.gov/Archives/edgar/data/123/report.htm?doc=a#item7'
  assert.equal(sourceUrl(filing), filing)
  for (const url of [null, '/reports', 'javascript:alert(1)', 'data:text/html,t', 'https://someone:pw@example.com', 'https://[']) {
    assert.equal(sourceUrl(url), '')
  }
})

test('sections resolve distinct, nonsequential source IDs to the displayed bibliography', () => {
  const report = { research_note: {
    headline: ' Title ', standfirst: 'Lead',
    sections: [
      { title: 'First', paragraphs: [' A ', null, 'B'], evidence_refs: ['S12', 'S4', 'S4', 'S3'] },
      { title: 'Empty', paragraphs: ['  '] },
      { title: 'Invalid', paragraphs: 'Ignore' }
    ],
    sources: [
      { id: 'S4', title: 'Filing', url: 'https://example.org/a#report' },
      { id: 'S4', title: 'Duplicate' },
      { id: 'S12', title: 'Print only', url: 'javascript:void(0)' }
    ]
  } }
  const before = JSON.stringify(report)
  const note = researchNote(report)
  assert.equal(note.headline, 'Title')
  assert.equal(note.sections.length, 1)
  assert.deepEqual(note.sections[0].paragraphs, ['A', 'B'])
  assert.deepEqual(note.sections[0].citations, [note.sources[1], note.sources[0]])
  assert.equal(note.sources[1].number, 2)
  assert.equal(note.sources[1].url, '')
  assert.equal(JSON.stringify(report), before)
})

test('default action and confidence are never attributed to a research author', () => {
  const report = { decision_profile: { decision: 'HOLD', confidence: 52 } }
  assert.deepEqual(publicationDecision(report), { action: 'HOLD', confidence: 52, incomplete: false })
  report.research_note = { headline: 'New issue' }
  assert.deepEqual(publicationDecision(report), { action: null, confidence: null, incomplete: false })
  report.methodology = { note_incomplete: true, action_supplied: false }
  assert.deepEqual(publicationDecision(report), { action: null, confidence: null, incomplete: true })
  report.evidence_snapshot = { observations: [{ metric: 'quote.price', value: 23 }] }
  assert.equal(publicationDecision(report).action, null)
  report.methodology.action_supplied = true
  assert.deepEqual(publicationDecision(report), { action: 'HOLD', confidence: null, incomplete: true })
  report.methodology.action_confidence_supplied = true
  assert.equal(publicationDecision(report).confidence, 52)
  report.decision_profile.confidence = 0
  assert.equal(publicationDecision(report).confidence, 0)
})

test('legacy reports and symbol-only research do not create placeholder quotes or sections', () => {
  const empty = { instrument: { symbol: 'NEW' }, evidence_snapshot: { observations: [{ metric: 'quote.price', value: null }] } }
  assert.equal(reportQuote(empty), null)
  assert.equal(latestFinancials({}), null)
  assert.equal(researchNote(empty).sections.length, 0)
  assert.equal(researchNote({ research_note: { sections: [null, {}], sources: [null] } }).sections.length, 0)
  const stock = { currency: 'HKD', last_session: '2026-12-18', price: { basis: 'daily_close', price: 24.7, previousClose: 24.7, changePercent: 0 } }
  assert.deepEqual(reportQuote({ evidence_snapshot: { collection: { equity: stock } } }), {
    currency: 'HKD', close: true, chart: false, timestamp: '2026-12-18', value: 24.7, change: 0
  })
  assert.equal(reportQuote({ evidence_snapshot: { observations: [{ metric: 'quote.price', value: 0 }] } }), null)
  const indicator = { metric: 'indicator.current_price', value: 20, as_of: '2026-12-20T11:00:00Z' }
  const bars = [{ timestamp: '2026-12-19T16:00:00Z', close: 20 }]
  const chart = { evidence_snapshot: { observations: [indicator] }, price_chart: { bars } }
  assert.equal(reportQuote(chart).timestamp, bars[0].timestamp)
  bars[0].close = 19
  assert.equal(reportQuote(chart).timestamp, indicator.as_of)
  const quote = { metric: 'quote.price', value: 21 }
  assert.equal(reportQuote({ evidence_snapshot: { observations: [indicator] } }).chart, true)
  assert.equal(reportQuote({ evidence_snapshot: { observations: [indicator, quote] } }).value, 21)
})

test('chart axes follow the instrument calendar across UTC midnights and preserve date-only sessions', () => {
  const midnight = [{ timestamp: '2026-12-17T16:00:00Z' }, { timestamp: '2026-12-18T16:00:00+00:00' }]
  assert.deepEqual(chartSessionDates(midnight, 'Asia/Shanghai'), ['2026-12-18', '2026-12-19'])
  assert.deepEqual(chartSessionDates(midnight, 'Asia/Hong_Kong'), ['2026-12-18', '2026-12-19'])
  assert.deepEqual(chartSessionDates(midnight, 'UTC'), ['2026-12-17', '2026-12-18'])
  assert.deepEqual(chartSessionDates(midnight, 'Unknown/Zone'), chartSessionDates(midnight))
  const us = [{ timestamp: '2026-12-18T02:00:00Z' }, { timestamp: '2026-12-18' }, { timestamp: null }]
  assert.deepEqual(chartSessionDates(us, 'America/New_York'), ['2026-12-17', '2026-12-18', ''])
})

test('margin figures retain filing currency, negatives and genuine zero without inventing absent earnings', () => {
  const rows = [
    { period_type: 'annual', period_end: '2025-12-31', total_revenue: 1, currency: 'CNY' },
    { period_type: 'interim', period_end: '2026-06-30', currency: 'CNY', net_income: -20, net_income_yoy_pct: 0 },
    { period_type: 'quarterly', period_end: '2026-09-30', currency: 'CNY', net_income: '' }
  ]
  const result = latestFinancials({ currency: 'HKD', financial_periods: rows })
  assert.equal(result.period, rows[1])
  assert.equal(result.period.currency, 'CNY')
  assert.deepEqual(result.figures, [{ label: 'netIncome', value: -20, change: 0 }])
})

test('trailing figures keep their own label and defer to same-date filings', () => {
  const ttm = { period_type: 'ttm', period_end: '2026-06-30', currency: 'CNY', net_income: 88416000 }
  const annual = { ...ttm, period_type: 'annual', period_end: '2025-12-31' }
  const interim = { ...ttm, period_type: 'interim', net_income: 31940000 }
  const latest = (...financial_periods) => latestFinancials({ financial_periods })
  assert.equal(latest(ttm).periodKey, 'fastAnalysis.metricPart.ttm')
  assert.equal(latest(annual, ttm).period, ttm)
  assert.equal(latest(ttm, interim).period, interim)
  assert.equal(latest(interim, ttm).periodKey, 'equityResearch.interim')
  assert.equal(latest({ ...ttm, period_type: 'quarterly' }, ttm).periodKey, 'equityResearch.quarter')
})

test('publication uses localizable controls and escaped content on private and public report surfaces', () => {
  for (const copy of Object.values(translations)) {
    for (const key of ['imprint', 'sources', 'print', 'limitedData', 'chartPrice', 'incomplete']) assert.ok(copy['fastAnalysis.publication.' + key])
  }
  const view = readFileSync(new URL('../../src/views/ai-analysis/components/ProfessionalAnalysisReport.vue', import.meta.url), 'utf8')
  assert.match(view, /if \(this.note.sections.length\) return this.note.sections/)
  assert.match(view, /v-if="priceChartBars.length"/)
  assert.match(view, /v-if="quote"/)
  assert.match(view, /v-if="decision.incomplete"/)
  assert.match(view, /v-if="decision.action"/)
  const chat = readFileSync(new URL('../../src/views/ai-analysis/components/CopilotWorkbench.vue', import.meta.url), 'utf8')
  assert.match(chat, /reportPresentation\(msg\).incomplete/)
  assert.match(chat, /!publicationDecision\(report\).action/)
  assert.doesNotMatch(view, /v-html|innerHTML/)
})

test('a changed public link immediately removes the old report and ignores late responses', async () => {
  const page = readFileSync(new URL('../../src/views/public-report/index.vue', import.meta.url), 'utf8')
  const script = page.split('<script>')[1].split('</script>')[0]
  const code = script.slice(script.indexOf('export default') + 'export default'.length)
  const responses = {}
  const request = token => new Promise(resolve => { responses[token] = resolve })
  const locales = []
  const component = new Function('getSharedChatReport', 'mapState', 'ProfessionalAnalysisReport', 'loadLanguageAsync', 'return ' + code.trim())(request, () => ({}), {}, lang => locales.push(lang))
  const vm = { ...component.data(), ...component.methods, $route: { params: {} }, $t: key => key }
  const change = token => {
    vm.$route.params.token = token
    return vm[component.watch['$route.params.token'].handler]()
  }

  vm.share = { report: 'previous' }
  const first = change('slow')
  assert.equal(vm.share, null)
  assert.equal(vm.loading, true)
  const second = change('revoked')
  responses.revoked({ code: 0, msg: 'unavailable' })
  await second
  responses.slow({ code: 1, data: { report: 'late' } })
  await first
  assert.equal(vm.error, 'unavailable')
  assert.equal(vm.share, null)
  assert.equal(vm.loading, false)
  const third = change('valid')
  responses.valid({ code: 1, data: { report: { report: { language: 'ar-SA' } } } })
  await third
  assert.equal(vm.error, '')
  assert.equal(vm.share.report.report.language, 'ar-SA')
  assert.deepEqual(locales, ['ar-SA'])
})
