export function strategySaveError (code, deployment, translate) {
  if (!/^(?:strategyV2|brokerAccounts|market|runTools)\.[\w.]+$/.test(code || '')) return ''
  const key = {
    'strategyV2.generationInvalid': 'strategyV2.saveFailed',
    'strategyV2.universeHistoryUnavailable': 'strategyV2.deploymentHistoryUnavailable'
  }[code] || code
  const message = translate(key)
  const reason = !message || message === key ? translate('strategyV2.saveFailed') : message
  if (!deployment) return reason

  const { symbol, universe, exchange_id: exchange, market_type: type } = deployment
  const product = type === 'spot' || type === 'swap' ? translate(`strategyV2.${type}`) : ''
  const venue = typeof exchange === 'string' ? exchange.toUpperCase() : ''
  const context = [symbol || universe, venue, product].filter(Boolean).join(' · ')
  return context ? `${context} — ${reason}` : reason
}
