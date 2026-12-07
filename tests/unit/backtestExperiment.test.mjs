import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
import compiler from 'vue-template-compiler'
import messages from '../../src/locales/lang/backtest-chat.js'
import runtimeMessages from '../../src/locales/lang/strategy-v2.js'
import { translateStrategyRuntimeError } from '../../src/utils/strategyRuntimeError.js'

const source = readFileSync(new URL('../../src/views/backtest-center/BacktestExperiment.vue', import.meta.url), 'utf8')
const parsed = compiler.parseComponent(source)
function view (overrides = {}) {
  const calls = []
  const context = { module: { exports: {} }, setTimeout: () => 1, clearTimeout: () => {}, translateStrategyRuntimeError,
    startBacktestExperiment: async data => { calls.push(data); return { code: 1, data: { jobId: 'job' } } },
    findBacktestExperiment: async () => ({ code: 1, data: { jobId: null } }),
    getStrategyEvolutionJob: async () => ({ code: 1, data: { status: 'succeeded', result: { sourceId: 99 } } }),
    cancelStrategyEvolutionJob: async () => {}, ...overrides }
  vm.runInNewContext(parsed.script.content.replace(/^import .*$/gm, '').replace('export default', 'module.exports ='), context)
  const component = context.module.exports
  const state = { ...component.data(), proposal: { id: 'proposal', changes: { period: 30 }, current: { period: 20 } }, runId: 1, comparisonId: 0, reportId: 9 }
  const dictionary = { ...messages['zh-CN'], ...runtimeMessages['zh-CN'] }
  state.$te = key => Boolean(dictionary[key])
  state.$t = (key, params = {}) => String(dictionary[key] || key).replace(/\{(\w+)\}/g, (_, name) => params[name])
  for (const [key, fn] of Object.entries(component.methods)) state[key] = fn.bind(state)
  for (const [key, fn] of Object.entries(component.computed)) Object.defineProperty(state, key, { get: () => fn.call(state) })
  return { state, calls, component }
}

test('experiment template compiles and uses shared theme tokens and localized copy', () => {
  assert.deepEqual(compiler.compile(parsed.template.content).errors, [])
  assert.match(source, /var\(--ra-line\)/)
  assert.match(source, /a-popconfirm/)
  for (const match of source.matchAll(/\$t\('(backtestChat\.[^']+)'\)/g)) {
    for (const entries of Object.values(messages)) assert.ok(entries[match[1]], match[1])
  }
})
test('confirm submits IDs only, without client code or parameters', async () => {
  const { state, calls } = view()
  await state.start()
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [{ run_id: 1, comparison_run_id: 0, report_id: 9, experiment_id: 'proposal' }])
  assert.equal(state.result.sourceId, 99)
  await state.start()
  assert.equal(calls.length, 1)
})
test('history restore never starts a new job and disabled/unsaved cards cannot run', async () => {
  const { state, calls } = view()
  await state.restore()
  state.disabled = true
  await state.start()
  state.disabled = false; state.reportId = 0
  await state.start()
  assert.equal(calls.length, 0)
})
test('unmounted cards ignore late responses; polling failure offers reconnect', async () => {
  const { state, calls, component } = view({ getStrategyEvolutionJob: async () => { throw new Error('network') } })
  state.jobId = 'job'
  await state.poll()
  assert.equal(state.pollFailed, true)
  assert.equal(state.error, 'backtestChat.experimentConnection')
  component.beforeDestroy.call(state)
  assert.equal(state.alive, false)
  assert.equal(calls.length, 0)
})
test('result button drafts a question instead of triggering a paid AI request', () => {
  const parent = readFileSync(new URL('../../src/views/backtest-center/BacktestAssistant.vue', import.meta.url), 'utf8')
  assert.match(parent, /assistant\.draft = this\.\$t\('backtestChat.experimentFollowup'\)/)
  assert.doesNotMatch(parent, /assistant\.send\(/)
})

test('failed job shows a localized server reason and offers a revision without restarting', async () => {
  const { state, calls } = view({ getStrategyEvolutionJob: async () => ({ code: 1, data: { status: 'failed', error: 'strategyV2.equityRawDataUnavailable:00100.HK' } }) })
  state.jobId = 'job'
  await state.poll()
  assert.equal(state.error, 'backtestChat.experimentFailed')
  assert.equal(state.failureReason, runtimeMessages['zh-CN']['strategyV2.equityRawDataUnavailable'] + ' (00100.HK)')
  assert.equal(calls.length, 0)
  assert.match(source, /\$emit\('revise', \{ title: proposal.title, reason: failureReason \}\)/)
  assert.doesNotMatch(source, /v-html/)
})

test('progress errors and unknown failures remain distinguishable', async () => {
  const { state } = view({ getStrategyEvolutionJob: async () => ({ code: 1, data: { status: 'failed', progress: { error: 'Insufficient bars\ninternal stack' } } }) })
  await state.poll()
  assert.equal(state.failureReason, 'Insufficient bars')
  state.errorDetail = ''
  assert.equal(state.failureReason, messages['zh-CN']['backtestChat.experimentUnknownReason'])
})

test('a failed experiment can be explicitly retried with the same saved proposal', async () => {
  const { state, calls } = view()
  state.jobId = 'failed-job'; state.status = 'failed'; state.error = 'backtestChat.experimentFailed'
  await state.start()
  assert.equal(calls.length, 1)
  assert.equal(state.status, 'succeeded')
  assert.equal(state.error, '')
  await state.start()
  assert.equal(calls.length, 1)
  assert.match(source, /@confirm="start"/)
  for (const entries of Object.values(messages)) assert.ok(entries['backtestChat.experimentRetry'])
})

test('submission failures preserve server details and release pending state', async () => {
  const { state } = view({ startBacktestExperiment: async () => ({ code: 0, msg: 'backtestChat.experimentUnavailable' }) })
  await state.start()
  assert.equal(state.failureReason, messages['zh-CN']['backtestChat.experimentUnavailable'])
  assert.equal(state.pending, false)
})

test('deltas use localized percentage-point units and confirmation keeps edge padding', () => {
  const { state } = view()
  assert.equal(state.delta(3.67), '+3.67 个百分点')
  assert.equal(state.delta(-1.24), '-1.24 个百分点')
  assert.equal(state.delta(null), '—')
  assert.match(source, /placement="topLeft"/)
  assert.match(source, /\.experiment-confirm \{ padding-left: 12px; padding-right: 12px/)
})
