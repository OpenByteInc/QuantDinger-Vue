const delay = milliseconds => new Promise(resolve => window.setTimeout(resolve, milliseconds))

export async function waitForStrategyCommand (
  fetchStatus,
  { timeoutMs = 60000, intervalMs = 1000, sleep = delay, now = () => Date.now() } = {}
) {
  const deadline = now() + timeoutMs
  while (now() < deadline) {
    const response = await fetchStatus()
    const data = (response && response.data) || {}
    if (String(data.status || '') !== 'stopping') return response
    await sleep(intervalMs)
  }
  return null
}

export function strategyStartError (reason, translate) {
  const fallback = translate('trading-assistant.messages.startFailed')
  if (!reason || reason === 'strategyV2.startFailed') return fallback
  if (!String(reason).startsWith('strategyV2.')) return reason
  const translated = translate(reason)
  return translated === reason ? fallback : translated
}
