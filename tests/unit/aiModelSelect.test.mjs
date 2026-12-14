import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
import compiler from 'vue-template-compiler'
import { rememberAiModel, resolveAiModel } from '../../src/utils/aiModelPreference.mjs'

const source = fs.readFileSync(new URL('../../src/components/AiModelSelect.vue', import.meta.url), 'utf8')
const setup = (response, value = '') => {
  const sandbox = { AiModelLogo: {}, rememberAiModel, resolveAiModel, loadPersonalAiModels: async () => response }
  vm.runInNewContext(source.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/^import .*$/gm, '').replace('export default', 'component ='), sandbox)
  const events = []
  const state = { ...sandbox.component.data(), value, $emit: (...args) => events.push(args) }
  return { component: sandbox.component, state, events }
}

test('model picker compiles with accessible label and in-flight disabling', () => {
  const template = source.match(/<template>([\s\S]*?)<script>/)[1].replace(/<\/template>\s*$/, '')
  assert.deepEqual(compiler.compile(template).errors, [])
  assert.match(template, /:aria-label=/)
  assert.match(template, /disabled \|\| loading/)
})

test('picker selects catalog default and retains an existing valid selection', async () => {
  const response = { code: 1, data: { models: [{ id: 'a' }, { id: 'b' }], default_model: 'a', billing_enabled: true } }
  const initial = setup(response)
  await initial.component.methods.load.call(initial.state)
  assert.deepEqual(initial.events, [['input', 'a']])
  const existing = setup(response, 'b')
  await existing.component.methods.load.call(existing.state)
  assert.equal(existing.events.length, 0)
})

test('failed discovery does not clear the users selection', async () => {
  const current = setup({ code: 0 }, 'b')
  await current.component.methods.load.call(current.state)
  assert.equal(current.state.error, true)
  assert.equal(current.state.loading, false)
  assert.equal(current.events.length, 0)
})

test('manual choices follow the user across pickers and reloads, not across accounts', async t => {
  const saved = new Map()
  globalThis.localStorage = { getItem: key => saved.get(key), setItem: (key, id) => saved.set(key, id) }
  t.after(() => { delete globalThis.localStorage })
  const catalog = { code: 1, data: { models: [{ id: 'a' }, { id: 'b' }], default_model: 'a' } }
  const first = setup(catalog, 'a')
  first.state.userId = 42
  const { selectModel, restoreModel } = first.component.methods
  selectModel.call(first.state, 'b')
  assert.equal(saved.size, 0)
  await first.component.methods.load.call(first.state)
  selectModel.call(first.state, 'b')
  assert.deepEqual([...saved.values()], ['b'])
  const next = setup(catalog)
  next.state.userId = 42
  await next.component.methods.load.call(next.state)
  assert.deepEqual(next.events, [['input', 'b']])
  next.state.value = 'a'
  next.state.disabled = true
  restoreModel.call(next.state)
  assert.equal(next.events.length, 1)
  next.state.disabled = false
  restoreModel.call(next.state)
  assert.deepEqual(next.events[1], ['input', 'b'])
  const other = setup(catalog)
  other.state.userId = 43
  await other.component.methods.load.call(other.state)
  assert.deepEqual(other.events, [['input', 'a']])
  const expired = setup({ code: 1, data: { models: [{ id: 'a' }], default_model: 'a' } })
  expired.state.userId = 42
  await expired.component.methods.load.call(expired.state)
  assert.deepEqual(expired.events, [['input', 'a']])
  assert.deepEqual([...saved.values()], ['b'])
})

test('late catalog responses cannot restore a previous account selection', async () => {
  const { component, state, events } = setup({ code: 1, data: { models: [{ id: 'a' }], default_model: 'a' } })
  state.userId = 1
  const loading = component.methods.load.call(state)
  state.userId = 2
  await loading
  assert.deepEqual(events, [])
  assert.equal(state.models.length, 0)
})

test('rates omit trailing zeros without losing fractional pricing precision', () => {
  const { component } = setup()
  for (const locale of ['zh-CN', 'zh-TW', 'en-US']) {
    const format = value => component.methods.formatRate.call({ $i18n: { locale } }, value)
    for (const [value, expected] of [
      ['1300.000000', '1,300'], ['7800.000000', '7,800'],
      ['130.000000', '130'], ['1625.000000', '1,625'],
      ['12.340000', '12.34'], ['0.000001', '0.000001'],
      ['0.000000', '0'], [0, '0'], [null, '—'], [undefined, '—'],
      ['', '—'], [' ', '—'], ['invalid', '—'], [Infinity, '—']
    ]) assert.equal(format(value), expected)
  }
})

test('tooltip formats all rates without mutating billing values', () => {
  const { component } = setup()
  const rates = Object.freeze({ input: '1300.000000', output: '7800.000000', cache_read: '130.000000', cache_write: '1625.000000' })
  const state = {
    billed: true,
    selected: { rates },
    $i18n: { locale: 'en-US' },
    $t: (key, params) => ({ key, ...params })
  }
  state.formatRate = component.methods.formatRate.bind(state)
  const hint = component.computed.rateHint.call(state)
  assert.equal(hint.key, 'aiToken.modelRates')
  assert.equal(hint.input, '1,300')
  assert.equal(hint.output, '7,800')
  assert.equal(hint.read, '130')
  assert.equal(hint.write, '1,625')
  assert.equal(rates.input, '1300.000000')
  state.billed = false
  assert.equal(component.computed.rateHint.call(state).key, 'aiToken.free')
})

test('research, indicator and strategy requests include the chosen model', () => {
  for (const file of ['ai-analysis/components/CopilotWorkbench.vue', 'indicator-ide/index.vue', 'strategy-ide/index.vue', 'indicator-community/components/MarketShareModal.vue', 'strategy-center/components/StrategyReviewReport.vue']) {
    const page = fs.readFileSync(new URL(`../../src/views/${file}`, import.meta.url), 'utf8')
    assert.match(page, /<AiModelSelect[^>]*v-model="aiSelectedModel"/)
    assert.match(page, /model: this\.aiSelectedModel/)
  }
  const chat = fs.readFileSync(new URL('../../src/views/ai-analysis/components/CopilotWorkbench.vue', import.meta.url), 'utf8')
  assert.equal((chat.match(/model: this\.aiSelectedModel/g) || []).length, 6)
})

test('model names and search are friendly without changing wire IDs', () => {
  const { component } = setup()
  assert.equal(component.methods.modelName('openai/gpt-5.6-sol'), 'GPT 5.6 Sol')
  assert.equal(component.methods.modelName('deepseek-ai/deepseek-v3.2'), 'DeepSeek V3.2')
  const state = { search: 'gpt 5.6', models: [{ id: 'openai/gpt-5.6-sol' }, { id: 'deepseek-ai/deepseek-v3.2' }], modelName: component.methods.modelName }
  assert.equal(component.computed.filteredModels.call(state)[0].id, 'openai/gpt-5.6-sol')
})

test('switching a model resets reasoning, unsupported models expose no controls', () => {
  const { component, state, events } = setup()
  component.watch.value.call(state)
  assert.deepEqual(events, [['update:reasoning', '']])
  assert.equal(component.computed.capability.call({ selected: { id: 'plain' } }), undefined)
  assert.match(source, /v-if="allowReasoning && capability"/)
  assert.match(source, /capability.mode === 'effort'/)
})
