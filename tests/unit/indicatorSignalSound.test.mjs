import assert from 'node:assert/strict'
import test from 'node:test'
import { createIndicatorSignalSound } from '../../src/utils/indicatorSignalSound.js'
import messages from '../../src/locales/lang/notification-sound.js'

function environment () {
  const storage = new Map()
  const events = new Map()
  const notes = []
  let queue = Promise.resolve()
  const env = {
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    navigator: { locks: { request: (_, fn) => { const result = queue.then(fn); queue = result.catch(() => {}); return result } } },
    addEventListener: (name, fn) => events.set(name, fn),
    removeEventListener: name => events.delete(name),
    document: { addEventListener: (name, fn) => events.set(name, fn), removeEventListener: name => events.delete(name) },
    AudioContext: class {
      state = 'suspended'
      currentTime = 0
      destination = {}
      async resume () { this.state = 'running' }
      async close () { this.state = 'closed' }
      createOscillator () {
        return { frequency: { setValueAtTime: value => notes.push(value) }, connect () {}, disconnect () {}, start () {}, stop () {} }
      }
      createGain () {
        return { gain: { setValueAtTime () {}, linearRampToValueAtTime () {}, exponentialRampToValueAtTime () {} }, connect () {}, disconnect () {} }
      }
    }
  }
  return { env, storage, events, notes }
}

test('refresh seeds silently; new signals play once regardless of unread count changes', async () => {
  const { env, notes } = environment()
  const sound = createIndicatorSignalSound(1, env)
  sound.setEnabled(true)
  await sound.unlock()
  assert.equal(await sound.observe(500), false)
  assert.equal(await sound.observe(500), false)
  assert.equal(await sound.observe(0), false)
  assert.equal(await sound.observe(501), true)
  assert.equal(await sound.observe(500), false)
  assert.equal(await sound.observe(501), false)
  assert.deepEqual(notes, [660, 880])
})

test('muting and re-enabling do not replay accumulated notifications', async () => {
  const { env, notes } = environment()
  const sound = createIndicatorSignalSound(1, env)
  await sound.unlock()
  await sound.observe(1)
  await sound.observe(2)
  assert.equal(notes.length, 0)
  sound.setEnabled(true)
  assert.equal(await sound.observe(3), false)
  assert.equal(await sound.observe(4), true)
  sound.setEnabled(false)
  await sound.observe(5)
  await sound.observe(6)
  assert.equal(notes.length, 2)
})

test('two tabs with the same user coordinate one chime', async () => {
  const { env, notes } = environment()
  const first = createIndicatorSignalSound(1, env)
  first.setEnabled(true)
  const second = createIndicatorSignalSound(1, env)
  await Promise.all([first.unlock(), second.unlock()])
  await Promise.all([first.observe(20), second.observe(20)])
  const results = await Promise.all([first.observe(21), second.observe(21)])
  assert.deepEqual(results, [true, false])
  assert.equal(notes.length, 2)
})

test('burst notifications are coalesced and replay after refresh stays silent', async () => {
  const { env, notes } = environment()
  const sound = createIndicatorSignalSound(1, env)
  sound.setEnabled(true)
  await sound.unlock()
  await sound.observe(1)
  assert.equal(await sound.observe(2), true)
  assert.equal(await sound.observe(3), false)
  const reloaded = createIndicatorSignalSound(1, env)
  await reloaded.unlock()
  assert.equal(await reloaded.observe(3), false)
  assert.equal(notes.length, 2)
})

test('preferences are user-scoped, preview works while muted, and listeners are cleaned up', async () => {
  const { env, notes, events } = environment()
  const sound = createIndicatorSignalSound(1, env)
  assert.equal(await sound.preview(), true)
  assert.equal(sound.enabled, false)
  sound.setEnabled(true)
  assert.equal(createIndicatorSignalSound(1, env).enabled, true)
  assert.equal(createIndicatorSignalSound(2, env).enabled, false)
  sound.start()
  assert.deepEqual([...events.keys()], ['pointerdown', 'keydown', 'storage'])
  sound.stop()
  assert.equal(events.size, 0)
  assert.equal(notes.length, 2)
})

test('blocked audio and unavailable browser storage do not break notifications or replay later', async () => {
  const { env, notes } = environment()
  env.localStorage = { getItem () { throw new Error('disabled') }, setItem () { throw new Error('disabled') } }
  const sound = createIndicatorSignalSound(1, env)
  sound.setEnabled(true)
  await sound.observe(1)
  assert.equal(await sound.observe(2), false)
  await sound.unlock()
  assert.equal(await sound.observe(2), false)
  assert.equal(await sound.observe(3), true)
  assert.equal(notes.length, 2)
  env.AudioContext = null
  assert.equal(await createIndicatorSignalSound(2, env).preview(), false)
})

test('missing or invalid API values do not seed the cursor', async () => {
  const { env, notes } = environment()
  const sound = createIndicatorSignalSound(1, env)
  sound.setEnabled(true)
  await sound.unlock()
  for (const id of [undefined, -1, 1.5, 'bad']) assert.equal(await sound.observe(id), false)
  assert.equal(await sound.observe(50), false)
  assert.equal(notes.length, 0)
})

test('sound controls have complete localized copy in all supported languages', () => {
  assert.equal(Object.keys(messages).length, 11)
  for (const copy of Object.values(messages)) {
    assert.deepEqual(Object.keys(copy), Object.keys(messages['en-US']))
    assert.ok(Object.values(copy).every(value => typeof value === 'string' && value.length))
  }
})
