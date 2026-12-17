import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
const code = await readFile(new URL('../../src/utils/watchlistQuoteStream.js', import.meta.url), 'utf8')
const { createQuoteEventParser, mergeQuoteRows, startWatchlistQuoteStream } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)

test('SSE handles split CRLF frames and multiple messages without duplicating rows', () => {
  const events = []
  const parse = createQuoteEventParser(rows => events.push(rows))
  parse('event: snapshot\r\ndata: [{"asset_id":1,"price":10}]\r')
  assert.equal(events.length, 0)
  parse('\n\r\n: heartbeat\n\nevent: quotes\ndata: [{"asset_id":2,"price":20}]\n\n')
  assert.deepEqual(events.map(rows => rows[0].asset_id), [1, 2])
})

test('late REST and out-of-order stream data cannot roll fresh prices back', () => {
  const live = { 1: { asset_id: 1, price: 101, source: 'public_websocket', received_at_ms: 20000 } }
  assert.equal(mergeQuoteRows(live, [{ asset_id: 1, price: 90 }], 21000)[1].price, 101)
  assert.equal(mergeQuoteRows(live, [{ asset_id: 1, price: 90, received_at_ms: 19000 }], 21000)[1].price, 101)
  assert.equal(mergeQuoteRows(live, [{ asset_id: 1, price: 90 }], 40000)[1].price, 90)
  assert.equal(mergeQuoteRows(live, [{ asset_id: 1, price: 0 }], 40000)[1].price, 101)
})

test('stop aborts connection, removes listeners and ignores an in-flight snapshot', async () => {
  const listeners = new Map()
  const doc = { hidden: false, addEventListener: (k, fn) => listeners.set(k, fn), removeEventListener: k => listeners.delete(k) }
  let resolveSnapshot, signal
  const updates = []
  const stop = startWatchlistQuoteStream({
    url: () => '/api/market/watchlist/stream', headers: () => ({}), doc,
    snapshot: () => new Promise(resolve => { resolveSnapshot = resolve }),
    onQuotes: rows => updates.push(rows),
    fetchImpl: (_url, options) => { signal = options.signal; return new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(new Error('aborted')))) }
  })
  stop()
  resolveSnapshot([{ asset_id: 1, price: 100 }])
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.ok(signal.aborted)
  assert.equal(listeners.size, 0)
  assert.deepEqual(updates, [])
})

const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve() }
function fakeDocument () {
  const listeners = new Map()
  return { hidden: false, addEventListener: (k, fn) => listeners.set(k, fn), removeEventListener: k => listeners.delete(k),
    visibility (hidden) { this.hidden = hidden; listeners.get('visibilitychange')?.() } }
}
test('healthy sockets avoid polling, incomplete quotes recover and old sockets stay silent', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 20000 })
  const doc = fakeDocument()
  let push, pulls = 0, closed = 0
  const updates = []
  const stop = startWatchlistQuoteStream({
    doc, expectedCount: 2, onQuotes: rows => updates.push(rows),
    subscribe: handler => {
      push = handler
      return { disconnect: () => { closed++ } }
    },
    snapshot: async () => { pulls++; return [{ asset_id: 2, price: 21 }] }
  })
  t.after(stop)
  push([{ asset_id: 1, price: 10 }, { asset_id: 2, price: 20, stale: true, snapshot_only: true }])
  t.mock.timers.tick(10000)
  await flush()
  assert.equal(pulls, 0)
  push([{ asset_id: 1, price: 11 }])
  t.mock.timers.tick(10000)
  await flush()
  assert.equal(pulls, 1)
  assert.deepEqual(updates.at(-1).map(row => row.price), [11, 21])
  const old = push
  doc.visibility(true)
  t.mock.timers.tick(20000)
  assert.equal(pulls, 1)
  assert.equal(closed, 1)
  doc.visibility(false)
  old([{ asset_id: 1, price: 99 }])
  assert.equal(updates.at(-1)[0].price, 11)
})

function response (rows, delay = '1000') {
  let read = false
  return { ok: true, headers: new Map([['content-type', 'text/event-stream'], ['X-Quote-Reconnect-Ms', delay]]),
    body: { getReader: () => ({ cancel: async () => {}, read: async () => {
      if (read) return { done: true }
      read = true
      return { done: false, value: new TextEncoder().encode(`data: ${JSON.stringify(rows)}\n\n`) }
    } }) } }
}

test('partial snapshots preserve other prices and honor the server reconnect interval', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 20000 })
  const updates = []
  let calls = 0
  const stop = startWatchlistQuoteStream({
    url: () => '/stream', headers: () => ({}), doc: fakeDocument(),
    initialRows: [{ asset_id: 2, price: 200, received_at_ms: 19000 }],
    snapshot: async () => [], onQuotes: rows => updates.push(rows),
    fetchImpl: async () => { calls++; return response([{ asset_id: 1, price: 101, received_at_ms: Date.now() }]) }
  })
  t.after(stop)
  await flush()
  assert.deepEqual(updates.at(-1).map(row => row.price), [101, 200])
  t.mock.timers.tick(999)
  await flush()
  assert.equal(calls, 1)
  t.mock.timers.tick(1)
  await flush()
  assert.equal(calls, 2)
})

test('visibility changes abort the old stream and prevent stale responses after resume', async t => {
  const doc = fakeDocument()
  const sessions = [], updates = []
  const stop = startWatchlistQuoteStream({
    url: () => '/stream', headers: () => ({}), doc, snapshot: async () => [], onQuotes: rows => updates.push(rows),
    fetchImpl: (_url, { signal }) => new Promise(resolve => sessions.push({ signal, resolve }))
  })
  t.after(stop)
  await flush()
  doc.visibility(true)
  assert.ok(sessions[0].signal.aborted)
  doc.visibility(false)
  assert.equal(sessions.length, 2)
  sessions[1].resolve(response([{ asset_id: 1, price: 110 }]))
  await flush()
  sessions[0].resolve(response([{ asset_id: 1, price: 90 }]))
  await flush()
  assert.equal(updates.at(-1)[0].price, 110)
})

test('failed connections back off and pause reconnects while hidden', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  let calls = 0
  const doc = fakeDocument()
  const stop = startWatchlistQuoteStream({
    url: () => '/stream', headers: () => ({}), doc, snapshot: async () => [], onQuotes: () => {},
    fetchImpl: async () => { calls++; throw new Error('offline') }
  })
  t.after(stop)
  await flush()
  t.mock.timers.tick(999)
  await flush()
  assert.equal(calls, 1)
  t.mock.timers.tick(1)
  await flush()
  assert.equal(calls, 2)
  t.mock.timers.tick(1999)
  await flush()
  assert.equal(calls, 2)
  doc.visibility(true)
  t.mock.timers.tick(30000)
  await flush()
  assert.equal(calls, 2)
})

test('a read that resolves after the watchdog abort cannot publish a quote', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  const updates = []
  let signal, resolveRead
  const stop = startWatchlistQuoteStream({
    url: () => '/stream', headers: () => ({}), doc: fakeDocument(),
    snapshot: async () => [], onQuotes: rows => updates.push(rows),
    fetchImpl: async (_url, options) => {
      signal = options.signal
      const stream = response([])
      const reader = { read: () => new Promise(resolve => { resolveRead = resolve }), cancel: async () => {} }
      stream.body.getReader = () => reader
      return stream
    }
  })
  t.after(stop)
  await flush()
  t.mock.timers.tick(35000)
  await flush()
  assert.ok(signal.aborted)
  resolveRead({ done: false, value: new TextEncoder().encode('data: [{"asset_id":1,"price":99}]\n\n') })
  await flush()
  assert.deepEqual(updates.flat(), [])
})

test('source time wins when a delayed response arrives after a newer trade', () => {
  const tick = { asset_id: 1, price: 101, source: 'public_websocket', received_at_ms: 20000, event_at_ms: 19000 }
  const delayed = { ...tick, price: 90, event_at_ms: 18000, received_at_ms: 22000 }
  assert.equal(mergeQuoteRows({ 1: tick }, [delayed], 23000)[1].price, 101)
  assert.equal(mergeQuoteRows({ 1: delayed }, [tick], 23000)[1].price, 101)
  const rest = { ...tick, price: 102, source: 'rest', event_at_ms: 21000, received_at_ms: 22500 }
  assert.equal(mergeQuoteRows({ 1: tick }, [rest], 23000)[1].price, 102)
  assert.equal(mergeQuoteRows({ 1: tick }, [{ asset_id: 1, price: 103 }], 34500)[1].price, 103)
})

test('resume fetches a fresh snapshot while the hidden generation is still pending', async t => {
  const doc = fakeDocument()
  const pending = []
  const updates = []
  const stop = startWatchlistQuoteStream({
    url: () => '/stream', headers: () => ({}), doc,
    snapshot: () => new Promise(resolve => pending.push(resolve)),
    onQuotes: rows => updates.push(rows),
    fetchImpl: () => new Promise(() => {})
  })
  t.after(stop)
  doc.visibility(true)
  doc.visibility(false)
  assert.equal(pending.length, 2)
  pending[1]([{ asset_id: 1, price: 105 }])
  await flush()
  pending[0]([{ asset_id: 1, price: 90 }])
  await flush()
  assert.deepEqual(updates.map(rows => rows[0].price), [105])
})

test('stale exchange ticks do not suppress a fresh REST recovery', () => {
  const stale = { 1: { asset_id: 1, price: 90, received_at_ms: 20000, source: 'public_websocket', stale: true } }
  assert.equal(mergeQuoteRows(stale, [{ asset_id: 1, price: 100 }], 21000)[1].price, 100)
})
