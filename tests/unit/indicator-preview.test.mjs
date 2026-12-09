import assert from 'node:assert/strict'
import test from 'node:test'
import { createIndicatorPreviewDirective } from '../../src/utils/indicatorPreviewDirective.mjs'

const preview = '/api/indicator/preview-images/u7-i19-0123456789abcdef.jpg'
const image = () => new Blob(['preview'], { type: 'image/jpeg' })
function element () {
  return {
    src: '', events: [],
    removeAttribute () { this.src = '' },
    dispatchEvent (event) { this.events.push(event.type) }
  }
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
