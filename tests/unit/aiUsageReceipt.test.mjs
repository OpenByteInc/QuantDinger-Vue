import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
import compiler from 'vue-template-compiler'
import { formatAiCredits, messageAiUsage } from '../../src/utils/aiUsageDisplay.js'

const source = fs.readFileSync(new URL('../../src/components/AiUsageReceipt.vue', import.meta.url), 'utf8')
const sandbox = { formatAiCredits }
vm.runInNewContext(source.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/^import .*$/gm, '').replace('export default', 'component ='), sandbox)
const component = sandbox.component
const state = usage => ({ usage, ...component.methods, $t: key => key })

test('receipt template compiles and exposes an accessible details control', () => {
  const template = source.match(/<template>([\s\S]*?)<script>/)[1].replace(/<\/template>\s*$/, '')
  assert.deepEqual(compiler.compile(template).errors, [])
  assert.match(template, /role="status"/)
  assert.match(template, /button type="button"/)
})

test('body-mounted usage popover styles cover dark text, borders and all arrow placements', () => {
  assert.match(source, /overlay-class-name="ai-usage-popover"/)
  const styles = source.split('<style lang="less">')[1]
  assert.match(styles, /body\.dark \.ai-usage-popover/)
  assert.match(styles, /body\.realdark \.ai-usage-popover/)
  assert.match(styles, /\.ant-popover-title\s*\{\s*color: var\(--ai-usage-text\)/)
  assert.match(styles, /\.ant-popover-inner-content\s*\{\s*color: var\(--ai-usage-secondary\)/)
  for (const placement of ['top', 'bottom', 'left', 'right']) assert.ok(styles.includes(`ant-popover-placement-${placement}`))
})

test('missing usage is not shown as zero and receipts display two decimal credits', () => {
  const unknown = state({ usage_complete: false, charged_credits: '0.000001', known_tokens: 100 })
  assert.equal(component.computed.tokenCount.call(unknown), 'aiToken.receiptUnknown')
  assert.equal(component.computed.credits.call(unknown), '< 0.01')
  const free = state({ usage_complete: true, total_tokens: 1234, charged_credits: '0' })
  assert.equal(component.computed.tokenCount.call(free), Number(1234).toLocaleString())
  assert.equal(component.computed.credits.call(free), '0.00')
  assert.match(source, /usage\.usage_complete \? this\.\$t\('aiToken.receiptTokens'.*: this\.\$t\('aiToken.receiptUnknown'\)/)
})

test('compact receipt exposes details through the token count while keeping other pages unchanged', () => {
  assert.equal(component.props.compact.default, false)
  assert.match(source, /compact \? \['hover', 'focus', 'click'\] : 'click'/)
  assert.match(source, /compact \? tokenLabel : \$t\('aiToken.details'\)/)
  assert.match(source, /:aria-expanded="detailsVisible"/)
  assert.match(source, /@keydown.esc="detailsVisible = false"/)
  assert.match(source, /v-if="compact && usage.pending"/)
  const known = { ...state({ usage_complete: true }), tokenCount: '18,066', $t: (key, values) => `${key}:${values?.count || ''}` }
  assert.equal(component.computed.tokenLabel.call(known), 'aiToken.receiptTokens:18,066')
  assert.equal(component.computed.tokenLabel.call(state({ usage_complete: false })), 'aiToken.receiptUnknown')
})

test('credit presentation preserves the original six-decimal payload', () => {
  const usage = Object.freeze({ charged_credits: '52.745876' })
  assert.equal(component.computed.credits.call(state(usage)), '52.75')
  assert.equal(usage.charged_credits, '52.745876')
  for (const locale of ['en-US', 'zh-CN', 'zh-TW']) {
    assert.equal(formatAiCredits('14.976325', locale), '14.98')
    assert.equal(formatAiCredits('135.597313', locale), '135.60')
    assert.equal(formatAiCredits('1000', locale), '1,000.00')
    assert.equal(formatAiCredits('0.009999', locale), '< 0.01')
    assert.equal(formatAiCredits('0.01', locale), '0.01')
    for (const value of [null, undefined, '', 'invalid', Infinity]) assert.equal(formatAiCredits(value, locale), '—')
  }
})

test('new and restored professional reports resolve their nested usage receipt', () => {
  const usage = { total_tokens: 21150, charged_credits: '135.597313' }
  const reportMessage = { report: { schema_version: 'professional_analysis_envelope_v1', ai_usage: usage } }
  assert.equal(messageAiUsage(reportMessage), usage)
  assert.deepEqual(messageAiUsage(JSON.parse(JSON.stringify(reportMessage))), usage)
  assert.equal(messageAiUsage({ actions: [{ type: 'ai_usage_receipt', payload: usage }] }), usage)
  assert.equal(messageAiUsage({ ai_usage: usage, report: { ai_usage: {} } }), usage)
  assert.equal(messageAiUsage({ report: {} }), null)
  const page = fs.readFileSync(new URL('../../src/views/ai-analysis/components/CopilotWorkbench.vue', import.meta.url), 'utf8')
  assert.match(page, /:usage="messageAiUsage\(msg\)"/)
  assert.ok(page.indexOf('<AiUsageReceipt') > page.indexOf('<ProfessionalAnalysisReport'))
  assert.match(page, /this\.\$set\(assistantMsg, 'ai_usage', result\.ai_usage\)/)
})

test('decision audit uses the backend billing_json contract', () => {
  const page = fs.readFileSync(new URL('../../src/views/strategy-center/components/AiDecisionRecords.vue', import.meta.url), 'utf8')
  assert.match(page, /row\.billing_json && row\.billing_json\.ai_usage/)
})
