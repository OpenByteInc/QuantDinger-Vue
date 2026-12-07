import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import axios from 'axios'

const api = fs.readFileSync(new URL('../../src/api/market.js', import.meta.url), 'utf8')
const requestSource = fs.readFileSync(new URL('../../src/utils/request.js', import.meta.url), 'utf8')
const timeout = Number(requestSource.match(/export const AI_INTENT_TIMEOUT = (\d+)/)[1])
const method = api.match(/export function classifyAgentIntent \(parameter\) \{([\s\S]*?)\n\}/)[1]

test('the observed 44-second intent response survives the client deadline without retries', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let calls = 0
  const request = axios.create({ timeout: 30000, adapter: config => new Promise((resolve, reject) => {
    calls++
    const deadline = setTimeout(() => reject(Object.assign(new Error('timeout'), { code: 'ECONNABORTED' })), config.timeout)
    setTimeout(() => {
      clearTimeout(deadline)
      resolve({ status: 200, data: { code: 1, data: { routing_ticket: 'verified' } }, config })
    }, 44000)
  }) })
  const classify = new Function('request', 'marketApi', 'AI_INTENT_TIMEOUT', `return function(parameter) {${method}}`)(request, { AgentIntent: '/api/ai/agent/intent' }, timeout)
  const pending = classify({ message: 'Analyze the selected symbol' })
  t.mock.timers.tick(44000)
  const response = await pending
  assert.equal(response.data.data.routing_ticket, 'verified')
  assert.equal(calls, 1)
  assert.equal(request.defaults.timeout, 30000)
  assert.equal(timeout, 90000)
})
