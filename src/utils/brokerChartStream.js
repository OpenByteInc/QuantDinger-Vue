export function validChartBar (bar) {
  if (!bar || !['timestamp', 'open', 'high', 'low', 'close', 'volume'].every(key => Number.isFinite(bar[key]))) return false
  return Number.isSafeInteger(bar.timestamp) && bar.timestamp > 0 && bar.volume >= 0 && bar.low > 0 &&
    bar.low <= Math.min(bar.open, bar.close) && bar.high >= Math.max(bar.open, bar.close) &&
    Number.isInteger(bar.precision) && bar.precision >= 0 && bar.precision <= 10
}

export function chartSocketUrl (base) {
  const url = new URL('/api/indicator/chart-stream', base || window.location.origin)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return url.href
}

export function subscribeChart ({ base, ticket, onBar, onQuotes, onQuiet, quietMs = 15000 }) {
  let socket, retry, renew, watchdog
  let stopped = false
  let epoch = 0
  let backoff = 1000

  function pause () {
    epoch++
    clearTimeout(retry)
    clearTimeout(renew)
    clearTimeout(watchdog)
    if (socket) {
      socket.onclose = socket.onerror = socket.onmessage = socket.onopen = null
      socket.close()
      socket = null
    }
  }

  function reconnect () {
    pause()
    if (stopped || document.hidden) return
    onQuiet()
    retry = setTimeout(connect, backoff + Math.random() * 750)
    backoff = Math.min(backoff * 2, 30000)
  }

  function armWatchdog () {
    clearTimeout(watchdog)
    watchdog = setTimeout(onQuiet, quietMs)
  }

  async function refresh (id) {
    try {
      const grant = await ticket()
      if (id !== epoch) return
      if (!grant) {
        if (onQuotes) backoff = 30000
        return reconnect()
      }
      socket.send(grant)
      renew = setTimeout(() => refresh(id), 35000 + Math.random() * 7000)
    } catch {
      if (id === epoch) reconnect()
    }
  }

  function connect () {
    if (stopped || document.hidden) return
    const id = ++epoch
    try {
      socket = new WebSocket(chartSocketUrl(base))
      socket.onopen = () => refresh(id)
      socket.onclose = socket.onerror = reconnect
      socket.onmessage = ({ data }) => {
        if (id !== epoch || document.hidden) return
        let bar
        try { bar = JSON.parse(data) } catch { return }
        if (onQuotes) {
          if (!Array.isArray(bar) || bar.length > 500) return
          if (bar.length) {
            backoff = 1000
            armWatchdog()
            onQuotes(bar)
          }
          return
        }
        if (!validChartBar(bar)) return
        backoff = 1000
        armWatchdog()
        onBar(bar)
      }
      armWatchdog()
    } catch { reconnect() }
  }

  function visibility () {
    pause()
    if (!document.hidden) connect()
  }
  document.addEventListener('visibilitychange', visibility)
  connect()
  return {
    disconnect () {
      stopped = true
      document.removeEventListener('visibilitychange', visibility)
      pause()
    }
  }
}
