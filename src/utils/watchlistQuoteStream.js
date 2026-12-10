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

export function mergeQuoteRows (current, rows, now = Date.now()) {
  const merged = { ...current }
  for (const row of rows) {
    if (!row || !Number.isFinite(Number(row.price)) || Number(row.price) <= 0) continue
    const key = String(row.asset_id || `${row.market}:${row.symbol}`)
    const previous = merged[key]
    const stamp = Number(row.received_at_ms || 0)
    const previousStamp = Number(previous?.received_at_ms || 0)
    if (previous && stamp > 0 && stamp < previousStamp) continue
    if (previous?.source === 'public_websocket' && !previous.stale && row.source !== 'public_websocket' && now - previousStamp < 15000) continue
    merged[key] = { ...row, received_at_ms: stamp || now }
  }
  return merged
}

export function startWatchlistQuoteStream ({ url, headers, snapshot, onQuotes, initialRows = [], fetchImpl = fetch, doc = document }) {
  let stopped = false
  let controller
  let reconnect
  let watchdog
  let fallbackTimer
  let fallbackBusy = false
  let generation = 0
  let lastQuote = 0
  let backoff = 500
  let current = mergeQuoteRows({}, initialRows)
  const publish = rows => {
    current = mergeQuoteRows(current, rows)
    onQuotes(Object.values(current))
  }
  const fallback = async () => {
    if (stopped || doc.hidden || fallbackBusy) return
    fallbackBusy = true
    const version = generation
    try {
      const rows = await snapshot()
      if (!stopped && version === generation) publish(rows)
    } catch (_) { /* Keep the last snapshot during a temporary outage. */ } finally { fallbackBusy = false }
  }
  const connect = async () => {
    if (stopped || doc.hidden) return
    const version = generation
    const session = new AbortController()
    controller = session
    let reader
    let reconnectAfter = 500
    const alive = () => !stopped && version === generation && !doc.hidden
    const touch = () => { if (alive()) { clearTimeout(watchdog); watchdog = setTimeout(() => session.abort(), 35000) } }
    try {
      touch()
      const response = await fetchImpl(url(), { headers: { Accept: 'text/event-stream', ...headers() }, signal: session.signal, credentials: 'include' })
      if (!response.ok || !response.body || !response.headers.get('content-type')?.includes('text/event-stream')) throw new Error('Quote stream unavailable')
      reconnectAfter = Math.max(500, Math.min(10000, Number(response.headers.get('X-Quote-Reconnect-Ms')) || 500))
      reader = response.body.getReader()
      const decoder = new TextDecoder()
      const parse = createQuoteEventParser(rows => {
        if (!alive()) return
        if (rows.length) lastQuote = Date.now()
        backoff = 500
        publish(rows)
      })
      while (alive()) {
        const { value, done } = await reader.read()
        if (done) break
        touch()
        parse(decoder.decode(value, { stream: true }))
      }
    } catch (_) {
      if (alive()) { fallback().catch(error => console.warn('Watchlist snapshot failed', error)); backoff = Math.min(10000, backoff * 2) }
    } finally {
      if (reader) { try { await reader.cancel() } catch (_) {} }
      if (controller === session) clearTimeout(watchdog)
      if (alive()) reconnect = setTimeout(connect, Math.max(reconnectAfter, backoff))
    }
  }
  const pause = () => {
    generation++
    controller?.abort()
    clearTimeout(reconnect)
    clearTimeout(watchdog)
    clearInterval(fallbackTimer)
  }
  const resume = () => {
    pause()
    if (stopped || doc.hidden) return
    fallback().catch(error => console.warn('Watchlist snapshot failed', error))
    connect().catch(error => console.warn('Watchlist stream failed', error))
    fallbackTimer = setInterval(() => { if (Date.now() - lastQuote > 15000) return fallback() }, 10000)
  }
  const visibility = () => { if (doc.hidden) pause(); else resume() }
  doc.addEventListener('visibilitychange', visibility)
  resume()
  return () => { stopped = true; pause(); doc.removeEventListener('visibilitychange', visibility) }
}
