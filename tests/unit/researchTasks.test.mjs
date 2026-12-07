import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
import compiler from 'vue-template-compiler'
import messages from '../../src/locales/lang/research-tasks.js'

const source = readFileSync(new URL('../../src/views/ai-analysis/components/ResearchTasks.vue', import.meta.url), 'utf8')
const component = compiler.parseComponent(source)
test('routing failures disclose possible model usage without claiming no AI call', () => {
  assert.match(messages['en-US']['researchTask.routingUnavailable'], /may incur usage/)
  assert.doesNotMatch(messages['en-US']['researchTask.routingUnavailable'], /No further AI call/)
  assert.match(messages['zh-CN']['researchTask.routingUnavailable'], /模型调用可能产生用量/)
})
function options (overrides = {}) {
  const context = { AiComposer: {}, AiModelSelect: {}, AiUsageReceipt: {}, setTimeout: () => 1, clearTimeout: () => {}, crypto: { randomUUID: () => 'stable-request-key' }, ...overrides }
  vm.createContext(context)
  vm.runInContext(component.script.content.replace(/^import .*$/gm, '').replace('export default', 'var component ='), context)
  return context.component
}

test('research task template compiles and preserves the shared composer', () => {
  assert.deepEqual(compiler.compile(component.template.content).errors, [])
  assert.match(source, /<ai-composer/)
  assert.match(source, /renderSafeMarkdown\(reviewAnswer\(text\).text\)/)
  assert.match(source, /body.dark .research-tasks/)
  for (const match of source.matchAll(/researchTask\.([A-Za-z_]+)['"]/g)) {
    assert.ok(messages['zh-CN']['researchTask.' + match[1]], match[1])
    assert.ok(messages['en-US']['researchTask.' + match[1]], match[1])
  }
})

test('ambiguous POST retries retain the same idempotency key', async () => {
  const keys = []
  const component = options({ startResearchTask: async (_, key) => { keys.push(key); throw new Error('network') } })
  const ctx = { ...component.data(), runId: 118, goal: 'test', model: 'fixture', $i18n: { locale: 'en-US' }, $te: () => false }
  await component.methods.start.call(ctx)
  await component.methods.start.call(ctx)
  assert.deepEqual(keys, ['stable-request-key', 'stable-request-key'])
  assert.equal(ctx.pending, false)
})

test('stale polling does not overwrite a newly selected task', async () => {
  let resolve
  const component = options({ getResearchTask: () => new Promise(r => { resolve = r }) })
  const ctx = { ...component.data(), task: { id: 'new-task' } }
  const pending = component.methods.selectTask.call(ctx, 'old-task')
  ctx.sequence++
  resolve({ code: 1, data: { id: 'old-task' } })
  await pending
  assert.equal(ctx.task.id, 'new-task')
})

test('new task does not cancel an existing background task', () => {
  const component = options()
  const ctx = { ...component.data(), task: { id: 'active' } }
  component.methods.newTask.call(ctx)
  assert.equal(ctx.task, null)
  assert.equal(ctx.submission, null)
})

test('a pending submission cannot lose its idempotency key through new research', () => {
  const component = options()
  const ctx = { ...component.data(), pending: true, submission: { key: 'keep-key' } }
  component.methods.newTask.call(ctx)
  assert.equal(ctx.submission.key, 'keep-key')
  assert.doesNotMatch(source, /assetType: 'script'/)
})
