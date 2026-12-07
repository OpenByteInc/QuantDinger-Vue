import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { parseUtcAwareInstant } from '../../src/utils/utcInstant.js'

const require = createRequire(import.meta.url)
const compiler = require('vue/compiler-sfc')
const source = fs.readFileSync(new URL('../../src/views/ai-analysis/components/CopilotWorkbench.vue', import.meta.url), 'utf8')
const layout = fs.readFileSync(new URL('../../src/views/ai-analysis/components/copilot-workbench-layout.less', import.meta.url), 'utf8')
const descriptor = compiler.parse({ source })
const ast = compiler.compileScript(descriptor, { id: 'message-presentation' }).scriptAst
const methods = ast.find(node => node.type === 'ExportDefaultDeclaration').declaration.properties.find(node => node.key.name === 'methods').value.properties
const timeSource = fs.readFileSync(new URL('../../src/utils/userTime.js', import.meta.url), 'utf8')
  .replace(/^import .*\r?\n/gm, '')
  .replace(/^export \{.*\r?\n/gm, '')
  .replace(/export function /g, 'function ')
const formatUserDateTime = new Function('storage', 'USER_INFO', 'parseUtcAwareInstant', `${timeSource}; return formatUserDateTime`)(
  { get: () => ({}) }, 'user', parseUtcAwareInstant
)
const code = methods.filter(node => ['formatMessageTime', 'isCompactMessageAction'].includes(node.key.name))
  .map(node => descriptor.script.content.slice(node.start, node.end)).join(',')
const vm = {
  ...new Function('formatUserDateTime', `return ({${code}})`)(formatUserDateTime),
  $i18n: { locale: 'zh-CN' }, $store: { getters: { userInfo: { timezone: 'Asia/Shanghai' } } }
}

test('AI and report use the brand image; user avatar reuses the account source with an icon fallback', () => {
  assert.equal((descriptor.template.content.match(/src="@\/assets\/slogo.png"/g) || []).length, 2)
  assert.match(source, /<a-avatar[^>]*:src="\$store.getters.avatar"[^>]*:alt="\$store.getters.nickname"[^>]*icon="user"/)
  assert.doesNotMatch(descriptor.template.content, /msg.role === 'assistant' \? 'thunderbolt' : 'smile'/)
})

test('today, previous years, UTC boundaries and timestamp aliases keep the full date and seconds', () => {
  for (const key of ['created_at', 'createdAt', 'timestamp', 'time']) {
    assert.equal(vm.formatMessageTime({ [key]: '2025-12-31T16:06:02Z' }), '2026/01/01 00:06:02')
  }
  const today = vm.formatMessageTime({ created_at: new Date().toISOString() })
  assert.match(today, /^\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2}$/)
  assert.equal(vm.formatMessageTime({ created_at: '2023-01-01T00:00:00Z' }), '2023/01/01 08:00:00')
})

test('missing and invalid dates render no misleading timestamp', () => {
  for (const value of [null, {}, { created_at: 'invalid' }]) assert.equal(vm.formatMessageTime(value), '')
})

test('English and profile timezone changes are reflected in existing messages', () => {
  const en = { ...vm, $i18n: { locale: 'en-US' }, $store: { getters: { userInfo: { timezone: 'America/New_York' } } } }
  assert.match(en.formatMessageTime({ timestamp: '2026-12-07T04:06:02Z' }), /12\/06\/2026, 23:06:02/)
})

test('only familiar report utilities become icon-only; executable and unknown actions keep labels', () => {
  for (const type of ['share_report', 'export_report_pdf', 'ask_about_report']) assert.equal(vm.isCompactMessageAction({ type }), true)
  for (const type of ['create_monitor_task', 'save_memory', 'open_strategy', 'future_action']) assert.equal(vm.isCompactMessageAction({ type }), false)
  assert.match(source, /:aria-label="text.copyAnswer" @click="copyMessageContent\(msg\)"/)
  assert.match(source, /:aria-label="text.savePrompt" @click="savePromptForMessage\(msg\)"/)
  assert.match(source, /:aria-label="messageActionLabel\(action\)" @click="runMessageAction\(action, msg\)"/)
  assert.match(source, /:aria-label="text.copyCode" @click="copyStrategyCode\(msg\)"/)
  assert.match(source, /\.message-actions button:focus-visible/)
})

test('answer footer groups compact usage, actions and dates inside padded bubbles', () => {
  assert.match(source, /<div class="message-footer"/)
  assert.match(source, /<AiUsageReceipt[^>]*compact :usage="messageAiUsage\(msg\)"/)
  assert.match(source, /\.message\.report-message\.assistant \.bubble\s*\{[^}]*padding: 16px/)
  assert.match(source, /\.message-footer--assistant\s*\{[^}]*flex-wrap: wrap/)
  assert.match(source, /body\.dark \.copilot-workbench \.message-brand-logo/)
  assert.match(source, /filter: drop-shadow\(0 0 0\.8px rgba\(255, 255, 255, 0\.78\)\)/)
  assert.match(source, /\.printing-report-message \.message-footer/)
})

test('Markdown tables retain table layout while their wrapper handles horizontal overflow', () => {
  assert.match(layout, /table:not\(\.qd-md-table\)/)
  assert.match(layout, /\.qd-md-table\s*\{\s*display: table;/)
  assert.match(source, /\.qd-md-table-wrap\s*\{[^}]*overflow-x: auto;/)
  assert.match(source, /\.qd-md-table\s*\{[^}]*width: 100%;/)
})
