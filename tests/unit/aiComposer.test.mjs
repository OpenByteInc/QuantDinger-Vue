import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
import compiler from 'vue-template-compiler'

const source = fs.readFileSync(new URL('../../src/components/AiComposer.vue', import.meta.url), 'utf8')
const sandbox = {}
vm.runInNewContext(source.match(/<script>([\s\S]*?)<\/script>/)[1].replace('export default', 'component ='), sandbox)
test('composer compiles and keeps the model toolbar below the input', () => {
  const template = source.match(/<template>([\s\S]*?)<\/template>/)[1]
  assert.deepEqual(compiler.compile(template).errors, [])
  assert.ok(template.indexOf('<a-textarea') < template.indexOf('slot name="model"'))
  assert.match(template, /:aria-label=/)
  assert.doesNotMatch(template, /type="stop"/)
})
test('Enter submits once, IME confirmation and modifier keys never submit', () => {
  const sent = []
  const state = { value: 'hello', $emit: event => sent.push(event) }
  for (const event of [{ isComposing: true }, { keyCode: 229 }, { shiftKey: true }, { ctrlKey: true }, { metaKey: true }]) {
    sandbox.component.methods.onEnter.call(state, event)
  }
  assert.deepEqual(sent, [])
  let prevented = false
  sandbox.component.methods.onEnter.call(state, { preventDefault: () => { prevented = true } })
  assert.equal(prevented, true)
  assert.deepEqual(sent, ['submit'])
  for (const guard of [{ loading: true }, { disabled: true }, { sendDisabled: true }, { value: '  ' }]) {
    sandbox.component.methods.onEnter.call({ ...state, ...guard }, { preventDefault () {} })
  }
  assert.equal(sent.length, 1)
})
test('all three authoring composers send reasoning and retain usage receipts', () => {
  for (const path of ['strategy-ide/index.vue', 'indicator-ide/index.vue', 'strategy-ide/FactorLibraryModal.vue']) {
    const page = fs.readFileSync(new URL(`../../src/views/${path}`, import.meta.url), 'utf8')
    assert.match(page, /<AiComposer/)
    assert.match(page, /:reasoning.sync=/)
    assert.match(page, /reasoning_choice:/)
    assert.match(page, /<AiMessageFooter\b[^>]*:usage="(?:messageItem\.ai_usage|customAiUsage)"/)
  }
  const footer = fs.readFileSync(new URL('../../src/components/AiMessageFooter.vue', import.meta.url), 'utf8')
  assert.match(footer, /<AiUsageReceipt\b[^>]*:usage="usage"/)
})

test('strategy dark form styles preserve the unified composer surface', () => {
  const page = fs.readFileSync(new URL('../../src/views/strategy-ide/index.vue', import.meta.url), 'utf8')
  const darkInput = page.indexOf('::v-deep textarea.ant-input,')
  const composerOverride = page.indexOf('.ai-composer-box ::v-deep textarea.ant-input {', darkInput)
  assert.ok(darkInput > 0 && composerOverride > darkInput)
  assert.match(page.slice(composerOverride), /textarea\.ant-input \{\s*background: transparent !important;\s*border: 0 !important;\s*box-shadow: none !important;\s*color: var\(--ac-text\) !important;/)
  assert.match(page.slice(composerOverride), /textarea\.ant-input::placeholder \{\s*color: #89919c !important;/)
})

test('Ctrl and Command Enter insert a newline at the caret without sending', () => {
  for (const modifier of ['ctrlKey', 'metaKey']) {
    const events = []
    const target = { selectionStart: 1, selectionEnd: 2, setSelectionRange: (...args) => events.push(args) }
    sandbox.component.methods.onEnter.call({ value: 'abc', $emit: (...args) => events.push(args), $nextTick: fn => fn() }, { [modifier]: true, target, preventDefault () {} })
    assert.deepEqual(events, [['input', 'a\nc'], [2, 2]])
  }
})
