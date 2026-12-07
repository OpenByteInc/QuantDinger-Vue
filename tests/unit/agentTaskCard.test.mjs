import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
import compiler from 'vue-template-compiler'
import { mergeAiUsage, messageAiUsage } from '../../src/utils/aiUsageDisplay.js'

const source = readFileSync(new URL('../../src/views/ai-analysis/components/AgentTaskCard.vue', import.meta.url), 'utf8')
const parsed = compiler.parseComponent(source)
function component (mocks = {}) {
  const ctx = { AiUsageReceipt: {}, setTimeout: () => 1, clearTimeout: () => {}, ...mocks }
  vm.createContext(ctx)
  vm.runInContext(parsed.script.content.replace(/^import .*$/gm, '').replace('export default', 'var result ='), ctx)
  return ctx.result
}

test('main chat renders tool tasks without a separate research navigation', () => {
  assert.deepEqual(compiler.compile(parsed.template.content).errors, [])
  const main = readFileSync(new URL('../../src/views/ai-analysis/components/CopilotWorkbench.vue', import.meta.url), 'utf8')
  assert.match(main, /<AgentTaskCard/)
  assert.doesNotMatch(main, /<research-tasks|strategyResearchVisible/)
  assert.match(main, /item\.type === 'agent_task'/)
})

test('persisted progress updates the existing assistant answer', async () => {
  const options = component({ getResearchTask: async () => ({ code: 1, data: { status: 'completed', state: { answer: 'Measured result' } } }) })
  const received = []
  const ctx = { ...options.data(), taskId: 'task', $emit: (...event) => received.push(event) }
  Object.defineProperty(ctx, 'state', { get: () => ctx.task.state })
  await options.methods.refresh.call(ctx)
  assert.deepEqual(received[0], ['answer', 'Measured result'])
})

test('late poll cannot update another conversation', async () => {
  let finish
  const options = component({ getResearchTask: () => new Promise(resolve => { finish = resolve }) })
  const ctx = { ...options.data(), taskId: 'old' }
  const pending = options.methods.refresh.call(ctx)
  ctx.sequence++
  finish({ code: 1, data: { status: 'completed', state: {} } })
  await pending
  assert.equal(ctx.task, null)
})

test('failed polling clears progress text, including restored historical tasks', async () => {
  const options = component({ getResearchTask: async () => ({ code: 1, data: { status: 'attention', state: { answer: 'Checking records', failure: { code: 'step_failed' } } } }) })
  const received = []
  const ctx = { ...options.data(), taskId: 'task', $emit: (...event) => received.push(event) }
  Object.defineProperty(ctx, 'state', { get: () => ctx.task.state })
  await options.methods.refresh.call(ctx)
  assert.deepEqual(received[0], ['answer', ''])
  const main = readFileSync(new URL('../../src/views/ai-analysis/components/CopilotWorkbench.vue', import.meta.url), 'utf8')
  assert.match(main, /typeof answer !== 'string'/)
  assert.match(main, /message\.meta === 'platform_agent'.*return \[\]/)
})

test('approval captures the displayed proposal token, never auto-approves on mount', async () => {
  const sent = []
  const options = component({ approveResearchTask: async (...args) => sent.push(args) })
  await options.methods.approve.call({ state: { approval_token: 'shown-plan' }, act: operation => operation('task') })
  assert.deepEqual(sent[0], ['task', 'shown-plan'])
  assert.doesNotMatch(String(options.mounted), /approve/)
})

test('execution details start collapsed, approval stays visible and usage has one owner', () => {
  assert.equal(component().data().expanded, false)
  assert.match(parsed.template.content, /v-if="expanded && state.events/)
  assert.match(parsed.template.content, /v-if="awaitingApproval && state.proposal"/)
  assert.doesNotMatch(parsed.template.content, /ai-usage-receipt/)
  assert.match(parsed.template.content, /:aria-expanded="expanded"/)
})

test('routing and worker usage merge once, including partial usage', () => {
  const route = { attempt_ids: ['route'], total_tokens: 100, known_tokens: 100, charged_credits: '1.25', calls: 1, usage_complete: true }
  const worker = { ...route, attempt_ids: ['worker'], charged_credits: '2.75' }
  const combined = mergeAiUsage(route, worker)
  assert.equal(combined.charged_credits, '4')
  assert.equal(combined.total_tokens, 200)
  assert.equal(messageAiUsage({ ai_usage: route, taskAiUsage: combined }), combined)
  const incomplete = mergeAiUsage(route, { ...worker, total_tokens: null, usage_complete: false, pending: true })
  assert.equal(incomplete.total_tokens, null)
  assert.equal(incomplete.known_tokens, 200)
  assert.equal(incomplete.pending, true)
})

test('both chat transports forward the server routing ticket', () => {
  const main = readFileSync(new URL('../../src/views/ai-analysis/components/CopilotWorkbench.vue', import.meta.url), 'utf8')
  assert.equal((main.match(/routing_ticket: chatContext/g) || []).length, 2)
  assert.match(main, /session_id: this.sessionId,[\s\S]*?model: this.aiSelectedModel/)
})

test('legacy completed tasks with failed steps show partial status', () => {
  const options = component()
  const ctx = { task: { status: 'completed' }, state: { events: [{ status: 'completed' }, { status: 'failed' }] } }
  ctx.hasFailedSteps = options.computed.hasFailedSteps.call(ctx)
  assert.equal(options.computed.displayStatus.call(ctx), 'partialStatus')
  assert.match(parsed.template.content, /state.error \|\| hasFailedSteps/)
})

test('settled tasks refresh the balance once, not on every poll', async () => {
  const data = { status: 'completed', state: {}, ai_usage: { charged_credits: '12', pending: false } }
  const options = component({ getResearchTask: async () => ({ code: 1, data }) })
  const events = []
  const ctx = { ...options.data(), taskId: 'task', $emit: (...args) => events.push(args) }
  Object.defineProperty(ctx, 'state', { get: () => ctx.task.state })
  for (let n = 0; n < 2; n++) await options.methods.refresh.call(ctx)
  assert.equal(events.filter(event => event[0] === 'settled').length, 1)
  data.ai_usage.pending = true
  data.ai_usage.charged_credits = '14'
  await options.methods.refresh.call(ctx)
  assert.equal(events.filter(event => event[0] === 'settled').length, 1)
  data.ai_usage.pending = false
  await options.methods.refresh.call(ctx)
  assert.equal(events.filter(event => event[0] === 'settled').length, 2)
  const main = readFileSync(new URL('../../src/views/ai-analysis/components/CopilotWorkbench.vue', import.meta.url), 'utf8')
  assert.match(main, /@settled="loadBilling"/)
})
