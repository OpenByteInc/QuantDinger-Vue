import request from '@/utils/request'
export const pages = { title: '/portfolio', research: '/ai-asset-analysis', chart: '/indicator-ide', strategy: '/strategy-center', manage: '/broker-accounts' }
export const mobile = false
export const query = data => request({ url: '/api/portfolio/overview', params: { journalPaging: 1 }, data, method: data ? 'post' : 'get', timeout: 100000 })
export const queryJournal = (scope, before) => request({
  url: '/api/portfolio/overview/journal',
  method: 'get',
  params: before ? { scope, before } : { scope }
})

export const queryFills = (scope, account) => request({
  url: '/api/portfolio/overview/fills',
  method: 'get',
  params: { scope, account },
  timeout: 30000
})
