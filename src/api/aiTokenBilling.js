import request from '@/utils/request'

const root = '/api/settings/ai-token-billing'
export const loadTokenBilling = () => request({ url: root, method: 'get' })
export const saveTokenBilling = data => request({ url: root, method: 'put', data })
export const importTokenChannels = () => request({ url: `${root}/import`, method: 'get' })
export const discoverTokenModels = (channelId, pricing, draft) => request({ url: `${root}/discover`, method: 'post', data: { channel_id: channelId, pricing, draft } })
export const recommendTokenRates = data => request({ url: `${root}/recommend`, method: 'post', data })
export const loadTokenUsage = (params = {}) => request({ url: `${root}/usage`, method: 'get', params })
export const reconcileTokenUsage = () => request({ url: `${root}/reconcile`, method: 'post' })
export const loadPersonalTokenUsage = (params = {}) => request({ url: '/api/billing/ai-usage', method: 'get', params })
export const loadPersonalAiModels = () => request({ url: '/api/billing/ai-models', method: 'get' })
