import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { isLongPaste, appendPastedText, splitPastedText } from '../../src/views/ai-analysis/components/pastedText.mjs'
import { researchRequest } from '../../src/views/ai-analysis/components/researchComposer.mjs'

test('only nonempty long pastes become cards', () => {
  assert.equal(isLongPaste('a'.repeat(1999)), false)
  assert.equal(isLongPaste('中'.repeat(2000)), true)
  assert.equal(isLongPaste(' '.repeat(3000)), false)
  assert.equal(isLongPaste(undefined), false)
})

test('complete text survives serialization and history reload without trimming or execution', () => {
  const items = [{ name: 'Text 1.txt', text: '  <script>alert(1)</script>\r\n' + '策略 😺 " \\ '.repeat(2000) + '\n  ' }, { name: 'Text 2.txt', text: 'Second text' }]
  const draft = researchRequest('Explain', [{ kind: 'strategy', id: 149, label: 'SuperTrend' }], key => key)
  const message = appendPastedText(draft, items)
  assert.deepEqual(splitPastedText(JSON.parse(JSON.stringify(message))), { content: draft, items })
  assert.match(message, /source_id=149/)
})

test('ordinary messages and malformed markers stay visible', () => {
  for (const content of ['Hello', 'test\n\n[QuantDinger pasted text attachments v1]\ninvalid', 'test\n\n[QuantDinger pasted text attachments v1]\n[null]']) {
    assert.deepEqual(splitPastedText(content), { content, items: [] })
    assert.equal(appendPastedText(content, []), content)
  }
})

test('attachment-only requests work and content resembling an envelope is preserved', () => {
  const items = [{ name: 'text.txt', text: appendPastedText('nested', [{ name: 'other', text: 'data' }]) }]
  assert.deepEqual(splitPastedText(appendPastedText('', items)), { content: '', items })
})

test('composer keeps text out of image attachments and clears it on send and reset', () => {
  const source = fs.readFileSync(new URL('../../src/views/ai-analysis/components/CopilotWorkbench.vue', import.meta.url), 'utf8')
  assert.match(source, /this.pastedTexts.length > 0/)
  assert.match(source, /resetComposerDraft \(\)[\s\S]*?this.pastedTexts = \[\]/)
  assert.match(source, /this.messages.push\(userMsg\)[\s\S]*?this.pastedTexts = \[\]/)
  assert.match(source, /isLongPaste\(text\)[\s\S]*?preventDefault\(\)[\s\S]*?this.pastedTexts.push/)
  const card = fs.readFileSync(new URL('../../src/views/ai-analysis/components/PastedTextCards.vue', import.meta.url), 'utf8')
  assert.match(card, /\{\{ preview \? preview.text : '' \}\}/)
  assert.doesNotMatch(card, /v-html/)
})
