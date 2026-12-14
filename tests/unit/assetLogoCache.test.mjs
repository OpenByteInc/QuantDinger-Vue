import test from 'node:test'
import assert from 'node:assert/strict'
import { createLogoCache } from '../../src/utils/assetLogoCache.mjs'
import { assetMonogram, assetLogoSources } from '../../src/utils/assetLogo.js'

const hour = 3600000
function fixture () {
  const saved = new Map()
  const calls = []
  const options = {
    now: () => 0,
    read: async url => saved.get(url),
    write: async (url, entry) => saved.set(url, entry),
    download: async url => {
      calls.push(url)
      return url === 'missing' ? '' : 'image'
    }
  }
  return { options, calls, saved }
}

test('equivalent broker codes share a download and a persistent entry across reloads', async () => {
  const { options, calls, saved } = fixture()
  const aliases = ['00700.HK', 'HK.00700', '700.HK'].map(symbol => ({ market: 'HKStock', symbol }))
  const load = createLogoCache(options)
  const results = await Promise.all(aliases.map(asset => load(assetLogoSources(asset))))
  assert.deepEqual(results, ['image', 'image', 'image'])
  assert.ok(aliases.every(asset => assetMonogram(asset) === '00700'))
  assert.equal(assetMonogram({ market: 'HKStock', symbol: '00008.HK' }), '00008')
  assert.equal(saved.size, 1)
  assert.deepEqual(Object.keys([...saved.values()][0]).sort(), ['data', 'expires'])
  options.now = () => 6 * 24 * hour
  await createLogoCache(options)(assetLogoSources(aliases[0]))
  assert.equal(calls.length, 1)
  options.now = () => 7 * 24 * hour
  await createLogoCache(options)(assetLogoSources(aliases[0]))
  assert.equal(calls.length, 2)
})

test('persistent misses skip unavailable sources, then retry after twelve hours', async () => {
  const { options, calls } = fixture()
  const urls = ['missing']
  for (let i = 0; i < 2; i++) assert.equal(await createLogoCache(options)(urls), '')
  assert.deepEqual(calls, urls)
  options.now = () => 12 * hour
  assert.equal(await createLogoCache(options)(urls), '')
  assert.deepEqual(calls, [...urls, 'missing'])
  assert.equal(await createLogoCache(options)([]), '')
})

test('blocked storage still deduplicates and a transient network outage can recover', async () => {
  const { options, calls } = fixture()
  options.read = options.write = async () => { throw new Error('blocked') }
  let offline = true
  const load = createLogoCache({ ...options, now: () => options.now(), download: async url => {
    if (offline) throw new Error('offline')
    return options.download(url)
  } })
  assert.equal(await load(['stock']), '')
  offline = false
  options.now = () => hour
  assert.equal(await load(['stock']), 'image')
  assert.equal(await load(['stock']), 'image')
  assert.equal(calls.length, 1)
})

test('expired icons remain available during temporary network failure', async () => {
  const { options } = fixture()
  await createLogoCache(options)(['stock'])
  options.now = () => 8 * 24 * hour
  options.download = async () => { throw new Error('offline') }
  assert.equal(await createLogoCache(options)(['stock']), 'image')
})

test('a slow or blocked primary is skipped on reload when the alternative succeeded', async () => {
  const { options, calls } = fixture()
  const urls = ['blocked', 'fallback']
  options.download = async url => {
    calls.push(url)
    if (url === 'blocked') throw new Error('timeout')
    return 'image'
  }
  const load = createLogoCache({ ...options, now: () => options.now() })
  assert.equal(load.peek(urls), undefined)
  assert.equal(await load(urls), 'image')
  assert.equal(load.peek(urls), 'image')
  options.now = () => 24 * hour
  assert.equal(await createLogoCache(options)(urls), 'image')
  assert.deepEqual(calls, urls)
  options.now = () => 8 * 24 * hour
  assert.equal(load.peek(urls), undefined)
})
