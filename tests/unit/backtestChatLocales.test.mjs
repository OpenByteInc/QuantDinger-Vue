import assert from 'node:assert/strict'
import test from 'node:test'
import Vue from 'vue'
import VueI18n from 'vue-i18n'
import messages from '../../src/locales/lang/backtest-chat.js'
import strategyMessages from '../../src/locales/lang/strategy-v2.js'

Vue.use(VueI18n)

const languages = ['en-US', 'zh-CN', 'zh-TW', 'ar-SA', 'de-DE', 'fr-FR', 'ja-JP', 'ko-KR', 'ru-RU', 'th-TH', 'vi-VN']
const english = messages['en-US']
const placeholders = text => (text.match(/\{\w+\}/g) || []).sort()

test('backtest assistant covers all supported languages without dropping message keys', () => {
  assert.deepEqual(Object.keys(messages).sort(), [...languages].sort())
})

for (const language of languages) {
  test(`backtest assistant ${language} preserves placeholders and reaches the runtime bundle`, () => {
    const entries = messages[language]
    assert.deepEqual(Object.keys(entries).sort(), Object.keys(english).sort())
    for (const [key, text] of Object.entries(entries)) {
      assert.equal(typeof text, 'string', key)
      assert.ok(text.trim(), key)
      assert.doesNotMatch(text, /\uFFFD/, key)
      assert.deepEqual(placeholders(text), placeholders(english[key]), key)
      assert.equal(strategyMessages[language][key], text, key)
      if (language !== 'en-US') assert.notEqual(text, english[key], `${language}: ${key}`)
    }
    const i18n = new VueI18n({ locale: language, fallbackLocale: false, messages })
    const revision = i18n.t('backtestChat.experimentRevisePrompt', { title: 'Example 42', reason: 'Example failure' })
    assert.ok(revision.includes('Example 42'))
    assert.ok(revision.includes('Example failure'))
    assert.ok(revision.includes('\n'))
    assert.deepEqual(placeholders(revision), [])
    const coverage = i18n.t('backtestChat.coverage', { included: 11, total: 23 })
    assert.ok(coverage.includes('11'))
    assert.ok(coverage.includes('23'))
    assert.deepEqual(placeholders(coverage), [])
  })
}
