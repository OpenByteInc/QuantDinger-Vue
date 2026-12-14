const day = 86400
const hourlyLimit = 9000 // A full API window may omit the actual first observation.

function sameScope (a, b) {
  return JSON.stringify(a.scope) === JSON.stringify(b.scope)
}

function netChange (start, end) {
  return end.total - start.total - ((end.flows ?? 0) - (start.flows ?? 0))
}

export function monthlyReturns (history, now, offset = 0, stale = false, firstSample = null, paperHistory = []) {
  const current = new Date(now * 1000)
  const start = Date.UTC(current.getUTCFullYear(), current.getUTCMonth() + offset, 1) / 1000
  const month = new Date(start * 1000)
  const end = Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1) / 1000
  const closes = new Map()
  const today = Math.floor(now / day)
  for (const point of history) {
    if (point.at < start - day || point.at >= end || point.at > now) continue
    const date = Math.floor(point.at / day)
    if (!closes.has(date) || closes.get(date).at < point.at) closes.set(date, point)
  }
  const days = []
  const comparable = p => p && Number.isFinite(p.total) && Number.isFinite(p.flows ?? 0)
  for (let at = start; at < end; at += day) {
    const key = at / day
    const previous = closes.get(key - 1)
    const latest = closes.get(key)
    const cell = { date: days.length + 1, today: today === key, future: key > today, gain: null }
    const fresh = comparable(latest) && (cell.today ? !stale && now - latest.at <= 900 : at + day - latest.at <= 7200)
    if (fresh && comparable(previous) && at - previous.at <= 7200 &&
        sameScope(latest, previous)) {
      cell.gain = netChange(previous, latest)
    } else if (fresh && history[0].at >= at) {
      // Only the first recorded day may start intraday. Never restart after a gap.
      const samples = latest.scope ? paperHistory : history
      const first = samples[0]
      const intraday = cell.today && !latest.scope && firstSample
      if (intraday) {
        // The live snapshot can retain an earlier observation in the same hourly bucket.
        const from = Date.parse(intraday.start_utc) / 1000
        const to = Date.parse(intraday.end_utc) / 1000
        if (intraday.period === 'intraday_only' && Number.isFinite(intraday.pnl) &&
            from >= at && from < to && to === latest.at) {
          cell.gain = intraday.pnl
          cell.sampleAt = from
        }
      } else if (samples.length < hourlyLimit && comparable(first) && first.at >= at && first.at < latest.at &&
          (!latest.scope || (latest.scope.length && samples.every(p => p.at > latest.at || sameScope(p, latest))))) {
        cell.gain = netChange(first, latest)
        cell.sampleAt = first.at
      }
      cell.sinceSample = cell.gain != null
    }
    days.push(cell)
  }
  const valid = days.filter(d => d.gain != null)
  const scope = Array.from(closes.values()).pop()
  return {
    start, days, today: days.find(d => d.today), blanks: (month.getUTCDay() + 6) % 7,
    gain: valid.length ? valid.reduce((sum, d) => sum + d.gain, 0) : null,
    positive: valid.filter(d => d.gain > 0).length,
    negative: valid.filter(d => d.gain < 0).length,
    coverage: valid.length, covered: scope?.scope?.length || 0, count: scope?.count || 0
  }
}
