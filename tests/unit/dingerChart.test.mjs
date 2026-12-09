import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildCandleField, fieldTimeX, frameAtFieldX, nativeWindow, fieldDomain } from '../../src/components/DingerChart/field.mjs'
import { dataSignature, observeChart } from '../../src/components/DingerChart/chartBridge.mjs'

const candle = (timestamp, extra = {}) => ({ timestamp, open: 100, high: 106, low: 98, close: 103, volume: 120, ...extra })
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, `${a} != ${b}`)
const quantity = field => field.frames.reduce((sum, frame) => sum + frame.cells.reduce((total, c) => total + c.volume, 0), 0)

test('OHLCV distribution conserves volume and does not manufacture order-flow sides', () => {
  const field = buildCandleField([candle(1), candle(2, { low: 99.123, high: 108.742, volume: 253.7 })], { left: 0, right: 2 })
  near(quantity(field), 373.7)
  assert.equal(field.source, 'ohlcv-estimate')
  assert.ok(field.frames.every(f => f.cells.every(c => c.buy === null && c.sell === null && c.delta === 0)))
})

test('flat candles and zero-volume candles are valid and keep finite domains', () => {
  const field = buildCandleField([candle(1, { open: 5, high: 5, low: 5, close: 5 }), candle(2, { volume: 0 })], { left: 0, right: 2 })
  near(quantity(field), 120)
  assert.equal(field.frames[0].cells.filter(c => c.volume > 0).length, 1)
  assert.ok(Number.isFinite(fieldDomain(field, 'volume')))
  near(quantity(buildCandleField([candle(1, { volume: 0 })], { left: 0, right: 1 })), 0)
})

test('visible-window volume is independent of candles outside the window', () => {
  const rows = [candle(1, { volume: 999999 }), candle(2), candle(3), candle(4, { high: 1e7 })]
  const field = buildCandleField(rows, { left: 1, right: 3 })
  near(quantity(field), 240)
  assert.ok(field.prices.at(-1) < 110)
})

test('history prepend preserves the screen coordinates of previously loaded candles', () => {
  const rows = [candle(10), candle(11), candle(12)]
  const before = buildCandleField(rows, { left: -2, right: 5 })
  const after = buildCandleField([candle(8), candle(9), ...rows], { left: 0, right: 7 })
  near(fieldTimeX(before, 0), fieldTimeX(after, 2))
  near(fieldTimeX(before, 2), fieldTimeX(after, 4))
  assert.equal(frameAtFieldX(before, -20), null)
})

test('session gaps use chart indices instead of inventing weekend candles', () => {
  const rows = [candle(Date.UTC(2026, 0, 2)), candle(Date.UTC(2026, 0, 5)), candle(Date.UTC(2026, 0, 6))]
  const field = buildCandleField(rows, { left: 0, right: 3 })
  near(fieldTimeX(field, 1) - fieldTimeX(field, 0), fieldTimeX(field, 2) - fieldTimeX(field, 1))
  assert.equal(frameAtFieldX(field, fieldTimeX(field, 1)), 1)
})

test('large visible windows have a bounded geometry budget without losing quantity', () => {
  const rows = Array.from({ length: 10001 }, (_, index) => candle(index))
  const field = buildCandleField(rows, { left: 0, right: rows.length })
  assert.ok(field.frames.length <= 240)
  assert.ok(field.prices.length <= 64)
  near(quantity(field), rows.length * 120)
  assert.equal(field.frames.at(-1).endTimestamp, 10000)
})

test('invalid or offscreen data produces no fabricated surface', () => {
  assert.equal(buildCandleField([], { left: 0, right: 3 }), null)
  assert.equal(buildCandleField([candle(1)], { left: 3, right: 5 }), null)
  assert.equal(buildCandleField([candle(1, { high: NaN })], { left: 0, right: 1 }), null)
  assert.equal(buildCandleField([candle(1, { volume: -1 })], { left: 0, right: 1 }), null)
})

test('tiny-price assets retain nonzero price bins and their quantities', () => {
  const field = buildCandleField([candle(1, { open: 0.000001, close: 0.0000011, low: 0.0000009, high: 0.0000012 })], { left: 0, right: 1 })
  assert.ok(field.priceStep > 0 && field.priceStep < 0.000001)
  near(quantity(field), 120)
})

test('native viewport includes blank space beyond loaded history', () => {
  const chart = { getSize: () => ({ width: 100 }), getBarSpace: () => 5, convertToPixel: () => ({ x: 30 }) }
  assert.deepEqual(nativeWindow(chart), { left: -6, right: 14 })
  assert.equal(nativeWindow({ ...chart, getBarSpace: () => 0 }), null)
})

test('live in-place updates, new bars and prepends are detectable without deep observation', () => {
  const rows = [candle(1)]
  const before = dataSignature(rows)
  rows[0].close = 104
  assert.notEqual(dataSignature(rows), before)
  const priceUpdate = dataSignature(rows)
  rows[0].volume += 30
  assert.notEqual(dataSignature(rows), priceUpdate)
  const volumeUpdate = dataSignature(rows)
  rows.unshift(candle(0))
  assert.notEqual(dataSignature(rows), volumeUpdate)
})

test('detaching Dinger keeps the chart owner’s listeners and indicators intact', () => {
  const listeners = new Map()
  const chart = {
    subscribeAction (name, cb) { if (!listeners.has(name)) listeners.set(name, new Set()); listeners.get(name).add(cb) },
    unsubscribeAction (name, cb) { assert.ok(cb); listeners.get(name).delete(cb) }
  }
  const owner = () => {}
  chart.subscribeAction('onDataReady', owner)
  let changes = 0
  const stop = observeChart(chart, { onChange: () => { changes++ }, onData: () => { changes++ }, onCrosshair: () => {} })
  listeners.get('onDataReady').forEach(cb => cb())
  assert.equal(changes, 1)
  stop()
  assert.deepEqual([...listeners.get('onDataReady')], [owner])
  assert.equal(listeners.get('onVisibleRangeChange').size, 0)
})
