import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const languages = ['en-US', 'zh-CN', 'zh-TW', 'ja-JP', 'ko-KR', 'de-DE', 'fr-FR', 'ar-SA', 'ru-RU', 'vi-VN', 'th-TH']
const messages = async lang => {
  const path = lang === 'en-US' ? 'asset-overview.js' : 'asset-overview/' + lang + '.js'
  const source = readFileSync(new URL('../../src/locales/' + path, import.meta.url))
  return (await import('data:text/javascript;base64,' + source.toString('base64'))).default
}

test('each portfolio locale has its own complete copy and matching interpolation parameters', async () => {
  const english = await messages('en-US')
  const params = text => (text.match(/\{\w+\}/g) || []).sort()
  for (const lang of languages.slice(1)) {
    const translated = await messages(lang)
    assert.deepEqual(Object.keys(translated).sort(), Object.keys(english).sort(), lang)
    for (const [key, value] of Object.entries(english)) {
      if (typeof value !== 'string') continue
      const text = translated[key]
      assert.ok(text.trim() && !text.includes('\uFFFD'), lang + '.' + key)
      assert.deepEqual(params(text), params(value), lang + '.' + key)
    }
    assert.notEqual(translated.reviewPrompt, english.reviewPrompt)
    assert.notEqual(translated.fillsNote, english.fillsNote)
  }
})
