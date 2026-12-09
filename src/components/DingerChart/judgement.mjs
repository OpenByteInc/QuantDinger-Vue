import { buildCandleField } from './field.mjs'

const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length
const clamp = value => Math.max(0, Math.min(1, value))
const valid = row => row && [row.timestamp, row.open, row.high, row.low, row.close, row.volume].every(Number.isFinite) && row.volume >= 0 && row.high >= Math.max(row.open, row.close) && row.low <= Math.min(row.open, row.close)

// The last bar is deliberately excluded, even during a market closure. The
// observation never changes with the viewport or a still-forming candle.
function classify (closed) {
  if (closed.length < 23) return { reason: 'short' }
  if (!closed.every(valid) || closed.some((r, i) => i && r.timestamp <= closed[i - 1].timestamp)) return { reason: 'invalid' }
  const recent = closed.slice(-3)
  const baseline = closed.slice(-23, -3)
  const baseVolume = mean(baseline.map(r => r.volume))
  const recentVolume = mean(recent.map(r => r.volume))
  if (!(baseVolume > 0) || !(recentVolume > 0)) return { reason: 'noVolume' }
  const range = mean(baseline.map(r => r.high - r.low))
  if (!(range > 0)) return { reason: 'noRange' }
  const move = recent.at(-1).close - recent[0].open
  const movement = move / range
  const activity = recentVolume / baseVolume
  const high = Math.max(...recent.map(r => r.high)); const low = Math.min(...recent.map(r => r.low))
  const upTravel = Math.max(0, high - recent[0].open)
  const downTravel = Math.max(0, recent[0].open - low)
  const upRetrace = upTravel > 0 ? clamp((high - recent.at(-1).close) / upTravel) : 0
  const downRetrace = downTravel > 0 ? clamp((recent.at(-1).close - low) / downTravel) : 0
  const body = recent.reduce((sum, r) => sum + (r.high > r.low ? (r.close - r.open) / (r.high - r.low) : 0) * r.volume, 0) / (recentVolume * 3)
  const agreeing = recent.filter(r => movement >= 0 ? r.close > r.open : r.close < r.open).length
  let state = 'balanced'
  if (activity >= 1.5 && upTravel >= range * 0.8 && upTravel > downTravel * 1.5 && upRetrace >= 0.65) state = 'upStall'
  else if (activity >= 1.5 && downTravel >= range * 0.8 && downTravel > upTravel * 1.5 && downRetrace >= 0.65) state = 'downStall'
  else if (Math.abs(movement) >= 0.6 && Math.abs(body) >= 0.25 && Math.sign(body) === Math.sign(movement) && agreeing >= 2) {
    state = activity >= 1 ? (movement > 0 ? 'buyer' : 'seller') : (movement > 0 ? 'upThin' : 'downThin')
  } else if (activity >= 1.5 && Math.abs(movement) < 0.6) state = 'contested'
  else if (activity < 0.6) state = 'quiet'

  return {
    state, activity, movement, move, body,
    volume: recentVolume * 3,
    change: recent[0].open > 0 ? move / recent[0].open : null,
    retrace: state === 'upStall' ? upRetrace : state === 'downStall' ? downRetrace : null,
    startTimestamp: recent[0].timestamp,
    timestamp: closed.at(-1).timestamp,
    close: closed.at(-1).close
  }
}

export function analyseCandles (rows) {
  const closed = rows.slice(0, -1).slice(-60)
  const result = classify(closed)
  if (result.reason) return result
  const field = buildCandleField(closed, { left: 0, right: closed.length })
  const totals = field.prices.map((_, p) => field.frames.reduce((sum, f) => sum + f.cells[p].volume, 0))
  const total = totals.reduce((sum, value) => sum + value, 0)
  const poc = totals.indexOf(Math.max(...totals))
  const last = closed.at(-1)
  const zone = (kind, index) => ({ kind, low: field.prices[index], high: field.prices[index] + field.priceStep, volume: totals[index], share: totals[index] / total })
  const center = zone('center', poc)
  const peak = side => {
    const candidates = totals.map((value, i) => ({ value, i })).filter(({ value, i }) => {
      const price = field.prices[i]
      return Math.abs(i - poc) >= 2 && value > 0 && value >= totals[poc] * 0.25 && value >= (totals[i - 1] || 0) && value >= (totals[i + 1] || 0) && (side === 'upper' ? price > last.close : price + field.priceStep < last.close)
    }).sort((a, b) => b.value - a.value || Math.abs(field.prices[a.i] - last.close) - Math.abs(field.prices[b.i] - last.close))
    return candidates.length ? zone(side, candidates[0].i) : null
  }
  return {
    ...result,
    count: closed.length,
    timestamp: last.timestamp,
    close: last.close,
    levels: [center, peak('upper'), peak('lower')].filter(Boolean)
  }
}

// Resolve by timestamp so prepending history cannot change the inspected bar.
export function observationAt (rows, timestamp) {
  const index = rows.findIndex(row => row.timestamp === timestamp)
  if (index < 22 || index >= rows.length - 1) return null
  return analyseCandles(rows.slice(0, index + 2))
}

// Each event uses only candles already closed at that timestamp. Repeated
// states are suppressed before viewport filtering, so panning cannot move pins.
export function buildJudgementEvents (rows) {
  const events = []
  let previous = null; let lastEventIndex = -Infinity
  for (let index = 22; index < rows.length - 1; index++) {
    const result = classify(rows.slice(index - 22, index + 1))
    if (result.reason) { previous = null; continue }
    if (result.state !== previous && !['balanced', 'quiet'].includes(result.state) && index - lastEventIndex >= 5) {
      events.push({ index, timestamp: result.timestamp, price: result.close, state: result.state })
      lastEventIndex = index
    }
    previous = result.state
  }
  return events
}

export function eventSignature (rows) {
  return rows.slice(0, -1).map(r => [r.timestamp, r.open, r.high, r.low, r.close, r.volume].join(',')).join(';')
}

export function judgementSignature (rows) {
  return rows.slice(-61, -1).map(r => [r.timestamp, r.open, r.high, r.low, r.close, r.volume].join(',')).join(';')
}
