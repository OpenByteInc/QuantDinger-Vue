import assert from 'node:assert/strict'
import { test } from 'node:test'
import { surfaceGrid, surfaceValue, candleTone } from '../../src/components/DingerChart/surface.mjs'
import { buildCandleField, contourSegments } from '../../src/components/DingerChart/field.mjs'
import { buildJudgementEvents, eventSignature } from '../../src/components/DingerChart/judgement.mjs'

test('display interpolation preserves original samples, extrema and empty regions', () => {
  const values = [[0, 0, 0], [0, 100, 0], [0, 0, 0]]
  const before = JSON.stringify(values)
  const smooth = surfaceGrid(values, 3)
  assert.equal(smooth.length, 7)
  values.forEach((row, t) => row.forEach((v, p) => assert.equal(smooth[t * 3][p * 3], v)))
  assert.ok(smooth.flat().every(v => v >= 0 && v <= 100))
  assert.equal(surfaceValue(values, 0, 0.5), 0)
  assert.equal(JSON.stringify(values), before)
})

test('contours enclose a known peak and disappear above its height', () => {
  const values = surfaceGrid([[0, 0, 0], [0, 100, 0], [0, 0, 0]], 3)
  const contours = contourSegments(values, 50)
  const endpoints = new Map()
  contours.flat().forEach(point => {
    const key = point.map(v => v.toFixed(7)).join(',')
    endpoints.set(key, (endpoints.get(key) || 0) + 1)
  })
  assert.ok(contours.length > 4)
  assert.ok([...endpoints.values()].every(n => n === 2))
  assert.deepEqual(contourSegments(values, 101), [])
})

test('saddle contours keep the below-threshold corners separated when the center is above', () => {
  const segments = contourSegments([[0, 3], [3, 0]], 1)
  assert.equal(segments.length, 2)
  assert.ok(segments.some(pair => pair.every(([x, y]) => x < 0.5 && y < 0.5)))
  assert.ok(segments.some(pair => pair.every(([x, y]) => x > 0.5 && y > 0.5)))
})

const row = (i, open = 100, close = 100, volume = 100) => ({ timestamp: 1700000000000 + i * 60000, open, close, high: Math.max(open, close) + 0.5, low: Math.min(open, close) - 0.5, volume })

test('direction color reflects candle bodies without fabricating aggressor volume', () => {
  const rising = row(0, 100, 101)
  const falling = row(1, 101, 100)
  const field = buildCandleField([rising, falling], { left: 0, right: 2 })
  assert.ok(field.frames[0].cells.filter(c => c.volume > 0).every(c => candleTone(c.direction) === 'up'))
  assert.ok(field.frames[1].cells.filter(c => c.volume > 0).every(c => candleTone(c.direction) === 'down'))
  const merged = buildCandleField([rising, falling], { left: 0, right: 2 }, 1)
  assert.ok(merged.frames[0].cells.filter(c => c.volume > 0).every(c => candleTone(c.direction) === 'neutral'))
  assert.ok(merged.frames[0].cells.every(c => c.buy === null && c.sell === null && c.delta === 0))
})

test('historical event pins are causal, anchored to their own candle and ignore forming bars', () => {
  const rows = Array.from({ length: 90 }, (_, i) => row(i, 100 + i * 0.4, 100 + i * 0.4 + (i < 50 ? 0.8 : -0.8), 100 + (i % 10) * 20))
  const all = buildJudgementEvents(rows)
  assert.ok(all.length > 0)
  assert.deepEqual(all.filter(event => event.index < 54), buildJudgementEvents(rows.slice(0, 55)))
  all.forEach(event => { assert.equal(event.timestamp, rows[event.index].timestamp); assert.equal(event.price, rows[event.index].close) })
  const key = eventSignature(rows)
  rows.at(-1).close += 999
  rows.at(-1).volume = 1e10
  assert.equal(eventSignature(rows), key)
  assert.deepEqual(buildJudgementEvents(rows), all)
})

test('short, zero-volume and malformed histories cannot create event pins', () => {
  assert.deepEqual(buildJudgementEvents([row(0)]), [])
  assert.deepEqual(buildJudgementEvents(Array.from({ length: 60 }, (_, i) => row(i, 100, 103, 0))), [])
  assert.deepEqual(buildJudgementEvents(Array.from({ length: 60 }, (_, i) => ({ ...row(i), high: NaN }))), [])
})
