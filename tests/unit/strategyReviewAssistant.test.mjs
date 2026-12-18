import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
import compiler from 'vue-template-compiler'
import less from 'less'
import { fileURLToPath } from 'node:url'
import messages from '../../src/locales/lang/strategy-review.js'
import { renderSafeMarkdown, escapeMarkdownHtml } from '../../src/utils/safeMarkdown.js'
import { highlightReviewValues } from '../../src/utils/reviewValueHighlight.js'
import { reviewAnswer, reviewReferences } from '../../src/utils/reviewAnswer.js'

const source = readFileSync(new URL('../../src/views/strategy-center/components/StrategyReviewAssistant.vue', import.meta.url), 'utf8')
const parsed = compiler.parseComponent(source)
const script = parsed.script.content.replace(/^import .*$/gm, '').replace('export default', 'module.exports =')
function create(api = {}) {
  const ctx = { module: { exports: {} }, AiComposer: {}, AiModelSelect: {}, AiUsageReceipt: {}, AiMessageFooter: {}, QuantCatIcon: {}, renderSafeMarkdown, escapeMarkdownHtml, highlightReviewValues, reviewAnswer, reviewReferences, getStrategyReviewReport: api.send || (async () => ({})), getStrategyReviewReportHistory: api.history || (async () => ({ code: 1, data: [] })) }
  vm.runInNewContext(script, ctx)
  const component = ctx.module.exports
  const view = { ...component.data(), strategyId: 7, $i18n: { locale: 'zh-CN' }, $t: key => key, $nextTick: fn => fn(), $refs: { composer: { focus () {} }, dialog: { focus () {} } }, $root: { $emit () {} } }
  for (const [name, fn] of Object.entries(component.methods)) view[name] = fn.bind(view)
  return { view, component }
}

test('saved review labels stay tied to each evidence window when the next question changes range', () => {
  const { view } = create()
  view.$t = (key, values) => String(values.days)
  view.formatTime = value => String(value)
  const message = { role: 'assistant', created_at: 123, context: { window: { start: 1000, end: 1000 + 86400 * 90 } } }
  view.lookbackDays = '7'
  assert.equal(view.reviewPeriodLabel(message), '90 · 123')
  assert.equal(view.reviewPeriodLabel({ role: 'assistant', lookback_days: 30 }), '30')
  assert.equal(view.reviewPeriodLabel({ role: 'assistant', context: {} }), '')
  assert.equal(view.reviewPeriodLabel({ role: 'user', created_at: 123 }), '')
})

test('retrying history after a temporary failure clears the error even for an empty list', async () => {
  let calls = 0
  const { view } = create({ history: async () => ++calls === 1 ? { code: 0 } : { code: 1, data: [] } })
  await view.loadHistory(true)
  assert.equal(view.error, 'reviewChat.historyFailed')
  await view.loadHistory(true)
  assert.equal(view.error, '')
  assert.equal(view.loaded, true)
})

test('floating review compiles without statistics panels or runtime mutations', () => {
  assert.deepEqual(compiler.compile(parsed.template.content).errors, [])
  assert.doesNotMatch(source, /updateStrategy|startStrategy|stopStrategy|<svg|echarts|overview-metrics/)
  assert.match(source, /renderSafeMarkdown/)
  assert.match(source, /reasoning.sync/)
  assert.match(source, /ai-usage-receipt/)
  const host = readFileSync(new URL('../../src/views/strategy-center/components/LiveOperationsTable.vue', import.meta.url), 'utf8')
  assert.match(host, /strategy-review-assistant/)
  assert.doesNotMatch(host, /strategy-review-report|a-tab-pane key="review"/)
})

test('all assistant strings exist in every locale', () => {
  const keys = [...source.matchAll(/'((?:reviewChat)\.[a-zA-Z]+)'/g)].map(match => match[1])
  for (const locale of Object.values(messages)) for (const key of keys) assert.ok(locale[key], key)
})

test('review shell stays out of the grid and shares the IDE launcher appearance', async () => {
  const { css } = await less.render(parsed.styles[0].content, { filename: fileURLToPath(new URL('../../src/views/strategy-center/components/StrategyReviewAssistant.vue', import.meta.url)) })
  assert.match(css, /\.review-assistant\s*\{[^}]*position: fixed;[^}]*width: 0;[^}]*height: 0;/)
  assert.match(css, /\.review-window\s*\{[^}]*position: absolute;[^}]*min\(460px/)
  assert.match(css, /\.review-quick-prompts\s*\{[^}]*grid-template-columns: repeat\(2/)
  assert.match(source, /<QuantCatIcon v-else/)
  assert.match(source, /type="close"/)
  assert.match(source, /<a-popover v-model="historyOpen"/)
  for (const path of ['strategy-ide/index.vue', 'indicator-ide/index.vue']) {
    const ide = readFileSync(new URL('../../src/views/' + path, import.meta.url), 'utf8')
    assert.match(ide, /@import "..\/..\/components\/ai-assistant.less"/)
    assert.match(ide, /\.ai-assistant-launcher\(\);/)
  }
})

test('four translated presets, compact header and direct themed history list', async () => {
  const { view } = create()
  assert.deepEqual(Array.from(view.prompts), ['why', 'adjust', 'risk', 'validate'])
  for (const locale of Object.values(messages)) {
    for (const key of view.prompts) assert.ok(locale['reviewChat.prompt.' + key])
    assert.ok(locale['reviewChat.historyEmpty'])
  }
  assert.doesNotMatch(parsed.template.content, /review-readonly|reviewChat.readOnly|review-history-select/)
  assert.match(source, /review-history-item/)
  const { css } = await less.render(parsed.styles[0].content, { filename: fileURLToPath(new URL('../../src/views/strategy-center/components/StrategyReviewAssistant.vue', import.meta.url)) })
  assert.match(css, /\.review-icon-button\s*\{[^}]*align-items: center;[^}]*justify-content: center;[^}]*width: 32px;[^}]*height: 32px;[^}]*padding: 0;/)
  const popup = await less.render(parsed.styles[1].content)
  assert.match(popup.css, /\.review-history-popup.is-dark/)
  assert.match(popup.css, /\.review-history-heading\s*\{[^}]*color: var\(--rh-text\)/)
  view.historyOpen = true
  view.newConversation()
  assert.equal(view.historyOpen, false)
})

test('review renders safe Markdown including themed subheadings, tables and code', () => {
  const { view } = create()
  const html = view.markdown('## Conclusion\n\n### Evidence\n\n- **Trade**\n\n> Note\n\n| Item | Value |\n| --- | --- |\n| Cost | 2 |\n\n```python\nx < 2\n```\n\n[Link](https://example.com)\n\n<script>alert(1)</script>')
  for (const part of ['<h4>Conclusion</h4>', '<h5>Evidence</h5>', '<ul>', '<strong>Trade</strong>', '<blockquote>', '<table', '<pre', 'x &lt; 2', 'rel="noopener noreferrer"', '&lt;script&gt;']) assert.ok(html.includes(part), part)
  assert.doesNotMatch(html, /<script>/)
  assert.match(source, /::v-deep h4,[\s\S]*::v-deep h5,[\s\S]*::v-deep h6 \{ color: inherit;/)
})

test('review messages match the strategy assistant typography, roles and themed bubbles', async () => {
  for (const key of ['you', 'discussionBadge']) assert.ok(source.includes(`strategyIde.aiWorkspace.${key}`))
  const { css } = await less.render(parsed.styles[0].content, { filename: fileURLToPath(new URL('../../src/views/strategy-center/components/StrategyReviewAssistant.vue', import.meta.url)) })
  assert.match(css, /\.review-message\s*\{[^}]*max-width: 94%;[^}]*font-size: 12px;/)
  assert.match(css, /\.review-message-role\s*\{[^}]*font-size: 10px;/)
  assert.match(css, /\.review-message\.user\s*\{[^}]*margin-left: auto;/)
  assert.match(css, /\.review-question,\s*\.review-answer\s*\{[^}]*padding: 9px 10px;[^}]*border-radius: 6px;[^}]*line-height: 1.55;/)
  assert.match(css, /\.review-answer\s*\{[^}]*background: #f1f4f8;/)
  assert.match(css, /\.review-question\s*\{[^}]*background: color-mix/)
  assert.match(css, /\.is-dark \.review-answer\s*\{[^}]*background: #171717;/)
  assert.match(css, /\.review-answer ::v-deep code\s*\{[^}]*color: #d46b08;/)
  assert.match(css, /\.is-dark \.review-answer ::v-deep code\s*\{[^}]*color: #ffc069;/)
  assert.match(css, /\.is-dark \.review-answer ::v-deep pre code\s*\{[^}]*color: inherit;/)
})

test('preset cards only fill the draft without starting a paid request', () => {
  let calls = 0
  const { view } = create({ send: () => { calls++ } })
  view.usePrompt('risk')
  assert.equal(view.draft, 'reviewChat.prompt.risk')
  assert.equal(calls, 0)
})

test('the dialog receives Escape during history loading and hands focus to the composer only if still focused', async () => {
  const { view, component } = create()
  let focus = 'launcher'
  view.$refs.dialog = { focus () { focus = 'dialog' }, matches: () => focus === 'dialog' }
  view.$refs.composer.focus = () => { focus = 'composer' }
  const loaded = view.show()
  assert.equal(focus, 'dialog')
  await loaded
  component.watch.historyLoading.call(view, false)
  assert.equal(focus, 'composer')
  focus = 'model-select'
  component.watch.historyLoading.call(view, false)
  assert.equal(focus, 'model-select')
})

test('minimizing returns focus to the launcher without scrolling the report', () => {
  const { view } = create()
  let focusOptions
  view.open = true
  view.$refs.launcher = { focus (options) { focusOptions = options } }
  view.minimize()
  assert.equal(view.open, false)
  assert.equal(focusOptions.preventScroll, true)
})

test('opening only loads history, sending forwards model, scope and parent', async () => {
  const calls = []
  const { view } = create({ send: async (id, body) => { calls.push({ id, body }); return { code: 1, data: { conversation: [{ role: 'assistant', content: 'Answer' }], history_id: 4, history_saved: true } } } })
  view.show()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(calls.length, 0)
  view.model = 'model'; view.reasoning = 'high'; view.draft = 'Why?'; view.historyId = 3
  await view.send()
  assert.equal(calls[0].id, 7)
  assert.equal(calls[0].body.model, 'model')
  assert.equal(calls[0].body.reasoning_choice, 'high')
  assert.equal(calls[0].body.parent_report_id, 3)
  assert.equal(calls[0].body.message, 'Why?')
  assert.equal(view.historyId, 4)
})

test('strategy change drops stale replies and failed usage without mixing histories', async () => {
  let resolve
  const { view, component } = create({ send: () => new Promise(done => { resolve = done }) })
  view.model = 'model'; view.draft = 'Why?'
  const pending = view.send()
  view.strategyId = 8
  component.watch.strategyId.call(view)
  resolve({ code: 1, data: { conversation: [{ role: 'assistant', content: 'Wrong strategy' }], history_id: 4, history_saved: true } })
  await pending
  assert.equal(view.messages.length, 0)
  assert.equal(view.historyId, null)
  assert.equal(view.loading, false)
})

test('failure restores question and retains actual usage', async () => {
  const receipt = { total_tokens: 100, charged_credits: '0.123456' }
  const { view } = create({ send: async () => ({ code: 0, ai_usage: receipt }) })
  view.model = 'model'; view.draft = 'Why?'
  await view.send()
  assert.equal(view.draft, 'Why?')
  assert.equal(view.messages.length, 0)
  assert.equal(view.failedUsage, receipt)
})

test('unsaved answers are visible but cannot silently continue without context', async () => {
  let calls = 0
  const { view } = create({ send: async () => { calls++; return { code: 1, data: { conversation: [{ role: 'assistant', content: 'Answer' }], history_saved: false } } } })
  view.model = 'model'; view.draft = 'Why?'
  await view.send()
  assert.equal(view.messages[0].content, 'Answer')
  assert.equal(view.error, 'reviewChat.saveFailed')
  view.draft = 'Continue'
  await view.send()
  assert.equal(calls, 1)
  view.newConversation()
  assert.equal(view.unsaved, false)
})
