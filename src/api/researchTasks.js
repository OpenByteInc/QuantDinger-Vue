import request from '@/utils/request'

const base = '/api/ai/research-tasks'
export const listResearchTasks = () => request({ url: base, method: 'get' })
export const getResearchTask = id => request({ url: `${base}/${id}`, method: 'get' })
export const startResearchTask = (data, key) => request({ url: base, method: 'post', data, headers: { 'Idempotency-Key': key } })
export const cancelResearchTask = id => request({ url: `${base}/${id}/cancel`, method: 'post' })
export function approveResearchTask (id, token) {
  return request({ url: `${base}/${id}/approve`, method: 'post', data: { approval_token: token } })
}
