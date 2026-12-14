import Vue from 'vue'
import assetHome from './asset-overview'
import VueI18n from 'vue-i18n'
import { guardLocaleMutations, normalizeLocale } from './localeSecurity.mjs'
import storage from 'store'
import moment from 'moment'
import enUS from './lang/en-US'
import { englishOverrides, loadOverrides } from './overrides'

Vue.use(VueI18n)

export const defaultLang = 'en-US'
const packs = new Map([[defaultLang, { ...englishOverrides, assetHome }]])
const localeOverrides = lang => packs.get(lang)
let languageRequest = 0

const messages = {
  [defaultLang]: sanitizeLocaleMessage({ ...enUS, ...localeOverrides(defaultLang) })
}

const localeLoaders = {
  'ar-SA': () => import('./lang/ar-SA.js'),
  'de-DE': () => import('./lang/de-DE.js'),
  'fr-FR': () => import('./lang/fr-FR.js'),
  'ja-JP': () => import('./lang/ja-JP.js'),
  'ko-KR': () => import('./lang/ko-KR.js'),
  'ru-RU': () => import('./lang/ru-RU.js'),
  'th-TH': () => import('./lang/th-TH.js'),
  'vi-VN': () => import('./lang/vi-VN.js'),
  'zh-CN': () => import('./lang/zh-CN.js'),
  'zh-TW': () => import('./lang/zh-TW.js')
}

const supportedLanguages = [defaultLang, ...Object.keys(localeLoaders)]
const i18n = guardLocaleMutations(new VueI18n({
  silentTranslationWarn: true,
  silentFallbackWarn: true,
  locale: defaultLang,
  fallbackLocale: defaultLang,
  messages
}), supportedLanguages)

function sanitizeLocaleMessage (message) {
  if (Array.isArray(message)) {
    return message
      .map(item => sanitizeLocaleMessage(item))
      .filter(item => item !== undefined)
  }

  if (message && typeof message === 'object') {
    return Object.keys(message).reduce((result, key) => {
      if (['__proto__', 'constructor', 'prototype'].includes(key)) return result
      const value = sanitizeLocaleMessage(message[key])
      if (value !== undefined) {
        result[key] = value
      }
      return result
    }, {})
  }

  if (typeof message === 'string') {
    return message.includes('\uFFFD') ? undefined : message
  }

  return message
}

function setI18nLanguage (lang) {
  i18n.locale = lang
  const html = document.documentElement
  const isRtl = /^ar/i.test(lang)
  if (html) {
    html.setAttribute('lang', lang)
    html.setAttribute('dir', isRtl ? 'rtl' : 'ltr')
  }
  if (document.body) {
    document.body.setAttribute('dir', isRtl ? 'rtl' : 'ltr')
    document.body.classList.toggle('rtl', isRtl)
  }
  return lang
}

function mergeLocaleOverrides (lang) {
  i18n.setLocaleMessage(lang, {
    ...(i18n.getLocaleMessage(lang) || {}),
    ...sanitizeLocaleMessage(localeOverrides(lang))
  })
}

export async function loadLanguageAsync (lang = defaultLang) {
  lang = normalizeLocale(lang, supportedLanguages, defaultLang)
  const request = ++languageRequest
  if (!packs.has(lang)) {
    const loadLocale = localeLoaders[lang]
    if (!loadLocale) return null

    let loaded
    try {
      loaded = await Promise.all([loadLocale(), loadOverrides(lang), import(`./asset-overview/${lang}.js`)])
    } catch {
      if (request === languageRequest) setI18nLanguage(i18n.locale)
      return null
    }
    if (request !== languageRequest) return null
    const [msg, overrides, assets] = loaded
    packs.set(lang, { ...overrides, assetHome: assets.default })
    const locale = sanitizeLocaleMessage({
      ...msg.default,
      ...localeOverrides(lang)
    })
    i18n.setLocaleMessage(lang, locale)
    if (locale.momentName && locale.momentLocale) {
      moment.updateLocale(locale.momentName, locale.momentLocale)
    }
  } else {
    mergeLocaleOverrides(lang)
  }

  storage.set('lang', lang)
  return setI18nLanguage(lang)
}

export function i18nRender (key) {
  return i18n.t(`${key}`)
}

export default i18n
