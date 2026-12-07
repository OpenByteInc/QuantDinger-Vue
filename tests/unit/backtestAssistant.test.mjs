import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
import compiler from 'vue-template-compiler'
import messages from '../../src/locales/lang/backtest-chat.js'

const source = readFileSync(new URL('../../src/views/backtest-center/BacktestAssistant.vue', import.meta.url), 'utf8')
const parsed = compiler.parseComponent(source)
function create () {
  const calls = []
  const context = { module: { exports: {} }, StrategyReviewAssistant: {}, BacktestExperiment: {},
    reviewBacktest: data => calls.push(data), getBacktestReviewHistory: data => calls.push(data) }
  vm.runInNewContext(parsed.script.content.replace(/^import .*$/gm, '').replace('export default', 'module.exports ='), context)
  return { component: context.module.exports, calls }
}

test('backtest uses the existing floating shell, shared model and safe Markdown', () => {
  assert.deepEqual(compiler.compile(parsed.template.content).errors, [])
  assert.match(source, /strategy-review-assistant/)
  assert.match(source, /#context="\{ busy \}"/)
  assert.match(source, /#evidence="\{ message \}"/)
  assert.doesNotMatch(source, /startStrategy|runStrategyBacktest|updateScriptSource|v-html/)
})

test('requests bind run pair and parent, not mutable editor state', () => {
  const { component, calls } = create()
  const adapter = component.computed.adapter.call({ comparisonId: 2 })
  adapter.send(1, { message: 'Compare', model: 'gpt', reasoning_choice: 'high', parent_report_id: null })
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0])), {
    run_id: 1, comparison_run_id: 2, parent_report_id: 0, message: 'Compare', model: 'gpt', reasoning_choice: 'high'
  })
  adapter.history(1, { report_id: 9 })
  assert.deepEqual(JSON.parse(JSON.stringify(calls[1])), { run_id: 1, comparison_run_id: 2, report_id: 9 })
  assert.equal(adapter.prompts.length, 4)
})

test('switching a run resets comparison and isolates the conversation instance', () => {
  const { component } = create()
  const view = { comparisonId: 2 }
  component.watch.runId.call(view)
  assert.equal(view.comparisonId, undefined)
  assert.match(source, /:key="runId \+ ':' \+ comparisonId"/)
  const choices = component.computed.comparisonRuns.call({ runId: 1, runs: [
    { id: 1, status: 'success' }, { id: 2, status: 'success' }, { id: 3, status: 'failed' }
  ] })
  assert.deepEqual(choices.map(item => item.id), [2])
})

test('copy keys and presets exist in primary locales', () => {
  for (const entries of Object.values(messages)) {
    for (const key of ['title', 'welcome', 'placeholder', 'compare', 'contextHelp', 'prompt.why', 'prompt.trades', 'prompt.adjust', 'prompt.compare', 'frozenSource', 'sourceMissing', 'coverage']) {
      assert.ok(entries['backtestChat.' + key], key)
    }
  }
  const host = readFileSync(new URL('../../src/views/backtest-center/index.vue', import.meta.url), 'utf8')
  assert.match(host, /mode === 'portfolio' && result && selectedRun/)
})

test('comparison is a compact popover and context help stays with the current run', () => {
  assert.match(source, /class="backtest-compare-button"/)
  assert.match(source, /<span class="backtest-compare-anchor"><button/)
  assert.match(source, /v-model="compareOpen" trigger="click"/)
  assert.match(source, /class="backtest-compare-picker"/)
  assert.match(source, /backtestChat.contextInfo/)
  const { component } = create()
  let shown = false
  const view = { compareOpen: true, $nextTick: fn => fn(), $refs: { assistant: { show: () => { shown = true } } } }
  component.methods.changeComparison.call(view)
  assert.equal(view.compareOpen, false)
  assert.equal(shown, true)
})

test('backtest failure reasons are localized and notices inherit the assistant theme', () => {
  const shared = readFileSync(new URL('../../src/views/strategy-center/components/StrategyReviewAssistant.vue', import.meta.url), 'utf8')
  assert.match(shared, /failureText\(message\)/)
  assert.match(shared, /class="review-notice" role="status"/)
  assert.match(shared, /background: var\(--ra-subtle\); color: var\(--ra-text\)/)
  for (const entries of Object.values(messages)) {
    for (const key of ['inputLimit', 'budgetExceeded', 'insufficientCredits', 'pendingLimit', 'modelUnavailable', 'billingUnavailable', 'emptyResponse', 'unavailable']) {
      assert.ok(entries['backtestChat.' + key])
    }
  }
})

test('revise action only drafts a follow-up and clears stale experiment results', () => {
  const { component, calls } = create()
  let focused = false
  const assistant = { draft: '', $refs: { composer: { focus: () => { focused = true } } } }
  const view = { research: { jobId: 'old' }, $refs: { assistant }, $nextTick: fn => fn(),
    $t: (key, params) => messages['zh-CN'][key].replace(/\{(\w+)\}/g, (_, name) => params[name]) }
  component.methods.reviseExperiment.call(view, { title: '调整窗口', reason: '数据不足' })
  assert.match(assistant.draft, /调整窗口/)
  assert.match(assistant.draft, /数据不足/)
  assert.equal(view.research, null)
  assert.equal(focused, true)
  assert.equal(calls.length, 0)
})
