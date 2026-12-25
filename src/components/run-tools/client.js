import http from '@/utils/request'

export function shareLink (token) {
  return window.location.origin + window.location.pathname + '#' + '/run/share/' + encodeURIComponent(token)
}

export async function callRun (url, method = 'get', data) {
  const result = await http({ url: '/api/' + url, method, data })
  if (!result || result.code !== 1) throw new Error('requestFailed')
  return result.data
}

export function isForthrightPaper (a) {
  return a.exchange_id === 'forthright' && a.environment === 'sandbox' &&
    String(a.gateway || '').replace(/\/$/, '') === 'https://test-openapi-gw.techfx88.com'
}

export async function paperAccounts () {
  try {
    const { items } = await callRun('credentials/list')
    return items.filter(a => {
      if (!Number.isSafeInteger(Number(a.id)) || Number(a.id) <= 0) return false
      if (a.exchange_id === 'alpaca') return a.environment === 'demo'
      return isForthrightPaper(a)
    }).map(a => a.exchange_id + ':' + Number(a.id))
  } catch {
    return []
  }
}

export function isPaperRun (strategy, accountIds) {
  const exchange = strategy?.exchange_config || {}
  const config = strategy?.trading_config || {}
  return (strategy?.execution_mode || config.execution_mode) === 'live' &&
    accountIds.includes((exchange.exchange_id || config.exchange_id) + ':' + Number(exchange.credential_id || config.credential_id))
}
