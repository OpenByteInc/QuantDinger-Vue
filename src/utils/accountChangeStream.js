// Notifications only trigger reads; order submission never enters this controller.
export function startAccountChangeStream ({ context, url, headers, refresh, busy = () => false, fetchImpl = fetch, doc = document, schedule = setTimeout, cancel = clearTimeout, now = Date.now }) {
  let stopped = false; let key = ''; let descriptor = null; let revision; let dirty = false; let running = false
  let controller; let reader; let retryAt = 0; let lastRefresh = 0; let changedAt = 0; let backoff = 5000; let timer
  let generation = 0
  const watchdogs = new Set()
  const disconnect = () => { generation++; controller?.abort(); controller = null; watchdogs.forEach(cancel); watchdogs.clear() }
  const connect = async () => {
    const session = new AbortController(); const version = generation
    controller = session
    let streamReader, watchdog
    const alive = () => !stopped && !doc.hidden && version === generation
    const touch = () => { cancel(watchdog); watchdogs.delete(watchdog); watchdog = schedule(() => session.abort(), 35000); watchdogs.add(watchdog) }
    try {
      touch()
      const response = await fetchImpl(url(descriptor), { headers: { Accept: 'text/event-stream', ...headers() }, signal: session.signal, credentials: 'include' })
      if (!alive()) return
      if ([401, 403, 404].includes(response.status)) { retryAt = Infinity; return }
      if (!response.ok || !response.body || !response.headers.get('content-type')?.includes('text/event-stream')) throw new Error('Account stream unavailable')
      const delay = Math.max(1000, Math.min(60000, Number(response.headers.get('X-Account-Reconnect-Ms')) || 5000))
      streamReader = response.body.getReader(); reader = streamReader
      const decoder = new TextDecoder()
      let buffer = ''
      while (alive()) {
        const { value, done } = await streamReader.read()
        if (done || !alive()) break
        touch(); buffer += decoder.decode(value, { stream: true })
        if (buffer.length > 65536) throw new Error('Account stream frame too large')
        let match
        while ((match = /\r?\n\r?\n/.exec(buffer))) {
          const frame = buffer.slice(0, match.index); buffer = buffer.slice(match.index + match[0].length)
          const data = frame.split(/\r?\n/).filter(line => line.startsWith('data:')).map(line => line.slice(5)).join('\n')
          if (!data || !alive()) continue
          const item = JSON.parse(data)
          if (typeof item.revision !== 'string') continue
          if (item.revision !== revision && (revision !== undefined || item.revision)) {
            if (!dirty) changedAt = now()
            dirty = true
          }
          revision = item.revision
        }
      }
      if (alive()) { backoff = 5000; retryAt = now() + delay }
    } catch (_) {
      if (alive()) { retryAt = now() + backoff; backoff = Math.min(60000, backoff * 2) }
    } finally {
      cancel(watchdog)
      watchdogs.delete(watchdog)
      if (streamReader) { try { await streamReader.cancel() } catch (_) {} }
      if (reader === streamReader) reader = null
      if (controller === session) controller = null
    }
  }
  const tick = () => {
    if (stopped) return
    const next = context()
    const nextKey = next?.credentialId ? JSON.stringify(next) : ''
    if (nextKey !== key) {
      disconnect(); key = nextKey; descriptor = next; revision = undefined
      dirty = false; retryAt = 0; lastRefresh = 0; backoff = 5000
    }
    if (doc.hidden || !key) {
      if (controller) disconnect()
    } else {
      if (!controller && now() >= retryAt) connect().catch(() => {})
      if (dirty && !running && !busy() && now() - changedAt >= 750 && now() - lastRefresh >= 5000) {
        dirty = false; running = true; lastRefresh = now()
        Promise.resolve().then(refresh).catch(() => {}).finally(() => { running = false })
      }
    }
    timer = schedule(tick, 500)
  }
  const visibility = () => {
    if (doc.hidden) disconnect()
    else { retryAt = 0; cancel(timer); tick() }
  }
  doc.addEventListener('visibilitychange', visibility)
  tick()
  return () => {
    stopped = true; disconnect(); cancel(timer)
    if (reader) reader.cancel().catch(() => {})
    doc.removeEventListener('visibilitychange', visibility)
  }
}
