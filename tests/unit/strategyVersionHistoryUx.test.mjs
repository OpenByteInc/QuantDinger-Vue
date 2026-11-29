import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import Vue from 'vue'
import VueI18n from 'vue-i18n'

Vue.use(VueI18n)

const source = readFileSync(new URL('../../src/views/strategy-ide/index.vue', import.meta.url), 'utf8')

test('each locale renders distinct version numbers in history and preview', () => {
  for (const locale of ['en-US', 'zh-CN', 'zh-TW', 'ar-SA', 'de-DE', 'fr-FR', 'ja-JP', 'ko-KR', 'ru-RU', 'th-TH', 'vi-VN']) {
    const messages = readFileSync(new URL(`../../src/locales/lang/${locale}.js`, import.meta.url), 'utf8')
    const label = messages.match(/"strategyIde.versionNumber":\s*("[^"]*")/)
    assert.ok(label, locale)
    const i18n = new VueI18n({ locale, messages: { [locale]: { 'strategyIde.versionNumber': JSON.parse(label[1]) } } })
    assert.match(i18n.t('strategyIde.versionNumber', { version: 2 }), /2/)
    assert.match(i18n.t('strategyIde.versionNumber', { version: 1 }), /1/)
    assert.notEqual(i18n.t('strategyIde.versionNumber', { version: 1 }), i18n.t('strategyIde.versionNumber', { version: 2 }))
    if (locale === 'zh-CN') assert.equal(i18n.t('strategyIde.versionNumber', { version: 2 }), '版本 2')
    if (locale === 'en-US') assert.equal(i18n.t('strategyIde.versionNumber', { version: 2 }), 'Version 2')
  }
  assert.match(source, /\$t\('strategyIde.versionNumber', \{ version: item.version_no \}\)/)
  assert.match(source, /\$t\('strategyIde.versionNumber', \{ version: scriptVersionPreview.version_no \}\)/)
})

test('strategy version preview opens in a modal instead of below the full history list', () => {
  const drawerStart = source.indexOf('<a-drawer\n      :visible="showVersionDrawer"')
  const drawerEnd = source.indexOf('</a-drawer>', drawerStart)
  const modalStart = source.indexOf('<a-modal\n      :visible="!!scriptVersionPreview"')

  assert.ok(drawerStart >= 0)
  assert.ok(drawerEnd > drawerStart)
  assert.ok(modalStart > drawerEnd)
  assert.doesNotMatch(source.slice(drawerStart, drawerEnd), /class="code-version-preview"/)
  assert.match(source, /script-version-preview-modal/)
})

test('strategy version preview exposes request progress and ignores stale responses', () => {
  assert.match(source, /:loading="previewingScriptVersionId === item\.id"/)
  assert.match(source, /this\.previewingScriptVersionId = item\.id/)
  assert.match(source, /if \(this\.previewingScriptVersionId !== item\.id\) return/)
})

test('strategy version preview renders a responsive code viewer with stable line numbers', () => {
  assert.match(source, /scriptVersionPreviewLines \(\)/)
  assert.match(source, /v-for="\(line, index\) in scriptVersionPreviewLines"/)
  assert.match(source, /class="code-version-viewer__number"/)
  assert.match(source, /\.code-version-viewer \{[\s\S]*?overflow: auto;[\s\S]*?scrollbar-width: thin;/)
})
