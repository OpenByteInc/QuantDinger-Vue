import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'

const clipboardSource = fs.readFileSync(new URL('../../src/utils/clipboard.js', import.meta.url), 'utf8')
const footerSource = fs.readFileSync(new URL('../../src/components/AiMessageFooter.vue', import.meta.url), 'utf8')

function clipboard ({ secure = false, writeText, command = () => true } = {}) {
  const calls = []
  const range = {}
  const textarea = {
    style: {},
    setAttribute () {},
    select () { calls.push('select') },
    remove () { calls.push('remove') }
  }
  const context = {
    navigator: { clipboard: writeText && { writeText } },
    window: { isSecureContext: secure, getSelection: () => ({ rangeCount: 1, getRangeAt: () => ({ cloneRange: () => range }), removeAllRanges () { calls.push('clear') }, addRange (value) { assert.equal(value, range); calls.push('restore') } }) },
    document: {
      activeElement: { focus () { calls.push('focus') } },
      createElement: () => textarea,
      body: { appendChild () { calls.push('append') } },
      execCommand (name) { assert.equal(name, 'copy'); return command() }
    }
  }
  vm.runInNewContext(clipboardSource.replace('export async function', 'async function'), context)
  return { copy: context.copyText, calls, textarea }
}

test('secure clipboard preserves Markdown, code indentation and Unicode exactly', async () => {
  let copied
  const api = clipboard({ secure: true, writeText: async value => { copied = value } })
  const content = '## 回答\n\n```python\n    x = "策略"\n```\n'
  await api.copy(content)
  assert.equal(copied, content)
  assert.deepEqual(api.calls, [])
})

test('HTTP pages and denied clipboard permissions fall back and restore focus and selection', async () => {
  for (const secure of [true, false]) {
    const api = clipboard({ secure, writeText: async () => { throw new Error('permission') } })
    await api.copy('rank(close)\n{"window": 20}')
    assert.equal(api.textarea.value, 'rank(close)\n{"window": 20}')
    assert.deepEqual(api.calls, ['append', 'select', 'remove', 'focus', 'clear', 'restore'])
  }
})

test('failed fallback rejects and always removes the temporary textarea', async () => {
  for (const command of [() => false, () => { throw new Error('denied') }]) {
    const api = clipboard({ command })
    await assert.rejects(api.copy('answer'))
    assert.deepEqual(api.calls, ['append', 'select', 'remove', 'focus', 'clear', 'restore'])
  }
})

function footer (content, copyText) {
  const context = { AiUsageReceipt: {}, copyText }
  vm.runInNewContext(footerSource.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/^import .*$/gm, '').replace('export default', 'component ='), context)
  const component = context.component
  const feedback = []
  const view = { ...component.data(), content, usage: null, $t: key => key, $message: { success: value => feedback.push(value), error: value => feedback.push(value) } }
  Object.defineProperty(view, 'hasContent', { get: () => component.computed.hasContent.call(view) })
  return { view, feedback, copy: component.methods.copyContent.bind(view) }
}

test('answers without billing can be copied once while pending; failures never show success', async () => {
  let finish
  let count = 0
  const response = footer('Saved answer', () => { count++; return new Promise(resolve => { finish = resolve }) })
  const pending = response.copy()
  assert.equal(response.view.copying, true)
  await response.copy()
  assert.equal(count, 1)
  finish()
  await pending
  assert.equal(response.view.copying, false)
  assert.deepEqual(response.feedback, ['common.copySuccess'])

  const failed = footer('Saved answer', async () => { throw new Error('denied') })
  await failed.copy()
  assert.equal(failed.view.copying, false)
  assert.deepEqual(failed.feedback, ['common.copyFailed'])

  const empty = footer(' \n ', () => { throw new Error('must not copy') })
  await empty.copy()
  assert.deepEqual(empty.feedback, [])
})
