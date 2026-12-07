import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import compiler from 'vue-template-compiler'
import strategyMessages from '../../src/locales/lang/strategy-v2.js'
import generatedMessages from '../../src/locales/generated-locale-overrides.js'

const view = readFileSync(new URL('../../src/views/backtest-center/index.vue', import.meta.url), 'utf8')
const styles = readFileSync(new URL('../../src/views/backtest-center/backtest-workspace.less', import.meta.url), 'utf8')

test('backtest tab names both strategy types without changing the existing route mode', () => {
  assert.match(view, /<a-radio-button value="portfolio">\{\{ \$t\('strategyV2.backtest.mode.portfolio'\) \}\}/)
  const expected = {
    'en-US': 'Strategy Backtest',
    'zh-CN': '策略回测',
    'zh-TW': '策略回測',
    'ar-SA': 'اختبار الاستراتيجية بأثر رجعي',
    'de-DE': 'Strategie-Backtest',
    'fr-FR': 'Backtest de stratégie',
    'ja-JP': '戦略バックテスト',
    'ko-KR': '전략 백테스트',
    'ru-RU': 'Бэктест стратегии',
    'th-TH': 'ทดสอบกลยุทธ์ย้อนหลัง',
    'vi-VN': 'Kiểm thử chiến lược'
  }
  for (const [language, label] of Object.entries(expected)) {
    const messages = { ...strategyMessages[language], ...generatedMessages[language] }
    assert.equal(messages['strategyV2.backtest.mode.portfolio'], label, language)
  }
})

test('strategy evolution has one navigation entry, not a duplicate toolbar action', () => {
  const template = compiler.parseComponent(view).template.content
  assert.deepEqual(compiler.compile(template).errors, [])
  assert.equal((template.match(/\$t\('strategyEvolution.tab'\)/g) || []).length, 1)
  assert.match(template, /<a-radio-button value="evolution">/)
})

test('toolbar statistics center their contents with a shared text line height', () => {
  assert.match(styles, /\.hero-stat \{[^}]*align-items: center;[^}]*line-height: 20px;[^}]*white-space: nowrap;/)
  assert.match(styles, /\.hero-stat strong \{[^}]*line-height: inherit;/)
})

test('empty-state universe link sits below its label instead of creating a second column', () => {
  assert.match(styles, /\.empty-preview-card > \.backtest-universe-preview \{[^}]*grid-column: 1;[^}]*grid-row: 2;/)
})
