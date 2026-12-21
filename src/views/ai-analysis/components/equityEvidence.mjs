const HIBOR = [
  ['hibor_1m', 'one_month_pct', '1M'],
  ['hibor_overnight', 'overnight_pct', 'O/N'],
  ['hibor_3m', 'three_month_pct', '3M'],
  ['hibor_12m', 'twelve_month_pct', '12M']
]

function numericValue (raw) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null
  if (typeof raw !== 'string' || !raw.trim()) return null
  const value = Number(raw.replace(/,/g, ''))
  return Number.isFinite(value) ? value : null
}

export function hiborRows (view, facts = []) {
  const rates = view?.macro?.HKMA
  const rows = []
  for (const [metric, field, label] of HIBOR) {
    const saved = facts.find(fact => fact?.metric === metric)
    const value = numericValue(rates?.[field]) ?? numericValue(saved?.value)
    if (value == null) continue
    const row = { metric, label, value, period: rates?.end_of_day || rates?.as_of || saved?.period || saved?.as_of }
    const delta = numericValue(rates?.[field.replace(/_pct$/, '_change_bps')])
    if (delta != null && rates.previous_end_of_day && rates.previous_end_of_day < row.period && numericValue(rates[field]) != null) {
      row.changeBps = delta
      row.previousDate = rates.previous_end_of_day
    }
    rows.push(row)
  }
  return rows
}

export function blsRows (view, facts = []) {
  const seen = new Set()
  const rows = []
  const series = Array.isArray(view?.macro_series) ? view.macro_series : []
  for (const row of [...series, ...facts.filter(item => item?.source === 'bls')]) {
    if (!['CES0000000001', 'CUUR0000SA0'].includes(row?.series) || !row.period || seen.has(row.series)) continue
    const value = numericValue(row.value)
    if (value == null || value <= 0) continue
    seen.add(row.series)
    rows.push({ ...row, value })
  }
  return rows
}

export function previewTiming (record, now = Date.now()) {
  const refreshIn = 600000
  // Research collection time can be fresh even when the last trading session is days old.
  const collected = Date.parse(record.available_at || record.as_of)
  const expiresAt = Number.isFinite(collected) ? Math.min(now, collected) + refreshIn : 0
  return { refreshIn, expiresAt }
}

export function pollDelay (status, elapsed) {
  if (!['pending', 'stale', 'partial'].includes(status) || elapsed >= 600000) return 0
  let interval = 3000
  if (status === 'partial') interval = 60000
  else if (elapsed >= 120000) interval = 15000
  else if (elapsed >= 30000) interval = 6000
  return Math.min(interval, 600000 - elapsed)
}
