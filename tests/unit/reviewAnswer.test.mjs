import assert from 'node:assert/strict'
import test from 'node:test'
import { reviewAnswer, reviewReferences } from '../../src/utils/reviewAnswer.js'
import { renderSafeMarkdown } from '../../src/utils/safeMarkdown.js'

test('moves legacy machine citations out of prose, preserving the saved input', () => {
  const content = '修复保护单。[log:211267][settings]\n\n先检查执行。[check:risk\\_check][facts]'
  const result = reviewAnswer(content)
  assert.equal(result.text, '修复保护单。\n\n先检查执行。')
  assert.deepEqual(result.references, ['log:211267', 'settings', 'check:risk_check', 'facts'])
  assert.ok(content.includes('[facts]'))
})

test('preserves Markdown links, code and ordinary brackets', () => {
  const text = '[facts](https://example.com) [facts][ref] [note] `row[facts]`\n```python\nx[settings]\n```'
  assert.equal(reviewAnswer(text).text, text)
  assert.deepEqual(reviewAnswer(text).references, [])
})

test('collects deduplicated references from old and new answers and drafts', () => {
  assert.deepEqual(reviewReferences({ content: 'Loss [trade:1, facts]', evidence_refs: ['facts'],
    proposals: [{ evidence_refs: ['source', 'trade:1'] }] }), ['facts', 'trade:1', 'source'])
  assert.deepEqual(reviewReferences({}), [])
})

test('cleaned answers still pass through escaped Markdown rendering', () => {
  const html = renderSafeMarkdown(reviewAnswer('### Fix\n\n<script>alert(1)</script>[facts]').text)
  assert.ok(html.includes('<h5>Fix</h5>'))
  assert.ok(html.includes('&lt;script&gt;'))
  assert.ok(!html.includes('<script>'))
})
