export function createQuoteEventParser (onRows) {
  let buffer = ''
  return chunk => {
    buffer += chunk
    if (buffer.length > 1024 * 1024) throw new Error('Quote stream frame too large')
    let match
    while ((match = /\r?\n\r?\n/.exec(buffer))) {
      const frame = buffer.slice(0, match.index)
      buffer = buffer.slice(match.index + match[0].length)
      const data = frame.split(/\r?\n/).filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n')
      if (!data) continue
      const rows = JSON.parse(data)
      if (Array.isArray(rows)) onRows(rows)
    }
  }
}

function timestamp (value) {
  const ms = Number(value)
  return Number.isFinite(ms) && ms > 0 ? ms : 0
}

function isFreshStream (row, now) {
  if (row.source !== 'public_websocket' || row.stale) return false
  const received = timestamp(row.received_at_ms)
  const event = timestamp(row.event_at_ms) || received
  return now - Math.min(received, event) < 15000
}

function canReplace (previous, row, now) {
  if (!previous) return true
  const event = timestamp(row.event_at_ms)
  const priorEvent = timestamp(previous.event_at_ms)
  if (event && priorEvent && event !== priorEvent) return event > priorEvent
  const received = timestamp(row.received_at_ms)
  if (received && received < timestamp(previous.received_at_ms)) return false
  return row.source === 'public_websocket' || !isFreshStream(previous, now)
}

export function mergeQuoteRows (current, rows, now = Date.now()) {
  const merged = { ...current }
  for (const row of rows) {
    if (!row || !Number.isFinite(Number(row.price)) || Number(row.price) <= 0) continue
    const key = String(row.asset_id || `${row.market}:${row.symbol}`)
    if (canReplace(merged[key], row, now)) {
      merged[key] = { ...row, received_at_ms: timestamp(row.received_at_ms) || now }
    }
  }
  return merged
}

export function startWatchlistQuoteStream ({ url, headers, snapshot, onQuotes, subscribe, expectedCount = 1, initialRows = [], fetchImpl = fetch, doc = document }) {
  let live
  let coldStart
  let stopped = false
  let controller
  let reconnect
  let watchdog
  let fallbackTimer
  let fallbackGeneration
  let generation = 0
  let lastQuote = 0
  let backoff = 500
  let current = mergeQuoteRows({}, initialRows)
  const publish = rows => {
    current = mergeQuoteRows(current, rows)
    onQuotes(Object.values(current))
  }
  const fallback = async () => {
    if (stopped || doc.hidden || fallbackGeneration === generation) return
    const version = generation
    fallbackGeneration = version
    try {
      const rows = await snapshot()
      if (!stopped && version === generation) publish(rows)
    } catch (_) { /* Keep the last snapshot during a temporary outage. */ } finally {
      if (fallbackGeneration === version) fallbackGeneration = undefined
    }
  }
  const clearWatchdog = () => {
    if (watchdog !== undefined) clearTimeout(watchdog)
    watchdog = undefined
  }
  const connect = async () => {
    reconnect = undefined
    if (stopped || doc.hidden) return
    const version = generation
    const session = new AbortController()
    controller = session
    let reader
    let reconnectAfter = 500
    const alive = () => !stopped && version === generation && !doc.hidden
    const touch = () => {
      clearWatchdog()
      watchdog = setTimeout(() => {
        watchdog = undefined
        session.abort()
      }, 35000)
    }
    try {
      touch()
      const response = await fetchImpl(url(), { headers: { Accept: 'text/event-stream', ...headers() }, signal: session.signal, credentials: 'include' })
      if (!response.ok || !response.body || !response.headers.get('content-type')?.includes('text/event-stream')) throw new Error('Quote stream unavailable')
      reconnectAfter = Math.max(500, Math.min(10000, Number(response.headers.get('X-Quote-Reconnect-Ms')) || 500))
      reader = response.body.getReader()
      const decoder = new TextDecoder()
      const parse = createQuoteEventParser(rows => {
        if (!alive()) return
        if (rows.some(row => row && !row.stale && Number.isFinite(Number(row.price)) && Number(row.price) > 0)) lastQuote = Date.now()
        backoff = 500
        publish(rows)
      })
      while (alive()) {
        const { value, done } = await reader.read()
        if (done || !alive() || session.signal.aborted) break
        touch()
        parse(decoder.decode(value, { stream: true }))
      }
    } catch (_) {
      if (alive()) { fallback().catch(error => console.warn('Watchlist snapshot failed', error)); backoff = Math.min(10000, backoff * 2) }
    } finally {
      if (reader) { try { await reader.cancel() } catch (_) {} }
      if (controller === session) {
        clearWatchdog()
        controller = undefined
      }
      if (alive()) reconnect = setTimeout(connect, Math.max(reconnectAfter, backoff))
    }
  }
  const pause = () => {
    generation++
    lastQuote = 0
    live?.disconnect()
    live = undefined
    clearTimeout(coldStart)
    controller?.abort()
    controller = undefined
    if (reconnect !== undefined) clearTimeout(reconnect)
    reconnect = undefined
    clearWatchdog()
    if (fallbackTimer !== undefined) clearInterval(fallbackTimer)
    fallbackTimer = undefined
  }
  const resume = () => {
    pause()
    if (stopped || doc.hidden) return
    if (subscribe) {
      const version = generation
      let lastRecovery = -Infinity
      const recover = () => {
        const now = Date.now()
        if (version !== generation || stopped || doc.hidden || now - lastRecovery < 5000) return
        if (lastQuote && now - lastQuote <= 15000) return
        lastRecovery = now
        return fallback()
      }
      coldStart = setTimeout(recover, 2000 + Math.random() * 1000)
      live = subscribe(rows => {
        if (version !== generation || stopped || doc.hidden) return
        const available = rows.filter(row => row && (!row.stale || row.snapshot_only === true) &&
          Number.isFinite(Number(row.price)) && Number(row.price) > 0)
        lastQuote = available.length >= expectedCount ? Date.now() : 0
        if (lastQuote) clearTimeout(coldStart)
        publish(rows)
      }, recover)
      fallbackTimer = setInterval(recover, 10000)
      return
    }
    fallback().catch(error => console.warn('Watchlist snapshot failed', error))
    connect().catch(error => console.warn('Watchlist stream failed', error))
    fallbackTimer = setInterval(() => { if (Date.now() - lastQuote > 15000) return fallback() }, 10000)
  }
  const visibility = () => { if (doc.hidden) pause(); else resume() }
  doc.addEventListener('visibilitychange', visibility)
  resume()
  return () => { stopped = true; pause(); doc.removeEventListener('visibilitychange', visibility) }
}
