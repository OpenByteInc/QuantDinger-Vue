export function startVisiblePolling (refresh, { interval = 15000, enabled = () => true, page = document, schedule = setTimeout, cancel = clearTimeout } = {}) {
  let stopped = false
  let running = false
  let timer
  function scheduleNext () {
    if (!stopped && !page.hidden && !running) timer = schedule(tick, interval)
  }
  async function tick () {
    timer = undefined
    if (stopped || running) return
    running = true
    try { if (!page.hidden && enabled()) await refresh() } catch (_) {
      // The owning view reports read failures and retains its last snapshot.
    } finally {
      running = false
      scheduleNext()
    }
  }
  function resume () {
    cancel(timer)
    timer = undefined
    if (!page.hidden) return tick()
  }
  page.addEventListener('visibilitychange', resume)
  scheduleNext()
  const stop = () => { stopped = true; cancel(timer); page.removeEventListener('visibilitychange', resume) }
  stop.reset = () => { cancel(timer); scheduleNext() }
  return stop
}
