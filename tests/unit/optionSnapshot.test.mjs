import test from 'node:test'
import assert from 'node:assert/strict'
import { optionSnapshot } from '../../src/utils/optionSnapshot.mjs'
import locales from '../../src/locales/lang/equity-research.js'

const base = {
  expiry: '2027-01-29', spot: 46506.25, spot_currency: 'USD',
  implied_move_pct: 12.34, implied_low: 40767.38, implied_high: 52245.12,
  nearest_atm_implied_volatility_pct: 40.003, iv_30d_pct: 36.17,
  iv_percentile_1y: 0, iv_history_days: 60, downside_skew_pct_points: -1.452,
  put_call_volume_ratio: 0, put_call_open_interest_ratio: 1.324,
  put_oi_peak_strike: 40000, call_oi_peak_strike: 50000, open_interest_delay_hours: 8
}
const snapshot = (value, locale = 'en-US', source = 'deribit', asOf = '2026-12-20T15:00:00Z') => optionSnapshot({
  instrument: { quote_currency: 'USDT' },
  evidence_snapshot: { observations: [
    { metric: 'quote.price', value: 2 },
    { metric: 'options.snapshot', value: {}, source: 'legacy' },
    { metric: 'options.snapshot', value, source, as_of: asOf }
  ] }
}, locale, n => n.toFixed(2))

test('options range uses the option currency, keeps zero ratios and signed skew, and localizes all rows', () => {
  const model = snapshot(base)
  assert.deepEqual([model.source, model.timestamp, model.currency, model.expiry, model.delay, model.days],
    ['Deribit', '2026-12-20T15:00:00Z', 'USD', '2027-01-29', '8', '60'])
  assert.match(model.asOf, /UTC/)
  assert.deepEqual([model.spot, model.low, model.high, model.move], ['46506.25', '40767.38', '52245.12', '±12.34%'])
  assert.deepEqual(model.rows.map(row => row.value),
    ['40.00%', '36.17%', '0.00%', '-1.45', '0.00', '1.32', '40000.00', '50000.00'])
  for (const [locale, messages] of Object.entries(locales)) {
    const keys = ['optionTitle', 'optionSpot', 'optionExpiry', 'optionNote', ...snapshot(base, locale).rows.map(r => r.key)]
    for (const key of keys) assert.ok(messages['equityResearch.' + key], locale + ' ' + key)
    assert.match(messages['equityResearch.optionRank'], /\{days\}/)
    assert.match(messages['equityResearch.optionDelay'], /\{hours\}/)
  }
})

test('positioning-only chains show available ratios and strikes without implying a price range', () => {
  const value = { scope: 'positioning_only', expiry: base.expiry, spot: 130, spot_currency: 'USD', put_call_volume_ratio: 0 }
  const volumeOnly = snapshot(value, 'en-US', 'yahoo')
  assert.equal(volumeOnly.positioningOnly, true)
  assert.equal(volumeOnly.source, 'Yahoo Finance')
  assert.deepEqual(volumeOnly.rows, [{ key: 'optionVolume', value: '0.00' }])
  assert.deepEqual([volumeOnly.low, volumeOnly.high, volumeOnly.move, volumeOnly.days], ['', '', '', ''])
  const oi = snapshot({ ...value, put_call_volume_ratio: null, put_call_open_interest_ratio: 1.245, call_oi_peak_strike: 135 })
  assert.deepEqual(oi.rows, [{ key: 'optionOI', value: '1.25' }, { key: 'optionCall', value: '135.00' }])
  assert.equal(snapshot({ ...value, put_call_volume_ratio: null }), null)
  assert.equal(snapshot({ ...value, put_call_volume_ratio: -1, put_call_open_interest_ratio: '' }), null)
  assert.equal(snapshot({ ...value, scope: undefined }), null)
  assert.equal(snapshot(base).positioningOnly, false)
  for (const [locale, messages] of Object.entries(locales)) {
    assert.ok(messages['equityResearch.optionActivity'], locale)
    assert.ok(messages['equityResearch.optionActivityNote'], locale)
  }
})

test('market close timestamps stay in the exchange time zone and tiny moves remain visible', () => {
  const hk = snapshot({ ...base, implied_move_pct: 0.0012 }, 'en-US', 'hkex', '2026-12-18T08:00:00Z')
  const us = snapshot(base, 'en-US', 'yahoo', '2026-12-18T21:00:00Z')
  assert.equal(hk.move, '±0.0012%')
  assert.match(hk.asOf, /12\/18\/2026.*4:00:00.*PM/)
  assert.match(us.asOf, /12\/18\/2026.*4:00:00.*PM/)
})

test('Market Data displays New York close across daylight saving changes', () => {
  const summer = snapshot(base, 'en-US', 'marketdata', '2026-07-17T20:00:00Z')
  const winter = snapshot(base, 'en-US', 'marketdata', '2026-12-18T21:00:00Z')
  assert.equal(summer.source, 'Market Data')
  assert.match(summer.asOf, /7\/17\/2026.*4:00:00.*PM/)
  assert.match(winter.asOf, /12\/18\/2026.*4:00:00.*PM/)
})

test('no fabricated data for legacy reports, missing history or incomplete options coverage', () => {
  assert.equal(optionSnapshot(null), null)
  assert.equal(snapshot({ expiry: base.expiry, nearest_atm_implied_volatility_pct: 20 }), null)
  assert.equal(snapshot({ ...base, implied_move_pct: null }), null)
  const model = snapshot({ ...base, spot: 99, implied_low: 111, implied_high: 120, iv_history_days: 0,
    iv_30d_pct: null, downside_skew_pct_points: NaN, put_call_volume_ratio: '', put_call_open_interest_ratio: -1,
    put_oi_peak_strike: null, call_oi_peak_strike: Infinity })
  assert.deepEqual([model.low, model.high, model.delay], ['', '', ''])
  assert.deepEqual(model.rows, [{ key: 'optionAtm', value: '40.00%' }])
})
