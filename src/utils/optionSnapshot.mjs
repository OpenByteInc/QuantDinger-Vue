const positive = v => Number.isFinite(v) && v > 0
const validRatio = v => Number.isFinite(v) && v >= 0
const providers = new Map([
  ['hkex', ['HKEX', 'Asia/Hong_Kong']],
  ['yahoo', ['Yahoo Finance', 'America/New_York']],
  ['marketdata', ['Market Data', 'America/New_York']],
  ['deribit', ['Deribit', 'UTC']]
])
const validOption = item => item?.metric === 'options.snapshot' &&
  /^\d{4}-\d{2}-\d{2}$/.test(item.value?.expiry) && positive(item.value?.spot) &&
  (item.value.scope === 'positioning_only'
    ? validRatio(item.value.put_call_volume_ratio) || validRatio(item.value.put_call_open_interest_ratio)
    : positive(item.value.nearest_atm_implied_volatility_pct) && positive(item.value.implied_move_pct))

export function optionSnapshot (report, locale, price) {
  const observations = report?.evidence_snapshot?.observations
  const item = Array.isArray(observations) && observations.find(validOption)
  if (!item) return null

  const v = item.value
  const [source, timeZone] = providers.get(item.source) || [item.source, 'UTC']
  const at = item.as_of && new Date(item.as_of)
  const asOf = at && Number.isFinite(at.getTime())
    ? at.toLocaleString(locale, { calendar: 'gregory', timeZone, timeZoneName: 'short' })
    : ''
  const decimal = value => value.toLocaleString(locale, value && Math.abs(value) < 0.01
    ? { maximumSignificantDigits: 2 }
    : { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const pct = value => decimal(value) + '%'
  const currency = /^[A-Z]{3}$/.test(v.spot_currency) ? v.spot_currency : ''
  const positioningOnly = v.scope === 'positioning_only'
  const history = positioningOnly ? null : v.iv_history_days
  const rows = []
  if (!positioningOnly) {
    rows.push({ key: 'optionAtm', value: pct(v.nearest_atm_implied_volatility_pct) })
    if (positive(v.iv_30d_pct)) rows.push({ key: 'option30d', value: pct(v.iv_30d_pct) })
    if (Number.isFinite(v.iv_percentile_1y) && v.iv_percentile_1y >= 0 && v.iv_percentile_1y <= 100 && positive(history)) {
      rows.push({ key: 'optionRank', value: pct(v.iv_percentile_1y) })
    }
    if (Number.isFinite(v.downside_skew_pct_points)) {
      const skew = v.downside_skew_pct_points
      rows.push({ key: 'optionSkew', value: (skew > 0 ? '+' : '') + decimal(skew) })
    }
  }
  const volume = v.put_call_volume_ratio
  const oi = v.put_call_open_interest_ratio
  if (validRatio(volume)) rows.push({ key: 'optionVolume', value: decimal(volume) })
  if (validRatio(oi)) rows.push({ key: 'optionOI', value: decimal(oi) })
  if (positive(v.put_oi_peak_strike)) rows.push({ key: 'optionPut', value: price(v.put_oi_peak_strike) })
  if (positive(v.call_oi_peak_strike)) rows.push({ key: 'optionCall', value: price(v.call_oi_peak_strike) })
  const hasOI = rows.some(row => ['optionOI', 'optionPut', 'optionCall'].includes(row.key))
  const range = !positioningOnly && positive(v.implied_low) && v.implied_low <= v.spot && positive(v.implied_high) && v.spot <= v.implied_high
  return {
    positioningOnly,
    rows,
    currency,
    expiry: v.expiry,
    spot: price(v.spot),
    move: positioningOnly ? '' : '±' + pct(v.implied_move_pct),
    low: range ? price(v.implied_low) : '',
    high: range ? price(v.implied_high) : '',
    days: positive(history) ? history.toLocaleString(locale) : '',
    delay: hasOI && positive(v.open_interest_delay_hours) ? v.open_interest_delay_hours.toLocaleString(locale) : '',
    source,
    url: item.source_url,
    asOf,
    timestamp: item.as_of
  }
}
