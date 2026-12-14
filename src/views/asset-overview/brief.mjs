import { keyOf } from './analytics.mjs'

export function sampleBrief () {
  const rows = [
    { symbol: 'NVDA', value: 46280, usd: 640 },
    { symbol: 'TSLA', value: 27700, usd: 340 },
    { symbol: 'MSFT', value: 24880.32, usd: 280.3 },
    { symbol: 'Cash', value: 29700, usd: 0 }
  ]
  const total = rows.reduce((sum, r) => sum + r.value, 0)
  const pnl = rows.reduce((sum, r) => sum + r.usd, 0)
  return {
    total, pnl, ratio: pnl / (total - pnl), period: 'yesterday', rows,
    moves: rows.slice(0, 3), top: rows[0].symbol, weight: rows[0].value / total, threshold: 30
  }
}

export function portfolioBrief (snap, paper, now, threshold) {
  const totals = paper ? snap.paper : snap
  const accounts = (snap.accounts || []).filter(a => !!a.paper === paper)
  if (!accounts.length || !totals || !Number.isFinite(totals.total) || totals.missing?.length ||
      !snap.at || now - snap.at > 900 || now < snap.at - 60 ||
      accounts.some(a => a.partial || a.stale || a.total == null)) return null

  const rows = accounts.flatMap(a => a.rows).filter(r => r.market !== 'Cash')
  const weights = new Map()
  for (const row of rows) {
    if (row.contract || !Number.isFinite(row.value)) continue
    const key = keyOf(row)
    weights.set(key, (weights.get(key) || 0) + row.value)
  }
  const [key, value] = [...weights].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0] || []
  const top = key?.slice(key.indexOf(':') + 1)
  const weight = totals.total > 0 && value ? Math.abs(value) / totals.total : null
  const changes = snap.changes?.[paper ? 'paper' : 'live']
  const comparable = Math.floor(now / 86400) === Math.floor(snap.at / 86400)
  const daily = comparable && (changes?.previous_day || changes?.today || changes?.since_first_sample)
  const period = daily ? { completed_utc_day: 'yesterday', provisional_utc_day: 'today', intraday_only: 'sinceSample' }[daily.period] : 'profit'
  const floating = rows.length && rows.every(r => Number.isFinite(r.pnl)) ? totals.pnl : null
  const gains = new Map()
  if (floating != null) {
    for (const r of rows) gains.set(keyOf(r), (gains.get(keyOf(r)) || 0) + r.pnl)
  }
  const contributors = [...gains].map(([key, usd]) => ({ symbol: key.slice(key.indexOf(':') + 1), usd }))
    .filter(r => Math.abs(r.usd) >= 0.005).sort((a, b) => Math.abs(b.usd) - Math.abs(a.usd))
  return {
    total: totals.total, top, weight, threshold, period,
    pnl: daily ? daily.pnl : floating, ratio: daily?.return_ratio,
    moves: daily ? daily.main_price_effects : contributors, fx: daily?.fx_effect,
    residual: daily?.unexplained, flows: daily?.net_deposits,
    missingCost: totals.unknown, start: daily?.start_utc, end: daily?.end_utc
  }
}
