import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { join, relative } from 'node:path'
import { flattenMessages, loadRuntimeOverrides } from '../../scripts/runtime-locales.mjs'
import { loadCoreLocale, localeTargets, placeholdersMatch, isTranslatableText } from '../../scripts/i18n-utils.mjs'
import { isInvariantMessage } from '../../scripts/i18n-invariant-messages.mjs'
import { auditFeedbackSource } from '../../scripts/i18n-feedback-audit.mjs'
import { buildChartLocale, chartLocaleKeys } from '../../src/utils/chartLocale.mjs'
import assetHome from '../../src/locales/asset-overview.js'

const root = fileURLToPath(new URL('../../', import.meta.url))
const compose = await loadRuntimeOverrides()
const messages = Object.fromEntries(['en-US', ...Object.keys(localeTargets)].map(lang => [lang, {
  ...loadCoreLocale(join(root, 'src/locales/lang'), lang).locale,
  ...compose(lang)
}]))
const flattened = Object.fromEntries(Object.entries(messages).map(([lang, map]) => [lang, flattenMessages(map)]))

test('audit covers every runtime feature bundle, nested parameter and interpolation', () => {
  const english = flattened['en-US']
  for (const lang of Object.keys(localeTargets)) {
    for (const [key, source] of Object.entries(english)) {
      const target = flattened[lang][key]
      assert.equal(typeof target, typeof source, `${lang}: ${key}`)
      if (typeof source === 'string') assert.ok(placeholdersMatch(source, target), `${lang}: ${key}`)
    }
    for (const key of [
      'aiToken.title', 'agentConnect.guideTitle', 'researchComposer.title',
      'dataGovernance.title', 'researchTask.heading', 'advertisements.title',
      'strategyBuilder.params.stop_loss_price.description',
      'strategyBuilder.params.timeLimitExitFraction.description'
    ]) {
      assert.equal(typeof english[key], 'string', key)
      assert.notEqual(flattened[lang][key], english[key], `${lang}: ${key} fell back to English`)
    }
  }
})

test('flattened audit values match Vue I18n path precedence and aliases', () => {
  const require = createRequire(import.meta.url)
  const Vue = require('vue')
  const VueI18n = require('vue-i18n')
  Vue.use(VueI18n)
  const sample = { 'a.b': 'flat', a: { b: 'nested', c: 'child' }, 'standalone.label': 'literal' }
  const i18n = new VueI18n({ locale: 'sample', messages: { sample }, silentTranslationWarn: true })
  for (const [key, text] of Object.entries(flattenMessages(sample))) assert.equal(i18n.t(key), text)
  for (const map of Object.values(flattened)) {
    assert.equal(map['strategyBuilder.params.stopLossPrice.description'], map['strategyBuilder.params.stop_loss_price.description'])
    assert.equal(map['strategyBuilder.params.timeLimitExitFraction.label'], map['strategyBuilder.params.time_limit_exit_fraction.label'])
  }
})

test('brand exceptions do not hide changed text or apply native shared terms to other languages', () => {
  assert.equal(isInvariantMessage('ko-KR', 'brokerAccounts.forthright.name', 'Forthright'), true)
  assert.equal(isInvariantMessage('ko-KR', 'brokerAccounts.forthright.name', 'Connect Forthright'), false)
  assert.equal(isInvariantMessage('de-DE', 'researchComposer.symbol', 'Symbol'), true)
  assert.equal(isInvariantMessage('ko-KR', 'researchComposer.symbol', 'Symbol'), false)
  assert.equal(isInvariantMessage('ko-KR', 'aiToken.title', 'AI models & billing'), false)
  assert.equal(isInvariantMessage('ko-KR', 'universeManager.deleteConfirm', flattened['en-US']['universeManager.deleteConfirm']), false)
  assert.equal(isInvariantMessage('fr-FR', 'fastAnalysis.metricPart.options', 'Options'), true)
  assert.equal(isInvariantMessage('fr-FR', 'fastAnalysis.metricPart.options', 'Options trading is unavailable'), false)
})

test('legacy equality lists cannot hide untranslated feature copy', () => {
  const untranslated = []
  for (const lang of Object.keys(localeTargets)) {
    for (const [key, source] of Object.entries(flattened['en-US'])) {
      if (flattened[lang][key] === source && isTranslatableText(source) && !isInvariantMessage(lang, key, source)) {
        untranslated.push(`${lang}: ${key}`)
      }
    }
  }
  assert.deepEqual(untranslated, [])
})

test('translated technical guidance preserves implementation references and formula parameters', () => {
  for (const lang of ['de-DE', 'fr-FR', 'ja-JP', 'ko-KR', 'ar-SA', 'ru-RU', 'th-TH', 'vi-VN']) {
    const text = flattened[lang]['fastAnalysis.indicatorsProSubtitle']
    for (const term of ['MarketDataCollector._calculate_indicators', 'RSI(14)', 'MACD(12,26,9)', 'SMA(20)', 'ATR(14)', 'docs/INDICATOR_DEFINITIONS_CN.md']) {
      assert.ok(text.includes(term), `${lang}: technical reference ${term}`)
    }
  }
})

function files (dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === 'locales' ? [] : files(path)
    return /\.(vue|jsx|js|mjs)$/.test(entry.name) ? [path] : []
  })
}

test('literal translation calls resolve instead of displaying missing keys', () => {
  const dictionary = { ...flattened['en-US'], ...flattenMessages({ assetHome }) }
  const missing = []
  for (const file of files(join(root, 'src'))) {
    const source = readFileSync(file, 'utf8')
    for (const match of source.matchAll(/(?:\$t|\bt|\btr|\bi18nRender)\(\s*['"]([A-Za-z][\w.-]*\.[\w.-]+)['"]\s*(?=[,)])/g)) {
      if (!(match[1] in dictionary)) missing.push(`${relative(root, file)}: ${match[1]}`)
    }
    for (const match of source.matchAll(/\b(?:labelKey|descriptionKey)\s*:\s*['"]([\w.-]+)['"]/g)) {
      if (!(match[1] in dictionary)) missing.push(`${relative(root, file)}: ${match[1]}`)
    }
  }
  assert.deepEqual(missing, [])
})

test('feedback audit detects fallback, notification and conditional branch omissions', () => {
  const findings = auditFeedbackSource(`
    this.$message.error(response.msg || 'Load failed')
    this.$notification.success({ message: translated ? this.$t('title') : 'Welcome', description: 'Welcome back' })
    this.loginError = response.msg || 'Login failed'
    this.$message.success(this.$t('saved') || 'Saved')
    this.$notification.error({ message: this.i18nText('failed', 'Failed') })
    this.$message.error(response.msg)
  `)
  assert.deepEqual(findings.map(item => item.text), ['Load failed', 'Welcome', 'Welcome back', 'Login failed'])
})

test('chart OHLC labels use financial terms in every supported language', () => {
  for (const [lang, map] of Object.entries(flattened)) {
    for (const key of Object.values(chartLocaleKeys)) assert.equal(typeof map[key], 'string', `${lang}: ${key}`)
    const labels = buildChartLocale(key => map[key])
    assert.equal(Object.keys(labels).length, 8)
    if (lang !== 'en-US') assert.notEqual(labels.open, 'Open: ', lang)
  }
  const ko = buildChartLocale(key => flattened['ko-KR'][key])
  assert.equal(ko.open, '시가: ')
  assert.equal(ko.high, '고가: ')
  assert.equal(ko.volume, '거래량: ')
  assert.equal(buildChartLocale(key => flattened['ja-JP'][key]).volume, '出来高: ')
})

test('toast, dialog and inline error messages use localization in every frontend script', () => {
  const untranslated = []
  for (const file of files(join(root, 'src'))) {
    const source = readFileSync(file, 'utf8')
    for (const finding of auditFeedbackSource(source, { vue: file.endsWith('.vue') })) {
      // These components store a locale key and translate it when rendering the error.
      if (finding.field && finding.text in flattened['en-US'] && source.includes(`$t(${finding.field}`)) continue
      // This state flag is never rendered as text; the template uses its own localized message.
      if (file.endsWith('CryptoLiquidityArena.vue') && finding.field === 'error' && finding.text === 'ORDER_BOOK_UNAVAILABLE') continue
      untranslated.push(`${relative(root, file)}:${finding.line}: ${finding.text}`)
    }
  }
  assert.deepEqual(untranslated, [])
})
