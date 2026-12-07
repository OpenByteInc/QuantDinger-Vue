const controllers = new Map()

export function createIndicatorSignalSound (userId, env = globalThis) {
  const prefix = `qd.indicator-sound.${userId}`
  const listeners = new Set()
  let context = null
  let latestId = null
  let lastPlayedAt = -Infinity
  let references = 0

  const read = key => {
    try { return env.localStorage?.getItem(key) } catch (_) { return null }
  }
  const write = (key, value) => {
    try { env.localStorage?.setItem(key, String(value)) } catch (_) {}
  }
  let enabled = read(`${prefix}.enabled`) === 'true'
  const publish = () => listeners.forEach(listener => listener(enabled))

  async function unlock () {
    try {
      const AudioContext = env.AudioContext || env.webkitAudioContext
      if (!AudioContext) return false
      if (!context || context.state === 'closed') context = new AudioContext()
      if (context.state === 'suspended') await context.resume()
      return context.state === 'running'
    } catch (_) { return false }
  }

  function play () {
    if (!context || context.state !== 'running') return false
    try {
      const start = context.currentTime
      ;[660, 880].forEach((frequency, index) => {
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        const at = start + index * 0.17
        oscillator.type = 'sine'
        oscillator.frequency.setValueAtTime(frequency, at)
        gain.gain.setValueAtTime(0, at)
        gain.gain.linearRampToValueAtTime(0.12, at + 0.015)
        gain.gain.exponentialRampToValueAtTime(0.001, at + 0.15)
        oscillator.connect(gain)
        gain.connect(context.destination)
        oscillator.onended = () => { oscillator.disconnect(); gain.disconnect() }
        oscillator.start(at)
        oscillator.stop(at + 0.16)
      })
      return true
    } catch (_) { return false }
  }

  const onGesture = () => { if (enabled) return unlock() }
  const onStorage = event => {
    if (event.key !== `${prefix}.enabled` && event.key !== null) return
    const next = read(`${prefix}.enabled`) === 'true'
    if (enabled === next) return
    enabled = next
    latestId = null
    publish()
  }

  return {
    get enabled () { return enabled },
    subscribe (listener) {
      listeners.add(listener)
      listener(enabled)
      return () => listeners.delete(listener)
    },
    setEnabled (value) {
      enabled = Boolean(value)
      latestId = null
      write(`${prefix}.enabled`, enabled)
      publish()
    },
    unlock,
    async preview () { return await unlock() && play() },
    async observe (value) {
      if (value === null || value === undefined) return false
      const id = Number(value)
      if (!Number.isSafeInteger(id) || id < 0) return false
      const previous = latestId
      latestId = Math.max(latestId || 0, id)
      // Seed silently after login, refresh or enabling sound. Never replay history.
      if (previous === null || id <= previous || !enabled) return false
      const notify = () => {
        if (!enabled || Number(read(`${prefix}.played`) || 0) >= id) return false
        const now = Date.now()
        if (now - lastPlayedAt < 5000) {
          write(`${prefix}.played`, id)
          return false
        }
        if (!play()) return false
        lastPlayedAt = now
        write(`${prefix}.played`, id)
        return true
      }
      try {
        // Coordinate tabs without sending notification contents between them.
        if (env.navigator?.locks?.request) return await env.navigator.locks.request(prefix, notify)
        return notify()
      } catch (_) { return false }
    },
    start () {
      references += 1
      if (references !== 1) return
      env.document?.addEventListener('pointerdown', onGesture, true)
      env.document?.addEventListener('keydown', onGesture, true)
      env.addEventListener?.('storage', onStorage)
    },
    stop () {
      references = Math.max(0, references - 1)
      if (references) return
      env.document?.removeEventListener('pointerdown', onGesture, true)
      env.document?.removeEventListener('keydown', onGesture, true)
      env.removeEventListener?.('storage', onStorage)
      latestId = null
      if (context) {
        context.close().catch(() => {})
        context = null
      }
    }
  }
}

export function getIndicatorSignalSound (userId) {
  if (!userId) return null
  const key = String(userId)
  if (!controllers.has(key)) controllers.set(key, createIndicatorSignalSound(key))
  return controllers.get(key)
}
