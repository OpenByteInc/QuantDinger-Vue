import test from 'node:test'
import assert from 'node:assert/strict'
import { chartSocketUrl, subscribeChart, validChartBar } from '../../src/utils/brokerChartStream.js'

const candle = { timestamp: 1780000000000, open: 101, high: 102, low: 99, close: 100, volume: 250, precision: 4 }

test('a chart stream only accepts complete candles with valid prices, volume and precision', () => {
  assert.equal(validChartBar(candle), true)
  for (const change of [{ high: 100 }, { low: 101 }, { volume: -1 }, { precision: 11 }, { timestamp: 0 }, { close: NaN }]) {
    assert.equal(validChartBar({ ...candle, ...change }), false)
  }
  assert.equal(chartSocketUrl('https://example.com/'), 'wss://example.com/api/indicator/chart-stream')
})

test('authorize with a one-time message, pause while hidden and drop late frames after switching', async t => {
  const sockets = []
  const page = new EventTarget()
  const original = ['document', 'WebSocket'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)])
  t.after(() => {
    for (const [key, descriptor] of original) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else Reflect.deleteProperty(globalThis, key)
    }
  })
  globalThis.document = page
  globalThis.WebSocket = class {
    constructor (url) { this.url = url; sockets.push(this) }
    send (value) { this.payload = value }
    close () { this.closed = true }
  }
  const received = []
  const stream = subscribeChart({ base: 'http://localhost:8888', ticket: async () => 'test-capability', onBar: b => received.push(b), onQuiet () {} })
  try {
    const first = sockets[0]
    await first.onopen()
    assert.equal(first.url, 'ws://localhost:8888/api/indicator/chart-stream')
    assert.equal(first.payload, 'test-capability')
    const late = first.onmessage
    late({ data: 'invalid' })
    late({ data: JSON.stringify(candle) })
    page.hidden = true
    page.dispatchEvent(new Event('visibilitychange'))
    assert.equal(first.closed, true)
    page.hidden = false
    page.dispatchEvent(new Event('visibilitychange'))
    assert.equal(sockets.length, 2)
    late({ data: JSON.stringify(candle) })
    assert.deepEqual(received, [candle])
  } finally {
    stream.disconnect()
  }
  assert.equal(sockets[1].closed, true)
  page.dispatchEvent(new Event('visibilitychange'))
  assert.equal(sockets.length, 2)
})

test('watchlist socket only accepts quote arrays and discards callbacks after disconnect', async t => {
  const original = ['document', 'WebSocket'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)])
  t.after(() => {
    for (const [key, descriptor] of original) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else Reflect.deleteProperty(globalThis, key)
    }
  })
  globalThis.document = new EventTarget()
  let socket
  globalThis.WebSocket = class {
    constructor () { socket = this }
    send (v) { this.token = v }
    close () {}
  }
  const frames = []
  const sub = subscribeChart({ base: 'http://localhost', ticket: async () => 'watch',
    onQuotes: rows => frames.push(rows), onQuiet () {} })
  await socket.onopen()
  assert.equal(socket.token, 'watch')
  const read = socket.onmessage
  read({ data: JSON.stringify(candle) })
  read({ data: JSON.stringify([{ price: 11 }]) })
  sub.disconnect()
  read({ data: JSON.stringify([{ price: 12 }]) })
  assert.deepEqual(frames, [[{ price: 11 }]])
})
