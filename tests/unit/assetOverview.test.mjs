import { readFileSync } from 'node:fs'
import { marketQuotes, quoteDate } from '../../src/views/asset-overview/marketQuotes.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'
import { monthlyReturns } from '../../src/views/asset-overview/calendar.mjs'
import { shockSummary, correlationPairs, scenarioImpact, accountSummaries, paperSeries, strategyPositions, strategyDisplay, holdingSections, performance, groups, keyOf, correlation, projected, validateBatch } from '../../src/views/asset-overview/analytics.mjs'

test('portfolio history skips absent totals, preserves zero and supports snapshots without cash flows', () => {
  const start = { at: 1, total: 100 }
  const result = performance([start, { at: 2, total: null }, { at: 3, total: 110 }])
  assert.equal(result.series.length, 2)
  assert.equal(result.drawdown, 0)
  assert.equal(result.gain, 10)
  assert.ok(Math.abs(result.twr - 0.1) < 1e-8)
  assert.equal(performance([start, { at: 4, total: 0 }]).drawdown, -1)
  assert.deepEqual(performance([{ at: 0, total: 0 }, start]).series, [])
  assert.equal(performance([{ at: 0, total: 0 }, start, { at: 2, total: 105 }]).gain, 5)
})

test('deposits are excluded from gains and linked time-weighted returns', () => {
  const rows = [
    { at: 0, total: 100, flows: 0 },
    { at: 3600, total: 210, flows: 100 },
    { at: 7200, total: 139, flows: 50 }
  ]
  const result = performance(rows)
  assert.equal(result.gain, -11)
  assert.ok(Math.abs(result.twr + 0.01) < 1e-8)
  assert.ok(Math.abs(result.drawdown + 0.1) < 1e-8)
  assert.equal(result.irr, null)
  assert.ok(Math.abs(performance([rows[0], { at: 31536000, total: 110, flows: 0 }]).irr - 0.1) < 1e-8)
})

test('combining positions does not silently value missing quotes or costs at zero', () => {
  const position = { market: 'USStock', symbol: 'AAPL', value: 125, quantity: 1, pnl: 25 }
  const [a] = groups([position, { ...position, value: null, pnl: null }], keyOf)
  assert.equal(a.value, null)
  assert.equal(a.pnl, null)
  const [b] = groups([position, { ...position, side: 'short', value: -125 }], keyOf)
  assert.equal(b.quantity, 0)
  assert.equal(b.gross, 250)
  assert.equal(projected([position], { USStock: 75, Cash: 25 }, 125)[0].delta, -31.25)
})

test('correlations require sufficient overlapping observations and variance', () => {
  const points = Array.from({ length: 22 }, (_, i) => ({ at: 3600 * i, prices: { a: 15 + i, b: 2 * (15 + i), c: 10 } }))
  assert.equal(correlation(points.slice(1, 20), 'a', 'b'), null)
  assert.equal(correlation(points, 'a', 'c'), null)
  assert.ok(correlation(points, 'a', 'b') > 0.999)
})

test('CSV preview rejects malformed amounts and incompatible implicit quotes before submission', async () => {
  const { readSheet } = await import('../../src/views/asset-overview/importer.js')
  const text = [
    'symbol,market,quantity,currency,cost',
    'TESTA,USStock,3.5,usd,211.50',
    'TESTB,USStock,2,CNY,200',
    'TESTC,USStock,4,USD,1e500',
    'TESTD,USStock,0x10,USD,100',
    'TESTE,Crypto,1e-8,USDT,'
  ].join('\n')
  const rows = await readSheet({ name: 'test.csv', size: text.length, text: async () => text }, key => key)
  const preview = validateBatch(rows, [], 'paper')
  assert.deepEqual(preview.map(r => r.issueKey), [undefined, 'invalid', 'invalid', 'invalid', undefined])
  assert.equal(rows[0].side, 'long')
  assert.equal(rows[0].currency, 'USD')
  assert.equal(preview[0].quantity, 3.5)
  assert.equal(preview[4].quantity, 1e-8)
  assert.equal(preview[4].cost, null)
  assert.equal(validateBatch([{ ...rows[1], price: 50 }], [], 'paper')[0].issueKey, 'invalid')
  assert.equal(validateBatch([{ ...rows[0], price: 50 }], [], 'paper')[0].price, undefined)
})

test('batch numbers follow the ledger limits for quantities and costs', () => {
  const base = { symbol: 'DEMO', currency: 'USDT', market: 'Crypto', quantity: '1' }
  const preview = changes => validateBatch([{ ...base, ...changes }], [], 'paper')[0]
  for (const key of ['cost', 'quantity']) {
    for (const bad of [true, '0b10', 'Infinity', '1e-20', 1.23e-18, 1e16, '0', '-1']) {
      assert.equal(preview({ [key]: bad }).issueKey, 'invalid', key + ' ' + bad)
    }
    for (const good of [1e-18, ' +.25 ', '2.01e-10', 1e15]) {
      assert.equal(preview({ [key]: good }).issueKey, undefined, key + ' ' + good)
    }
  }
  assert.equal(preview({ symbol: 'DEMO/BTC/USDT' }).issueKey, 'invalid')
  assert.equal(preview({ cost: '  ' }).cost, null)
})

test('import preview normalizes symbols, isolates accounts and flags conflicts, and keeps unsupported assets unpriced', () => {
  const a = { market: 'Crypto', symbol: 'btc', currency: 'usdt', quantity: '1.5' }
  const rows = validateBatch([a, a, { ...a, market: 'Fund' }], [], 'first')
  assert.equal(rows[0].symbol, 'BTC/USDT')
  assert.equal(rows[1].issueKey, 'duplicate')
  assert.equal(rows[2].issueKey, undefined)
  assert.equal(rows[2].price, undefined)
  assert.equal(validateBatch([a], [rows[0]], 'second')[0].issueKey, undefined)
  assert.equal(validateBatch([a], [rows[0]], 'first')[0].issueKey, 'duplicate')
})

test('grouped positions separate contracts, spot, cash and direction without losing unknown values', () => {
  const spot = { market: 'Crypto', symbol: 'ETH/USDT', quantity: 2, value: 300, currency: 'USDT' }
  const rows = [
    spot, { ...spot, value: null }, { ...spot, side: 'short', value: -300 },
    { ...spot, contract: true, value: null }, { market: 'Cash', symbol: 'USD', value: 200 },
    { market: 'HKStock', symbol: '00700', value: 100 }
  ]
  const result = holdingSections(rows, true)
  assert.deepEqual(result.map(r => r.type), ['HKStock', 'Crypto', 'contracts', 'Cash'])
  assert.equal(result[1].rows.length, 2)
  assert.equal(result[1].rows.find(r => r.count === 2).value, null)
  assert.equal(result[2].value, null)
  assert.equal(result[1].incomplete, true)
  assert.equal(holdingSections(rows, false).flatMap(s => s.rows).length, rows.length)
  assert.equal(spot.quantity, 2)
})

test('equity filters and subtotals stay separate by listing market when merging holdings', () => {
  const stock = { symbol: 'ABC', quantity: 1, value: 20 }
  const rows = [
    { ...stock, market: 'HKStock' },
    { ...stock, market: 'USStock', value: 50 },
    { ...stock, market: 'CNStock', value: 10 },
    { ...stock, market: 'HKStock', value: 15 }
  ]
  for (const merge of [false, true]) {
    const sections = holdingSections(rows, merge)
    assert.deepEqual(sections.map(s => [s.type, s.value, s.rows.length]), [
      ['USStock', 50, 1], ['HKStock', 35, merge ? 1 : 2], ['CNStock', 10, 1]
    ])
  }
})

test('calendar uses UTC closes, nets flows and leaves gaps and stale dates blank', () => {
  const start = Date.UTC(2024, 1, 1) / 1000
  const now = start + 86400 + 300
  const rows = [
    { at: start - 120, total: 100 },
    { at: start + 5000, total: 108 },
    { at: start + 86300, total: 160, flows: 50 },
    { at: now, total: 155, flows: 50 }
  ]
  const month = monthlyReturns(rows, now)
  assert.equal(month.days.length, 29)
  assert.equal(month.blanks, 3)
  assert.equal(month.gain, 5)
  assert.equal(month.positive, 1)
  assert.equal(month.negative, 1)
  assert.equal(month.days[2].gain, null)
  assert.equal(monthlyReturns(rows, now, 0, true).gain, 10)
  assert.equal(monthlyReturns(rows.slice(0, 2), now).gain, null)
  assert.equal(monthlyReturns(rows, now, -1).gain, null)
})

test('first live day uses the first observation even within a single hourly bucket', () => {
  const now = Date.UTC(2026, 11, 13, 17, 16) / 1000
  const rows = [{ at: now, total: 1275.30, flows: 0 }]
  const change = {
    period: 'intraday_only', pnl: 1.2,
    start_utc: new Date((now - 300) * 1000).toISOString(),
    end_utc: new Date(now * 1000).toISOString()
  }
  const month = monthlyReturns(rows, now, 0, false, change)
  assert.equal(month.today.gain, 1.2)
  assert.equal(month.today.sinceSample, true)
  assert.equal(month.days[12], month.today)
  assert.equal(month.gain, 1.2)
  assert.equal(month.coverage, 1)
  assert.equal(monthlyReturns(rows, now).today.gain, null)
  assert.equal(monthlyReturns(rows, now, 0, true, change).today.gain, null)
  assert.equal(monthlyReturns(rows, now + 901, 0, false, change).today.gain, null)
  assert.equal(monthlyReturns(rows, now, 0, false, { ...change, end_utc: change.start_utc }).today.gain, null)
})

test('first live day nets flows, then uses the UTC close and never restarts after a gap', () => {
  const midnight = Date.UTC(2026, 11, 14) / 1000
  const rows = [{ at: midnight - 9000, total: 100 }, { at: midnight - 60, total: 150, flows: 50 }]
  assert.equal(monthlyReturns(rows, midnight - 30).today.gain, 0)
  assert.equal(monthlyReturns(rows, midnight).today.gain, null)
  rows.push({ at: midnight + 60, total: 138, flows: 40 })
  const today = monthlyReturns(rows, midnight + 60).today
  assert.equal(today.gain, -2)
  assert.ok(!today.sinceSample)
  const now = midnight + 2 * 86400 + 7200
  rows.push({ at: now - 3600, total: 120 }, { at: now, total: 130 })
  assert.equal(monthlyReturns(rows, now).today.gain, null)
  const paper = rows.slice(-2).map(row => ({ ...row, scope: ['one'] }))
  assert.equal(monthlyReturns(paper, now).today.gain, null)
})

test('paper calendar retains the first measured interval and counts each flow once', () => {
  const midnight = Date.UTC(2026, 11, 14) / 1000
  const first = { at: midnight - 47000, total: 1000, scope: ['a', 'b'] }
  const close = { ...first, at: midnight - 12, total: 991.25, flows: 100 }
  const next = { ...close, at: midnight + 300, total: 878.54, flows: 90 }
  const month = monthlyReturns([close, next], next.at, 0, false, null, [first, close, next])
  assert.equal(month.days[12].sampleAt, first.at)
  assert.equal(month.days[12].gain, -108.75)
  assert.equal(month.today.gain.toFixed(2), '-102.71')
  assert.ok(!month.today.sinceSample)
  assert.equal(month.gain.toFixed(2), '-211.46')
  assert.equal(month.coverage, 2)
  assert.equal(month.negative, 2)
})

test('first-day samples stay in their own UTC month and require matching accounts and a fresh close', () => {
  const midnight = Date.UTC(2027, 0, 1) / 1000
  const first = { at: midnight - 20000, total: 100, scope: ['a'] }
  const close = { ...first, at: midnight - 10, total: 120 }
  const next = { ...close, at: midnight + 60, total: 125, scope: ['b'] }
  const previous = (samples, end = close) => monthlyReturns([end, next], next.at, -1, false, null, samples)
  assert.equal(previous([first, close, next]).gain, 20)
  assert.equal(previous([close]).gain, null)
  assert.equal(previous([{ ...first, at: first.at - 86400 }]).gain, null)
  assert.equal(previous([first, { ...first, at: first.at + 100, scope: ['b'] }, close]).gain, null)
  assert.equal(previous([first], { ...close, at: midnight - 7201 }).gain, null)
  assert.equal(monthlyReturns([close, next], next.at, 0, false, null, [first, close, next]).gain, null)
  const live = [first, close].map(({ at, total }) => ({ at, total }))
  assert.equal(monthlyReturns(live, next.at, -1).days[30].gain, 20)
})

test('sampled accounts must be comparable and zero is distinct from missing data', () => {
  const now = Date.UTC(2026, 11, 1, 0, 5) / 1000
  const points = [{ at: now - 600, total: 10, scope: ['one'] }, { at: now, total: 10, scope: ['two'] }]
  assert.equal(monthlyReturns(points, now).coverage, 0)
  points[1].scope = ['one']
  assert.equal(monthlyReturns(points, now).gain, 0)
})

test('futures and FX stay distinct from crypto contract notional', () => {
  const groups = holdingSections([
    { market: 'Forex', contract: true, symbol: 'EUR/USD' },
    { market: 'Futures', contract: true, symbol: 'ES' },
    { market: 'Crypto', contract: true, notional: 100, symbol: 'ETH/USDT' }
  ], false)
  assert.deepEqual(groups.map(g => g.type), ['contracts', 'Futures', 'Forex'])
  assert.equal(groups[0].value, null)
  assert.equal(groups[0].notional, 100)
})

test('strategy positions require an included account and identify shared exposure within a product', () => {
  const row = { id: 1, credential: 5, market: 'Crypto', symbol: 'SOL/USDT', product: 'spot', quantity: 1 }
  const rows = [row, { ...row, id: 2 }, { ...row, id: 3, product: 'swap' },
    { ...row, credential: 6 }, { ...row, credential: 9 }, { ...row, quantity: 0 }]
  const enabled = { id: 'a', kind: 'api', credential: 5, enabled: true }
  const configured = [enabled, { ...enabled, id: 'b', credential: 6 }, { ...enabled, id: 'c', credential: 9, enabled: false }]
  const scoped = strategyPositions(rows, [configured[0], configured[2]], configured)
  assert.deepEqual(scoped.map(s => s.shared), [2, 2, 1])
  assert.deepEqual(scoped.map(s => s.assetType), ['spot', 'spot', 'contracts'])
  assert.equal(strategyPositions([{ ...row, market: 'USStock' }], [enabled], configured)[0].assetType, 'USStock')
  assert.deepEqual(strategyPositions(rows, [], configured), [])
})

test('mixed portfolios keep identical symbols and account totals separate', () => {
  const r = { market: 'USStock', symbol: 'ABC', value: 100, quantity: 1 }
  const p = { ...r, paper: true, value: 200 }
  const [section] = holdingSections([r, p, p], true)
  assert.equal(section.value, null)
  assert.equal(section.mixed, true)
  assert.equal(section.rows.length, 2)
  const summaries = accountSummaries({ accounts: [{ rows: [r] }, { paper: true, rows: [p] }],
    cash: 11, pnl: 1, paper: { cash: 22, unknown: 1, pnl: 0 } })
  assert.deepEqual(summaries.map(s => [s.cash, s.pnl]), [[11, 1], [22, null]])
})

test('simulation breaks performance history when coverage changes', () => {
  const a = { scope: ['a'], total: 50, flows: 0, at: 1 }
  const b = { ...a, scope: ['a', 'b'], total: 200, at: 2 }
  const history = [a, b, { ...a, at: 3 }, { ...a, at: 4, total: 75, flows: 25 }]
  const sample = paperSeries(history, [a])
  assert.equal(sample.length, 2)
  assert.equal(performance(sample).gain, 0)
  assert.deepEqual(paperSeries(history, [b]), [])
})

test('price shock respects currency-normalized signed exposure and excludes the other scope', () => {
  const rows = [
    { market: 'USStock', value: -50 },
    { market: 'Cash', value: 500 },
    { market: 'Crypto', contract: true, notional: 200 },
    { market: 'Crypto', contract: true, notional: 20, side: 'short' },
    { market: 'Crypto', contract: true, notional: null },
    { market: 'Crypto', value: 10, paper: true }
  ]
  assert.equal(scenarioImpact(rows, false, '', -10), -13)
  assert.equal(scenarioImpact(rows, true, '', -10), -1)
  assert.equal(scenarioImpact(rows, false, 'Crypto', 10), 18)
  assert.equal(scenarioImpact(rows, false, 'USStock', -10), 5)
  assert.equal(scenarioImpact(rows, false, 'Forex', 10), null)
  for (const input of ['', NaN, -101, 501]) assert.equal(scenarioImpact(rows, false, '', input), null)
})
test('market impact accounts for missing prices and short contracts without mixing scopes', () => {
  const rows = [
    { market: 'USStock', value: 100 },
    { market: 'Crypto', contract: true, side: 'short', notional: 40 },
    { market: 'Forex', value: null },
    { market: 'Cash', value: 1000 },
    { market: 'USStock', paper: true, value: 400 }
  ]
  const summary = shockSummary(rows, false, '', -10)
  assert.equal(summary.total, -6)
  assert.equal(summary.count, 2)
  assert.equal(summary.skipped, 1)
  assert.deepEqual(summary.rows.map(r => r.value), [-10, 4])
  assert.equal(shockSummary(rows, false, 'USStock', 0).total, 0)
  assert.equal(shockSummary(rows, false, 'Forex', 10).total, null)
})

test('pair comparisons omit self, reversed, constant and missing hourly data', () => {
  const series = Array.from({ length: 21 }, (_, i) => ({ at: (i + 1) * 3600, prices: { a: i + 1, b: i + 1, c: 3 } }))
  const list = ['a', 'b', 'c'].map(name => ({ name }))
  assert.equal(correlationPairs(series, list).rows.length, 1)
  series[20].at += 3600
  assert.deepEqual(correlationPairs(series, list), { samples: 19, rows: [] })
})

test('market overview formats daily and 24h percentage moves and distinguishes missing from zero', () => {
  const items = [
    { symbol: 'SPX', name_cn: 'SP', name_en: 'S&P 500', price: 5012.45, change_percent: 1.5 },
    { symbol: 'FTSE', price: 8123, change: 0.28 },
    { symbol: 'DAX', price: 10999, change_percent: 0 },
    { symbol: 'CAC', price: 8250 },
    { symbol: 'OLD', price: -1 }, { symbol: 'NA', price: null }, null
  ]
  const quotes = marketQuotes(items, 'indices', 'en-US')
  assert.equal(quotes.length, 4)
  assert.deepEqual(quotes[0], { key: 'SPX', unit: '', label: 'S&P 500', price: '5,012.45', change: '+1.50%', tone: 'up' })
  assert.equal(quotes[1].change, '+0.28%')
  assert.equal(quotes[1].tone, 'up')
  assert.equal(quotes[3].change, '—')
  assert.equal(quotes[3].tone, '')
  assert.equal(quotes[2].change, '0.00%')
  assert.equal(quotes[2].tone, '')
  assert.equal(marketQuotes(items, 'indices', 'zh-CN')[0].label, 'SP')
  assert.deepEqual(marketQuotes(undefined, 'indices', 'en-US'), [])
  const coins = marketQuotes(Array(8).fill({ symbol: 'X', price: 0.00032, change_24h: -2 }), 'crypto', 'en-US')
  assert.equal(marketQuotes([{ symbol: 'EUR/USD', price: 1.12345 }], 'forex', 'en-US')[0].price, '1.12345')
  assert.equal(marketQuotes([{ symbol: 'GC', price: 4000, unit: 'USD/oz' }], 'commodities', 'en-US')[0].unit, 'USD/oz')
  assert.equal(coins.length, 6)
  assert.equal(coins[0].price, '$0.00032')
  assert.equal(coins[0].change, '-2.00%')
  assert.equal(coins[0].tone, 'down')
})

test('portfolio keeps optional strategies, returns and a single header diagnosis action', () => {
  const source = readFileSync(new URL('../../src/views/asset-overview/dashboard.js', import.meta.url), 'utf8')
  const { computed } = new Function('return ' + source.split('export default ')[1].replace(/components: \{[^}]+\}/, 'components: {}'))()
  for (const strategyRows of [[], [{}]]) {
    const tabs = computed.tabs.call({ state: {}, strategyRows })
    assert.equal(tabs.includes('strategy'), strategyRows.length > 0)
    assert.deepEqual(tabs.filter(tab => tab !== 'strategy'), ['holdings', 'performance', 'journal'])
  }
  const view = readFileSync(new URL('../../src/views/asset-overview/index.vue', import.meta.url), 'utf8')
  assert.doesNotMatch(view, /analysisViews|analysisChoices|tab==='settings'|form.start/)
  assert.match(view, /open\('scope'\)/)
  assert.doesNotMatch(view, /tab==='risk'|risk-grid|<risk-scenario/)
  assert.match(view, /open\('settings'\)[^>]*>.*dailyEntry/)
  assert.match(view, /form.paperNotifications/)
  assert.match(view, /manageAccount\(a\)/)
  assert.match(view, /performance-grid[\s\S]*<PortfolioChart[\s\S]*<ReturnCalendar/)
  assert.equal((view.match(/@click="reviewPortfolio"/g) || []).length, 1)
  assert.match(view, /@click="reviewPortfolio"[\s\S]*dailyEntry/)
})

test('market timestamps support UNIX seconds, milliseconds and ISO dates', () => {
  for (const ts of [1790000000, '1790000000', 1790000000000, new Date(1790000000000).toISOString()]) {
    assert.equal(quoteDate(ts).getTime(), 1790000000000)
  }
  assert.equal(quoteDate('invalid'), null)
  assert.equal(quoteDate(null), null)
})

test('only hide valued, stopped spot residuals under one cent and preserve all underlying entries', () => {
  const holding = { market: 'Crypto', symbol: 'BTC/USDT', value: 500, quantity: 0.01 }
  const account = { id: 'a', kind: 'api', enabled: true, credential: 5, rows: [holding] }
  const row = { id: 1, credential: 5, market: 'Crypto', symbol: 'BTC/USDT', product: 'spot', status: 'stopped', quantity: '9.78e-9' }
  const rows = strategyPositions([row, { ...row, id: 2, quantity: '9.48e-9' }, { ...row, id: 3, quantity: 2e-7 },
    { ...row, id: 4, status: 'running' }, { ...row, id: 5, product: 'swap' }, { ...row, id: 6, symbol: 'ETH/USDT' }], [account], [account])
  const clean = strategyDisplay(rows, false, true)
  assert.equal(clean.residuals, 2)
  assert.deepEqual(clean.items.map(r => r.id), [3, 4, 5, 6])
  assert.equal(clean.items[0].shared, 2)
  assert.equal(rows[0].shared, 4)
  assert.equal(strategyDisplay(rows, true, true).items.length, 6)
  assert.equal(strategyDisplay(rows, false, false).items.length, 6)
  assert.deepEqual(strategyDisplay(rows.slice(0, 2), false, true), { items: [], residuals: 2 })
  for (const change of [{ partial: true }, { stale: true }, { rows: [] }, { rows: [{ ...holding, value: null }] }]) {
    const affected = strategyPositions([row], [{ ...account, ...change }], [account])
    assert.equal(strategyDisplay(affected, false, true).items.length, 1)
  }
})
