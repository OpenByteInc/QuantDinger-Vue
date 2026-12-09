export function nativeWindow (chart) {
  const width = chart.getSize('candle_pane', 'main')?.width
  const spacing = chart.getBarSpace()
  const anchor = chart.convertToPixel({ dataIndex: 0 }, { paneId: 'candle_pane' })?.x
  if (!(width > 0) || !(spacing > 0) || !Number.isFinite(anchor)) return null
  return { left: -anchor / spacing, right: (width - anchor) / spacing }
}

export function fieldTimeX (field, index) {
  const left = Math.max(0, Math.min(field.frames.length - 1, Math.floor(index)))
  const right = Math.min(field.frames.length - 1, left + 1)
  const a = field.frames[left].index; const b = field.frames[right].index
  return -21 + (a + (b - a) * (index - left) - field.window.left) / (field.window.right - field.window.left) * 42
}

export function frameAtFieldX (field, x) {
  const index = field.window.left + (x + 21) / 42 * (field.window.right - field.window.left)
  let best = null; let distance = Infinity
  field.frames.forEach((frame, i) => {
    const delta = Math.abs(frame.index - index)
    if (delta <= Math.max(0.5, frame.count / 2) && delta < distance) { best = i; distance = delta }
  })
  return best
}

export function niceStep (range) {
  const value = Math.max(Number.MIN_VALUE, range)
  const scale = 10 ** Math.floor(Math.log10(value))
  return [1, 2, 5, 10].find(n => n * scale >= value) * scale
}

export function buildCandleField (rows, window, maxFrames = 240) {
  if (!window || !(window.right > window.left) || !rows.length) return null
  const start = Math.max(0, Math.ceil(window.left)); const end = Math.min(rows.length, Math.ceil(window.right))
  if (end <= start) return null
  const stride = Math.max(1, Math.ceil((end - start) / maxFrames))
  const frames = []
  for (let index = start; index < end; index += stride) {
    const group = rows.slice(index, Math.min(end, index + stride))
    if (group.some(r => ![r.timestamp, r.open, r.high, r.low, r.close, r.volume].every(Number.isFinite) || r.volume < 0 || r.high < r.low || r.close < r.low || r.close > r.high)) continue
    const last = group.at(-1)
    frames.push({
      timestamp: group[0].timestamp,
      endTimestamp: last.timestamp,
      index: index + (group.length - 1) / 2,
      count: group.length,
      open: group[0].open,
      close: last.close,
      high: Math.max(...group.map(r => r.high)),
      low: Math.min(...group.map(r => r.low)),
      volume: group.reduce((sum, r) => sum + r.volume, 0),
      rows: group
    })
  }
  if (!frames.length) return null
  const low = Math.min(...frames.map(f => f.low)); const high = Math.max(...frames.map(f => f.high))
  const step = niceStep(Math.max(high - low, Math.abs(high) * 0.0001, 1e-10) / 44)
  const floor = Math.floor(low / step) * step - step
  const count = Math.min(64, Math.ceil((high - floor) / step) + 2)
  const prices = Array.from({ length: count }, (_, n) => floor + step * n)
  for (const frame of frames) {
    frame.cells = prices.map(price => ({ price, volume: 0, direction: 0, delta: 0, buy: null, sell: null }))
    // An explicit OHLCV estimate: conserve each candle's quantity across its observed range.
    // Neither aggressor direction nor trade ordering can be inferred from candle bodies.
    for (const row of frame.rows) {
      const direction = row.high > row.low ? (row.close - row.open) / (row.high - row.low) : 0
      if (row.high === row.low) {
        const p = Math.max(0, Math.min(count - 1, Math.floor((row.close - floor) / step)))
        frame.cells[p].volume += row.volume
      } else {
        frame.cells.forEach(cell => {
          const overlap = Math.max(0, Math.min(cell.price + step, row.high) - Math.max(cell.price, row.low))
          const quantity = row.volume * overlap / (row.high - row.low)
          cell.volume += quantity
          cell.direction += quantity * direction
        })
      }
    }
    frame.cells.forEach(cell => { cell.direction = cell.volume > 0 ? cell.direction / cell.volume : 0 })
    delete frame.rows
  }
  return { source: 'ohlcv-estimate', window, frames, prices, priceStep: step, stride }
}

export const layerValue = (cell, layer) => layer === 'delta' ? cell.delta : cell.volume
export const format = (value, digits = 2) => Number(value).toLocaleString('en-US', { maximumFractionDigits: digits })
export const timeLabel = value => new Date(value).toISOString().slice(11, 16)
export function fieldDomain (field, layer, through = field.frames.length) {
  let maximum = 0
  for (const frame of field.frames.slice(0, through)) for (const cell of frame.cells) maximum = Math.max(maximum, Math.abs(layerValue(cell, layer)))
  return maximum > 0 ? Math.ceil(maximum / niceStep(maximum / 5)) * niceStep(maximum / 5) : 1
}

export function contourSegments (values, level) {
  const segments = []; const depth = values[0]?.length || 0
  for (let x = 0; x < values.length - 1; x++) {
    for (let z = 0; z < depth - 1; z++) {
      const corners = [[x, z], [x + 1, z], [x + 1, z + 1], [x, z + 1]]
      const v = corners.map(([i, j]) => values[i][j]); const hits = []
      for (let e = 0; e < 4; e++) {
        const n = (e + 1) % 4
        if ((v[e] >= level) === (v[n] >= level)) continue
        const f = (level - v[e]) / (v[n] - v[e])
        hits.push([corners[e][0] + (corners[n][0] - corners[e][0]) * f, corners[e][1] + (corners[n][1] - corners[e][1]) * f])
      }
      if (hits.length === 2) segments.push(hits)
      if (hits.length === 4) {
        const centerAbove = v.reduce((sum, value) => sum + value, 0) / 4 >= level
        if (centerAbove === (v[0] >= level)) segments.push([hits[0], hits[1]], [hits[2], hits[3]])
        else segments.push([hits[0], hits[3]], [hits[1], hits[2]])
      }
    }
  }
  return segments
}
