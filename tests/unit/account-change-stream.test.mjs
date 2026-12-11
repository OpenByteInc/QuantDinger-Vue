import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
const source = await readFile(new URL('../../src/utils/accountChangeStream.js', import.meta.url), 'utf8')
const { startAccountChangeStream } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))
const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve() }
function setup () {
  let stamp = 100000, serial = 0, context = { credentialId: 7, symbol: 'BTC/USDT' }, busy = false, reads = 0
  const timers = new Map(), sessions = [], listeners = new Map()
  const doc = { hidden: false, addEventListener: (n, f) => listeners.set(n, f), removeEventListener: n => listeners.delete(n) }
  const schedule = (f, delay) => { const id = ++serial; timers.set(id, { f, at: stamp + delay }); return id }
  const cancel = id => timers.delete(id)
  const advance = async (ms) => {
    const end = stamp + ms
    for (;;) {
      const next = [...timers].sort((a,b) => a[1].at - b[1].at)[0]
      if (!next || next[1].at > end) break
      stamp = next[1].at; timers.delete(next[0]); next[1].f(); await flush()
    }
    stamp = end; await flush()
  }
  const fetchImpl = async (_url, options) => {
    let control
    const body = new ReadableStream({ start(c) { control = c } })
    const session = {
      signal: options.signal,
      send: text => { if (!options.signal.aborted) control.enqueue(new TextEncoder().encode(text)) },
      end: () => control.close()
    }
    options.signal.addEventListener('abort', () => { try { control.close() } catch {} })
    sessions.push(session)
    return { ok: true, status: 200, body, headers: new Map([['content-type', 'text/event-stream'], ['X-Account-Reconnect-Ms', '1000']]) }
  }
  const stop = startAccountChangeStream({
    context: () => context, url: x => String(x.credentialId), headers: () => ({}),
    refresh: async () => { reads++ }, busy: () => busy, doc, fetchImpl, schedule, cancel, now: () => stamp
  })
  const send = revision => sessions.at(-1).send('data: ' + JSON.stringify({ revision }) + '\n\n')
  return { stop, sessions, send, advance, reads: () => reads, timers, listeners,
    busy: value => { busy = value }, context: value => { context = value },
    visibility: value => { doc.hidden = value; listeners.get('visibilitychange')?.() } }
}
test('split frames and duplicate reconnects do not refresh an unchanged account', async () => {
  const h = setup(); await flush()
  h.sessions[0].send('data: {"revi'); h.sessions[0].send('sion":""}\n\n'); await h.advance(2000)
  assert.equal(h.reads(), 0)
  h.send('fill-1'); await h.advance(1500); assert.equal(h.reads(), 1)
  h.sessions[0].end(); await h.advance(2000); h.send('fill-1'); await h.advance(6000)
  assert.equal(h.reads(), 1); h.stop(); assert.equal(h.timers.size, 0); assert.equal(h.listeners.size, 0)
})
test('bursts coalesce; fills during submission wait and remain bounded', async () => {
  const h = setup(); await flush(); h.busy(true)
  for (let i=0;i<30;i++) h.send('fill-'+i)
  await h.advance(3000); assert.equal(h.reads(), 0)
  h.busy(false); await h.advance(500); assert.equal(h.reads(), 1)
  h.send('next'); await h.advance(1500); assert.equal(h.reads(), 1)
  await h.advance(3500); assert.equal(h.reads(), 2); h.stop()
})
test('account changes and hiding cancel the old stream and discard pending refreshes', async () => {
  const h = setup(); await flush(); h.busy(true); h.send('old')
  h.context({credentialId:8,symbol:'ETH/USDT'}); await h.advance(500)
  assert.equal(h.sessions[0].signal.aborted, true)
  h.send(''); h.busy(false); await h.advance(3000); assert.equal(h.reads(), 0)
  h.visibility(true); assert.equal(h.sessions.at(-1).signal.aborted,true)
  await h.advance(10000); assert.equal(h.reads(),0)
  h.visibility(false); await flush(); h.send('external-close'); await h.advance(1500)
  assert.equal(h.reads(),1); h.stop()
})
