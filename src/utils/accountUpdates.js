import storage from 'store'
import { ACCESS_TOKEN } from '@/store/mutation-types'
import { startAccountChangeStream } from './accountChangeStream'

export function startAccountUpdates (options) {
  return startAccountChangeStream({
    ...options,
    url: ({ credentialId, symbol }) => `/api/quick-trade/account-events?${new URLSearchParams({ credential_id: credentialId, symbol: symbol || '' })}`,
    headers: () => {
      const stored = storage.get(ACCESS_TOKEN)
      const token = typeof stored === 'string' ? stored : stored?.token || stored?.value
      return token ? { Authorization: `Bearer ${token}` } : {}
    }
  })
}
