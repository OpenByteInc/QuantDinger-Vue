import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createIndicatorPreviewDirective } from '../../src/utils/indicatorPreviewDirective.mjs'

const preview = '/api/indicator/preview-images/u7-i19-0123456789abcdef.jpg'
const image = () => new Blob(['preview'], { type: 'image/jpeg' })

test('Docker routes preview filenames to the API before the static image regex', () => {
  for (const filename of ['nginx-docker.conf', 'nginx-docker.conf.template']) {
    const config = readFileSync(new URL('../../deploy/' + filename, import.meta.url), 'utf8')
    assert.match(config, /location \^~ \/api\/\s*\{\s*proxy_pass \$backend_upstream;/)
    assert.match(config, /location = \/api\/indicator\/chart-stream\s*\{/)
  }
})

function element () {
  const el = Object.assign(new EventTarget(), {
    src: '', events: [], dataset: {},
    removeAttribute () { this.src = '' }
  })
  el.addEventListener('error', event => el.events.push(event.type))
  return el
}

test('generated previews use the authenticated fetcher and a blob URL', async () => {
  const calls = []
  const directive = createIndicatorPreviewDirective(async (url, signal) => {
    calls.push({ url, signal })
    return image()
  })
  const el = element()
  await directive.inserted(el, { value: preview })
  assert.equal(calls[0].url, preview)
  assert.ok(calls[0].signal instanceof AbortSignal)
  assert.match(el.src, /^blob:/)
  assert.equal(el.dataset.indicatorPreview, 'pending')
  el.dispatchEvent(new Event('load'))
  assert.equal(el.dataset.indicatorPreview, 'ready')
  await directive.update(el, { value: preview })
  assert.equal(calls.length, 1)
  directive.unbind(el)
})

test('external images and fallback assets never receive the authenticated client', async () => {
  const directive = createIndicatorPreviewDirective(() => assert.fail('credentials must not leave the API'))
  for (const value of [
    'https://example.com' + preview,
    '//example.com' + preview,
    '/assets/fallback.svg',
    'data:image/png;base64,AAAA',
    preview + '?redirect=https://example.com'
  ]) {
    const el = element()
    await directive.mounted(el, { value })
    assert.equal(el.src, value)
    directive.unmounted(el)
  }
})

test('a delayed private image cannot replace a newer source', async () => {
  let finish
  let signal
  const directive = createIndicatorPreviewDirective((url, currentSignal) => {
    signal = currentSignal
    return new Promise(resolve => { finish = resolve })
  })
  const el = element()
  const pending = directive.mounted(el, { value: preview })
  await directive.updated(el, { value: '/assets/fallback.svg' })
  finish(image())
  await pending
  assert.equal(signal.aborted, true)
  assert.equal(el.src, '/assets/fallback.svg')
  assert.deepEqual(el.events, [])
  directive.unmounted(el)
})

test('unmount revokes loaded object URLs', async t => {
  const revoke = t.mock.method(URL, 'revokeObjectURL')
  const directive = createIndicatorPreviewDirective(async () => image())
  const el = element()
  await directive.mounted(el, { value: preview })
  const objectUrl = el.src
  directive.unmounted(el)
  assert.equal(revoke.mock.calls[0].arguments[0], objectUrl)
})

test('unmounted in-flight requests cannot restore private images', async () => {
  let finish
  const directive = createIndicatorPreviewDirective(() => new Promise(resolve => { finish = resolve }))
  const el = element()
  const pending = directive.inserted(el, { value: preview })
  directive.unbind(el)
  finish(image())
  await pending
  assert.equal(el.src, '')
  assert.deepEqual(el.events, [])
})

test('authorization errors and unexpected payloads trigger the existing image fallback', async () => {
  for (const fetcher of [
    async () => { throw new Error('Not found') },
    async () => new Blob(['denied'], { type: 'application/json' })
  ]) {
    const directive = createIndicatorPreviewDirective(fetcher)
    const el = element()
    await directive.mounted(el, { value: preview })
    assert.equal(el.src, '')
    assert.deepEqual(el.events, ['error'])
    directive.unmounted(el)
  }
})

test('only nearby cards are queued and at most four previews fetch at once', async t => {
  const visible = new Set()
  let notify
  globalThis.IntersectionObserver = class {
    constructor (callback) { notify = callback }
    observe (el) { visible.add(el) }
    unobserve (el) { visible.delete(el) }
  }
  t.after(() => { delete globalThis.IntersectionObserver })
  const calls = []
  const directive = createIndicatorPreviewDirective(url => new Promise(resolve => calls.push({ url, resolve })))
  const cards = Array.from({ length: 24 }, element)
  const url = i => preview.replace('i19-', 'i' + (i + 1) + '-')
  cards.forEach((el, i) => directive.inserted(el, { value: url(i) }))
  assert.equal(visible.size, 24)
  assert.equal(calls.length, 0)
  notify(cards.slice(0, 8).map(target => ({ target, isIntersecting: true })))
  assert.equal(calls.length, 4)
  directive.unbind(cards[4])
  notify([{ target: cards[5], isIntersecting: false }])
  directive.update(cards[6], { value: 'https://example.com/cover.jpg' })
  notify([{ target: cards[6], isIntersecting: true }])
  calls[0].resolve(image())
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(calls.map(call => call.url), [0, 1, 2, 3, 7].map(url))
  calls.slice(1).forEach(call => call.resolve(image()))
  await new Promise(resolve => setImmediate(resolve))
  cards.forEach(el => directive.unbind(el))
  assert.equal(visible.size, 0)
})

test('a transient failure retries once, permanent failures and corrupt images use the local cover', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  for (const status of [503, 403, 404]) {
    let calls = 0
    const directive = createIndicatorPreviewDirective(async () => {
      calls++
      throw Object.assign(new Error(), { response: { status } })
    }, '/cover.svg')
    const el = element()
    await directive.inserted(el, { value: preview })
    if (status === 503) assert.equal(el.dataset.indicatorPreview, 'pending')
    t.mock.timers.tick(1000)
    await new Promise(resolve => setImmediate(resolve))
    t.mock.timers.tick(1000)
    assert.equal(calls, status === 503 ? 2 : 1)
    assert.equal(el.src, '/cover.svg')
    el.dispatchEvent(new Event('load'))
    assert.equal(el.dataset.indicatorPreview, 'ready')
    await directive.update(el, { value: '/bad.jpg' })
    el.dispatchEvent(new Event('error'))
    assert.equal(el.src, '/cover.svg')
    el.dispatchEvent(new Event('error'))
    assert.equal(el.dataset.indicatorPreview, 'failed')
    directive.unbind(el)
  }
})

test('switching filters during retry cancels the old request', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let calls = 0
  const directive = createIndicatorPreviewDirective(async () => {
    calls++
    throw Object.assign(new Error(), { code: 'ERR_NETWORK' })
  }, '/cover.svg')
  const el = element()
  await directive.inserted(el, { value: preview })
  directive.update(el, { value: '' })
  t.mock.timers.tick(1000)
  assert.equal(el.src, '/cover.svg')
  assert.equal(calls, 1)
  directive.unbind(el)
})
