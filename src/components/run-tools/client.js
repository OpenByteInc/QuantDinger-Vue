import http from '@/utils/request'
import { strategyCredentialId, strategyExchangeId, strategyExecutionMode } from '@/utils/strategyRuntime'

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
    const data = await callRun('credentials/list')
    const items = Array.isArray(data) ? data : data?.items
    if (!Array.isArray(items)) return null
    const modes = new Map()
    for (const account of items) {
      const id = Number(account?.id)
      if (!Number.isSafeInteger(id) || id <= 0 || !account.environment) continue
      const paper = account.exchange_id === 'alpaca' ? account.environment === 'demo' : isForthrightPaper(account)
      modes.set(account.exchange_id + ':' + id, paper)
    }
    return modes
  } catch {
    return null
  }
}

export function isPaperRun (strategy, modes) {
  if (strategyExecutionMode(strategy) !== 'live') return false
  const exchange = strategyExchangeId(strategy)
  if (!['alpaca', 'forthright'].includes(exchange)) return false
  const id = strategyCredentialId(strategy)
  if (!modes || !Number.isSafeInteger(id) || id <= 0) return null
  return modes.get(exchange + ':' + id) ?? null
}
