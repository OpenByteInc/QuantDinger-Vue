import assert from 'node:assert/strict'
import test from 'node:test'
import { highlightReviewValues } from '../../src/utils/reviewValueHighlight.js'
import { renderSafeMarkdown, escapeMarkdownHtml } from '../../src/utils/safeMarkdown.js'

const values = html => [...html.matchAll(/<span class="review-key-value">([^<]+)<\/span>/g)].map(match => match[1])

test('highlights percentages, amounts and parameter values without rounding', () => {
  const text = '从10%降至5%，保持2％。亏损4.22539475 USDT，目标 target_pct=0.10 与 0.05，限额 $1,000.50。'
  assert.deepEqual(values(highlightReviewValues(escapeMarkdownHtml(text))), ['10%', '5%', '2％', '4.22539475 USDT', 'target_pct=0.10', '0.05', '$1,000.50'])
})

test('signed values share one neutral emphasis, not inferred profit or loss colors', () => {
  assert.deepEqual(values(highlightReviewValues('回撤 -2.5%，收益 +3.2% 和 −1.25 USD')), ['-2.5%', '+3.2%', '−1.25 USD'])
})

test('keeps grouped amounts intact with or without a currency unit', () => {
  const text = '权益 7,373.18，盈利 1,944.27、+12,345.678，亏损 −1,234.50 USD；初始 10,000。'
  assert.deepEqual(values(highlightReviewValues(text)), ['7,373.18', '1,944.27', '+12,345.678', '−1,234.50 USD', '10,000'])
  assert.deepEqual(values(highlightReviewValues(renderSafeMarkdown('**1,944.27** | 7,373.18 | -12,345.67%'))), ['1,944.27', '7,373.18', '-12,345.67%'])
})

test('does not decorate dates, versions, identifiers, URLs or bare counts', () => {
  const text = '2026/12/6 18:05:52 v1.2.3 version 4.2 trade:101 log:211267 19笔 02723.HK gpt-5.6 https://example.com/0.05'
  assert.equal(highlightReviewValues(text), text)
})

test('preserves link attributes, inline code, fenced code and safe escaped markup', () => {
  const html = renderSafeMarkdown('**10%** [5%](https://example.com/0.05) `target_pct=0.10`\n\n```python\nx = 0.05\n```\n\n<img onerror="alert(1)"> 2%')
  const result = highlightReviewValues(html)
  assert.deepEqual(values(result), ['10%', '2%'])
  assert.ok(result.includes('<code>target_pct=0.10</code>'))
  assert.ok(result.includes('href="https://example.com/0.05"'))
  assert.ok(result.includes('&lt;img onerror=&quot;alert(1)&quot;&gt;'))
  assert.doesNotMatch(result, /<img/)
})

test('table values are emphasized but headings and layout stay intact', () => {
  const result = highlightReviewValues(renderSafeMarkdown('| 参数 | 原值 | 新值 |\n| --- | --- | --- |\n| target_pct | 0.10 | 0.05 |'))
  assert.deepEqual(values(result), ['0.10', '0.05'])
  assert.ok(result.includes('<table'))
  assert.ok(result.includes('<th>参数</th>'))
})
