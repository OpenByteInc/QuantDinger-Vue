import assert from 'node:assert/strict'
import { test } from 'node:test'
import { analyseCandles, observationAt, buildJudgementEvents, judgementSignature } from '../../src/components/DingerChart/judgement.mjs'

const bar = (i, extra = {}) => ({ timestamp: 1700000000000 + i * 60000, open: 100, high: 102, low: 98, close: 100, volume: 100, ...extra })
function trend (direction = 1, volume = 150) {
  const baseline = Array.from({ length: 20 }, (_, i) => bar(i))
  const recent = Array.from({ length: 3 }, (_, i) => {
    const open = 100 + i * direction * 1.2
    const close = open + direction * 1.2
    return bar(i + 20, { open, close, high: Math.max(open, close) + 0.2, low: Math.min(open, close) - 0.2, volume })
  })
  return [...baseline, ...recent, bar(23)]
}

test('directional observations require aligned price, bodies and volume', () => {
  assert.equal(analyseCandles(trend()).state, 'buyer')
  assert.equal(analyseCandles(trend(-1)).state, 'seller')
  assert.equal(analyseCandles(trend(1, 50)).state, 'upThin')
  assert.equal(analyseCandles(trend(-1, 50)).state, 'downThin')
  const conflicted = trend()
  conflicted[21] = bar(21, { volume: 200, open: 103, close: 100, high: 104, low: 99 })
  assert.equal(analyseCandles(conflicted).state, 'balanced')
})

test('quiet trading and volume without progress do not produce directional advice', () => {
  const rows = Array.from({ length: 24 }, (_, i) => bar(i, { volume: i >= 20 ? 200 : 100 }))
  assert.equal(analyseCandles(rows).state, 'contested')
  rows.slice(20).forEach(r => { r.volume = 40 })
  assert.equal(analyseCandles(rows).state, 'quiet')
  rows.slice(20).forEach(r => { r.volume = 100 })
  assert.equal(analyseCandles(rows).state, 'balanced')
})

test('forming-bar changes do not repaint the observation or cache key', () => {
  const rows = trend()
  const before = analyseCandles(rows)
  const signature = judgementSignature(rows)
  rows.at(-1).close = 150
  rows.at(-1).volume = 1e9
  assert.deepEqual(analyseCandles(rows), before)
  assert.equal(judgementSignature(rows), signature)
  rows.at(-1).high = 151
  rows.push(bar(24))
  assert.notEqual(judgementSignature(rows), signature)
  assert.equal(analyseCandles(rows).timestamp, rows.at(-2).timestamp)
})

test('latest fixed window is stable when older history is prepended', () => {
  const rows = Array.from({ length: 61 }, (_, i) => bar(i))
  assert.deepEqual(analyseCandles([bar(-1, { volume: 1e12 }), ...rows]), analyseCandles(rows))
  assert.equal(judgementSignature([bar(-1), ...rows]), judgementSignature(rows))
})

test('missing, malformed and zero-volume inputs suppress conclusions', () => {
  assert.equal(analyseCandles(trend().slice(1)).reason, 'short')
  const zero = trend().map(r => ({ ...r, volume: 0 }))
  assert.equal(analyseCandles(zero).reason, 'noVolume')
  const invalid = trend()
  invalid[10].high = NaN
  assert.equal(analyseCandles(invalid).reason, 'invalid')
  invalid[10] = bar(9)
  assert.equal(analyseCandles(invalid).reason, 'invalid')
})

test('estimated center conserves attribution and side zones respect reference close', () => {
  const rows = Array.from({ length: 61 }, (_, i) => {
    const price = i < 20 ? 90 : i < 40 ? 110 : 100
    return bar(i, { open: price, high: price + (i === 40 ? 0.01 : 0), low: price, close: price, volume: price === 100 ? 200 : 150 })
  })
  const result = analyseCandles(rows)
  assert.equal(result.levels.length, 3)
  const center = result.levels.find(l => l.kind === 'center')
  assert.ok(center.low <= 100 && center.high > 100)
  assert.equal(center.volume, 4000)
  assert.equal(center.share, 0.4)
  assert.ok(result.levels.find(l => l.kind === 'upper').low > result.close)
  assert.ok(result.levels.find(l => l.kind === 'lower').high < result.close)
})

test('the calculation does not mutate native chart rows', () => {
  const rows = trend().map(Object.freeze)
  const before = JSON.stringify(rows)
  analyseCandles(Object.freeze(rows))
  assert.equal(JSON.stringify(rows), before)
})

function excursion (direction, volume = 200) {
  const rows = Array.from({ length: 20 }, (_, i) => bar(i))
  const shapes = [[100, 104, 99.5, 103], [103, 106, 102, 105], [105, 105.5, 100.5, 101]]
  shapes.forEach(([o, h, l, c], i) => rows.push(bar(20 + i, direction > 0
    ? { open: o, high: h, low: l, close: c, volume }
    : { open: 200 - o, high: 200 - l, low: 200 - h, close: 200 - c, volume })))
  return [...rows, bar(23)]
}

test('large-volume excursions distinguish upward giveback and downward recovery', () => {
  const up = analyseCandles(excursion(1))
  const down = analyseCandles(excursion(-1))
  assert.equal(up.state, 'upStall')
  assert.equal(down.state, 'downStall')
  assert.equal(up.retrace, 5 / 6)
  assert.equal(down.retrace, 5 / 6)
  assert.equal(up.volume, 600)
  assert.equal(up.activity, 2)
  assert.equal(up.change, 0.01)
  assert.equal(down.change, -0.01)
  assert.notEqual(analyseCandles(excursion(1, 100)).state, 'upStall')
  const continuation = excursion(1)
  continuation[22] = bar(22, { open: 105, high: 106, low: 104, close: 105.8, volume: 200 })
  assert.equal(analyseCandles(continuation).state, 'buyer')
  const symmetric = excursion(1)
  symmetric[20].low = 94
  assert.equal(analyseCandles(symmetric).state, 'contested')
})

test('evidence uses reported total volume and actual net price change, never money flow', () => {
  const rows = trend()
  const result = analyseCandles(rows)
  assert.equal(result.volume, 450)
  assert.equal(result.activity, 1.5)
  assert.ok(Math.abs(result.change - 0.036) < 1e-12)
  assert.equal(result.startTimestamp, rows[20].timestamp)
  assert.equal(result.retrace, null)
  assert.equal(result.buy, undefined)
  assert.equal(result.netInflow, undefined)
})

test('a selected historical observation and its levels cannot read later candles', () => {
  const rows = excursion(1)
  const timestamp = rows[22].timestamp
  const selected = observationAt(rows, timestamp)
  rows[23] = bar(23, { open: 1000, high: 1000, low: 1000, close: 1000, volume: 1e9 })
  rows.push(...Array.from({ length: 60 }, (_, i) => bar(i + 24, { volume: 1e8 })))
  assert.deepEqual(observationAt(rows, timestamp), selected)
  assert.equal(buildJudgementEvents(rows).find(event => event.timestamp === timestamp).state, 'upStall')
  assert.equal(observationAt([bar(-1), ...rows], timestamp).state, selected.state)
  const warm = [...Array.from({ length: 40 }, (_, i) => bar(i - 40)), ...rows]
  assert.deepEqual(observationAt([bar(-41), ...warm], timestamp), observationAt(warm, timestamp))
  assert.equal(observationAt(rows, -1), null)
  assert.equal(observationAt(rows, rows.at(-1).timestamp), null)
  assert.equal(observationAt(rows, rows[10].timestamp), null)
})

test('a flat baseline suppresses price-response inference', () => {
  const rows = trend()
  for (let i = 0; i < 20; i++) rows[i] = bar(i, { high: 100, low: 100 })
  assert.equal(analyseCandles(rows).reason, 'noRange')
  const zeroOpen = trend().map(r => ({ ...r, open: r.open - 100, close: r.close - 100, high: r.high - 100, low: r.low - 100 }))
  assert.equal(analyseCandles(zeroOpen).change, null)
})
