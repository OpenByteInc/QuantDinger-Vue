import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import { createRequire } from 'node:module'
import { guardLocaleMutations, normalizeLocale } from '../../src/locales/localeSecurity.mjs'

const require = createRequire(import.meta.url)
const Vue = require('vue')
const VueI18n = require('vue-i18n')
const source = ['overrides.js', 'index.js']
  .map(file => fs.readFileSync(new URL(`../../src/locales/${file}`, import.meta.url), 'utf8')).join('\n')
  .replace(/^import .* from '\.\/overrides'\r?$/m, '')

const languages = ['en-US', 'ar-SA', 'de-DE', 'fr-FR', 'ja-JP', 'ko-KR', 'ru-RU', 'th-TH', 'vi-VN', 'zh-CN', 'zh-TW']

test('desktop pages and body-mounted overlays opt out of automatic translation', () => {
  const html = fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8')
  assert.match(html, /<html\b[^>]*translate="no"/)
  assert.match(html, /<meta name="google" content="notranslate"/)
  assert.match(html, /<body\b[^>]*class="[^"]*\bnotranslate\b/)
})

function loadRuntime () {
  const writes = []
  const updates = []
  const attributes = {}
  const context = {
    Vue, VueI18n, guardLocaleMutations, normalizeLocale,
    storage: { set: (...args) => writes.push(args) },
    moment: { updateLocale: (...args) => updates.push(args) },
    document: {
      documentElement: { setAttribute: (key, value) => { attributes[key] = value } },
      body: { setAttribute () {}, classList: { toggle () {} } }
    },
    enUS: { base: 'en-US' },
    assetHome: { title: 'en-US' },
    bases: Object.fromEntries(languages.map(lang => [lang, {
      base: lang, momentName: lang, momentLocale: { week: { dow: 1 } }
    }]))
  }
  const bundles = []
  const script = source.replace(/^import (.+) from ['"][^'"]+['"]\r?$/gm, (_, names) => {
    for (const name of names.match(/[A-Za-z_][A-Za-z_0-9]*/g)) {
      if (Object.hasOwn(context, name)) continue
      bundles.push(name)
      context[name] = Object.fromEntries(languages.map(lang => [lang, { [name]: lang }]))
    }
    return ''
  }).replace(/import\('\.\/lang\/([^']+)\.js'\)/g, (_, lang) => `Promise.resolve({ default: bases['${lang}'] })`)
    .replace('import(`./asset-overview/${lang}.js`)', 'Promise.resolve({ default: { title: lang } })')
    .replace(/export default i18n/, '')
    .replace(/export (async function|function|const) /g, '$1 ')

  for (const lang of languages) {
    context.generatedLocaleOverrides[lang].auditLabel = 'generated'
    context.watchlistAssetMessages[lang].auditLabel = 'watchlist'
    context.gridOrderAuditMessages[lang].auditLabel = 'reviewed'
    context.generatedLocaleOverrides[lang].reportLabel = 'generated'
    context.professionalReportOverrides[lang].reportLabel = 'reviewed'
    context.generatedLocaleOverrides[lang].broken = '\uFFFD'
    Object.assign(context.generatedLocaleOverrides[lang], JSON.parse('{"nested":{"__proto__":{"polluted":true},"safe":"OK"}}'))
  }
  delete context.forthrightMessages['fr-FR']
  delete context.researchTaskMessages['fr-FR']
  const runtime = vm.runInNewContext(`${script}\n;({ i18n, loadLanguageAsync });`, context)
  return { ...runtime, bases: context.bases, bundles, writes, updates, attributes }
}

const plain = value => JSON.parse(JSON.stringify(value))

test('all eleven locales use the same overrides on initial, lazy and cached loads', async () => {
  const { i18n, loadLanguageAsync, bundles, updates, attributes } = loadRuntime()
  const initial = plain(i18n.getLocaleMessage('en-US'))
  await loadLanguageAsync('en-US')
  assert.deepEqual(plain(i18n.getLocaleMessage('en-US')), initial)

  for (const lang of languages) {
    await loadLanguageAsync(lang)
    const first = plain(i18n.getLocaleMessage(lang))
    assert.equal(first.base, lang)
    assert.equal(first.assetHome.title, lang)
    for (const name of bundles) {
      const fallback = lang === 'fr-FR' && ['forthrightMessages', 'researchTaskMessages'].includes(name)
      assert.equal(first[name], fallback ? 'en-US' : lang, `${lang}: ${name}`)
    }
    assert.equal(first.auditLabel, 'reviewed')
    assert.equal(first.reportLabel, 'reviewed')
    await loadLanguageAsync(lang)
    assert.deepEqual(plain(i18n.getLocaleMessage(lang)), first)
    await loadLanguageAsync(lang === 'en-US' ? 'zh-CN' : 'en-US')
    await loadLanguageAsync(lang)
    assert.deepEqual(plain(i18n.getLocaleMessage(lang)), first)
    assert.equal(attributes.dir, lang === 'ar-SA' ? 'rtl' : 'ltr')
  }
  assert.equal(updates.length, languages.length - 1)
})

test('a failed locale download leaves the applied language and preference intact and can be retried', async () => {
  const { i18n, loadLanguageAsync, writes, bases, attributes } = loadRuntime()
  await loadLanguageAsync('ar-SA')
  const chinese = bases['zh-CN']
  Object.defineProperty(bases, 'zh-CN', { configurable: true, get () { throw new Error('offline') } })
  assert.equal(await loadLanguageAsync('zh-CN'), null)
  assert.equal(i18n.locale, 'ar-SA')
  assert.equal(attributes.dir, 'rtl')
  assert.deepEqual(writes, [['lang', 'ar-SA']])
  Object.defineProperty(bases, 'zh-CN', { value: chinese })
  assert.equal(await loadLanguageAsync('zh-CN'), 'zh-CN')
  assert.equal(attributes.dir, 'ltr')
})

test('a delayed locale load cannot undo a later language selection', async () => {
  const { i18n, loadLanguageAsync, writes } = loadRuntime()
  const slow = loadLanguageAsync('ar-SA')
  await loadLanguageAsync('en-US')
  assert.equal(await slow, null)
  assert.equal(i18n.locale, 'en-US')
  assert.deepEqual(writes.at(-1), ['lang', 'en-US'])
})

test('malformed translations and prototype keys stay filtered after reloads', async () => {
  const { i18n, loadLanguageAsync } = loadRuntime()
  for (const lang of ['en-US', 'zh-CN', 'zh-CN']) {
    await loadLanguageAsync(lang)
    const messages = i18n.getLocaleMessage(lang)
    assert.equal(Object.hasOwn(messages, 'broken'), false)
    assert.deepEqual(plain(messages.nested), { safe: 'OK' })
    assert.equal(Object.prototype.polluted, undefined)
  }
})

test('invalid language requests normalize before storage and message mutation', async () => {
  const { i18n, loadLanguageAsync, writes } = loadRuntime()
  for (const value of ['__proto__', 'constructor', 'unknown', null, {}]) {
    assert.equal(await loadLanguageAsync(value), 'en-US')
    assert.equal(i18n.locale, 'en-US')
    assert.deepEqual(writes.at(-1), ['lang', 'en-US'])
  }
})
