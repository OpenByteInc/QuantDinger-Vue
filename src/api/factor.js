import request, { AI_GENERATE_TIMEOUT } from '@/utils/request'

export function generateCustomFactor (data) {
  return request({ url: '/api/factors/custom/generate', method: 'post', data, timeout: AI_GENERATE_TIMEOUT })
}

export function getFactorCatalog (params = {}) {
  return request({ url: '/api/factors', method: 'get', params })
}

export function runFactorResearch (data) {
  return request({ url: '/api/factors/research', method: 'post', data })
}

export function validateCustomFactor (data) {
  return request({ url: '/api/factors/custom/validate', method: 'post', data })
}

export function createCustomFactor (data) {
  return request({ url: '/api/factors/custom', method: 'post', data })
}

export function archiveCustomFactor (id) {
  return request({ url: `/api/factors/custom/${id}`, method: 'delete' })
}

export function getMarketFundamentals (market, params) {
  return request({ url: `/api/factors/fundamentals/market/${market}`, method: 'get', params })
}
export function syncMarketFundamentals (market, data) {
  return request({ url: `/api/factors/fundamentals/market/${market}/sync`, method: 'post', data })
}
export function scheduleMarketFundamentals (market, data) {
  return request({ url: `/api/factors/fundamentals/market/${market}/schedule`, method: 'post', data })
}
export function cancelMarketFundamentals (market) {
  return request({ url: `/api/factors/fundamentals/market/${market}/cancel`, method: 'post' })
}
