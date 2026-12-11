import creditTopupMessages from './credit-topup'
import factorLabMessages from './lang/factor-lab'
import forthrightMessages from './lang/forthright'
import advertisementMessages from './lang/advertisements'
import researchTaskMessages from './lang/research-tasks'
import Vue from 'vue'
import VueI18n from 'vue-i18n'
import { guardLocaleMutations, normalizeLocale } from './localeSecurity.mjs'
import storage from 'store'
import moment from 'moment'
import enUS from './lang/en-US'
import copilotOverrides from './copilot-overrides'
import profileSecurityMessages from './lang/profile-security'
import brokerAccountWorkspaceMessages from './lang/broker-account-workspace'
import strategyV2Messages from './lang/strategy-v2'
import strategyLaunchMessages from './lang/strategy-launch'
import fundamentalSyncMessages from './lang/fundamental-sync'
import fundamentalExpansionMessages from './lang/fundamental-expansion'
import dataGovernanceMessages from './lang/data-governance'
import agentConnectMessages from './lang/agent-connect'
import aiTokenMessages from './lang/ai-token-billing'
import strategyLiveRiskMessages, { gridOrderAuditMessages } from './lang/strategy-live-risk'
import robotBuilderMessages from './lang/robot-builder-overrides'
import billingPaymentMessages from './billing-payment-overrides'
import referralRewardMessages from './referral-reward-overrides'
import adminOrderMessages from './admin-order-overrides'
import strategyTradeRecordMessages from './lang/strategy-trade-records'
import quickTradeRecordMessages from './quick-trade-records'
import manualOrderMessages from './manual-order'
import chartTypeMessages from './chart-type-overrides'
import dingerMessages from './dinger-chart'
import aiDecisionFilterMessages from './ai-decision-filter-overrides'
import generatedLocaleOverrides from './generated-locale-overrides'
import uxOverrides from './ux-overrides'
import copilotCallsiteOverrides from './copilot-callsite-overrides'
import reviewedUiOverrides from './reviewed-ui-overrides'
import professionalReportOverrides from './professional-report-overrides'
import backtestRangeOverrides from './backtest-range-overrides'
import settingsResearchOverrides from './settings-research-overrides'
import settingsRuntimeOverrides from './settings-runtime-overrides'
import strategyBuilderOverrides from './strategy-builder-overrides'
import currentFeatureOverrides from './lang/current-feature-overrides'
import strategyEvolutionMessages from './lang/strategy-evolution'
import evolutionAiMessages from './lang/evolution-ai'
import quickTradeSpotSellMessages from './lang/quick-trade-spot-sell'
import talibFactorMessages from './lang/talib-factors'
import factorResearchMessages from './lang/factor-research-factors'
import factorLibraryEnhancementMessages from './lang/factor-library-enhancements'
import factorLibraryCustomMessages from './lang/factor-library-custom'
import backtestWorkbenchMessages from './lang/backtest-workbench'
import strategyReviewMessages from './lang/strategy-review'
import quickTradeFloatingMessages from './lang/quick-trade-floating'
import quickTradeLiquidityArenaMessages from './lang/quick-trade-liquidity-arena'
import quickTradeWorkflowMessages from './lang/quick-trade-workflow'
import accountSyncMessages from './lang/account-sync'
import quickTradeProtectionMessages from './lang/quick-trade-protection'
import settingsFeatureMessages from './settings-feature-overrides'
import settingsAiMessages from './settings-ai-overrides'
import settingsTradingMessages from './settings-trading-overrides'
import settingsSecurityMessages from './settings-security-overrides'
import strategyRunMessages from './strategy-run-overrides'
import agentManagementMessages from './agent-management-overrides'
import zhTwProductMessages from './zh-tw-product-overrides'
import navigationMessages from './navigation-overrides'
import bitgetAccountModeMessages from './lang/bitget-account-mode'
import binanceTradFiAgreementMessages from './lang/binance-tradfi-agreement'
import aiSkillsTaxonomyMessages from './lang/ai-skills-taxonomy'
import factorResearchUniverseMessages from './lang/factor-research-universe'
import aiAnalysisWorkbenchMessages from './ai-analysis-workbench-overrides'
import settingsUniverseManagementMessages from './settings-universe-management-overrides'
import tradingVenueSettingsMessages from './lang/trading-venue-settings'
import indicatorWorkspaceLayoutMessages from './lang/indicator-workspace-layout'
import venueResearchCopyOverrides from './venue-research-copy-overrides'
import marketCatalogMessages from './market-catalog-overrides'
import marketShareMessages from './market-share-overrides'
import humanCompletionOverrides from './human-completion-overrides'
import reviewedRoundTwoOverrides from './reviewed-round-two-overrides'
import reviewedStrategyReviewOverrides from './reviewed-strategy-review-overrides'
import strategyEvolutionReportMessages from './lang/strategy-evolution-report'
import watchlistAssetMessages from './lang/watchlist-assets'
import notificationSoundMessages from './lang/notification-sound'
import researchComposerMessages from './lang/research-composer'
import strategyOnboardingMessages from './strategy-onboarding-overrides'
import featureCompletionMessages from './feature-completion-overrides'
import legacyFeatureCompletionMessages from './legacy-feature-completion.json'
import uiCompletionMessages from './lang/ui-completion'
import uiFeedbackMessages from './lang/ui-feedback'
import backtestReplayMessages from './lang/backtest-replay'

Vue.use(VueI18n)

export const defaultLang = 'en-US'

function localeOverrides (lang) {
  return {
    ...(backtestReplayMessages[lang] || backtestReplayMessages['en-US']),
    ...(copilotOverrides[lang] || {}),
    ...(profileSecurityMessages[lang] || {}),
    ...(brokerAccountWorkspaceMessages[lang] || {}),
    ...(forthrightMessages[lang] || forthrightMessages['en-US']),
    ...(strategyV2Messages[lang] || {}),
    ...(strategyLaunchMessages[lang] || {}),
    ...(fundamentalSyncMessages[lang] || {}),
    ...(dataGovernanceMessages[lang] || dataGovernanceMessages['en-US']),
    ...(fundamentalExpansionMessages[lang] || fundamentalExpansionMessages['en-US']),
    ...(agentConnectMessages[lang] || agentConnectMessages['en-US']),
    ...(aiTokenMessages[lang] || aiTokenMessages['en-US']),
    ...(strategyLiveRiskMessages[lang] || {}),
    ...(robotBuilderMessages[lang] || {}),
    ...(billingPaymentMessages[lang] || {}),
    ...(referralRewardMessages[lang] || {}),
    ...(adminOrderMessages[lang] || {}),
    ...(strategyTradeRecordMessages[lang] || {}),
    ...(quickTradeRecordMessages[lang] || {}),
    ...(manualOrderMessages[lang] || manualOrderMessages['en-US']),
    ...(chartTypeMessages[lang] || {}),
    ...(dingerMessages[lang] || {}),
    ...(aiDecisionFilterMessages[lang] || {}),
    ...(uxOverrides[lang] || {}),
    ...(copilotCallsiteOverrides[lang] || {}),
    ...(reviewedUiOverrides[lang] || {}),
    ...(backtestRangeOverrides[lang] || {}),
    ...(settingsResearchOverrides[lang] || {}),
    ...(settingsRuntimeOverrides[lang] || {}),
    ...(strategyBuilderOverrides[lang] || {}),
    ...(currentFeatureOverrides[lang] || {}),
    ...(strategyEvolutionMessages[lang] || {}),
    ...(quickTradeSpotSellMessages[lang] || {}),
    ...(talibFactorMessages[lang] || {}),
    ...(factorResearchMessages[lang] || {}),
    ...(factorLabMessages[lang] || {}),
    ...(factorLibraryEnhancementMessages[lang] || {}),
    ...(factorLibraryCustomMessages[lang] || {}),
    ...(backtestWorkbenchMessages[lang] || {}),
    ...(strategyReviewMessages[lang] || {}),
    ...(quickTradeFloatingMessages[lang] || {}),
    ...(quickTradeLiquidityArenaMessages[lang] || {}),
    ...(quickTradeWorkflowMessages[lang] || {}),
    ...(accountSyncMessages[lang] || {}),
    ...(quickTradeProtectionMessages[lang] || {}),
    ...(settingsFeatureMessages[lang] || {}),
    ...(zhTwProductMessages[lang] || {}),
    ...(navigationMessages[lang] || {}),
    ...(bitgetAccountModeMessages[lang] || {}),
    ...(binanceTradFiAgreementMessages[lang] || {}),
    ...(aiSkillsTaxonomyMessages[lang] || {}),
    ...(generatedLocaleOverrides[lang] || {}),
    ...(professionalReportOverrides[lang] || {}),
    ...(factorResearchUniverseMessages[lang] || {}),
    ...(aiAnalysisWorkbenchMessages[lang] || {}),
    ...(settingsUniverseManagementMessages[lang] || {}),
    ...(tradingVenueSettingsMessages[lang] || {}),
    ...(indicatorWorkspaceLayoutMessages[lang] || {}),
    ...(venueResearchCopyOverrides[lang] || {}),
    ...(marketCatalogMessages[lang] || {}),
    ...(marketShareMessages[lang] || {}),
    ...(settingsAiMessages[lang] || {}),
    ...(settingsTradingMessages[lang] || {}),
    ...(settingsSecurityMessages[lang] || {}),
    ...(humanCompletionOverrides[lang] || {}),
    ...(reviewedRoundTwoOverrides[lang] || {}),
    ...(reviewedStrategyReviewOverrides[lang] || {}),
    ...(strategyRunMessages[lang] || {}),
    ...(agentManagementMessages[lang] || {}),
    ...(strategyEvolutionReportMessages[lang] || {}),
    ...(evolutionAiMessages[lang] || {}),
    ...(watchlistAssetMessages[lang] || {}),
    ...(notificationSoundMessages[lang] || {}),
    ...(researchComposerMessages[lang] || researchComposerMessages['en-US']),
    ...(strategyOnboardingMessages[lang] || {}),
    ...(gridOrderAuditMessages[lang] || {}),
    ...(advertisementMessages[lang] || advertisementMessages['en-US']),
    ...(researchTaskMessages[lang] || researchTaskMessages['en-US']),
    ...(featureCompletionMessages[lang] || {}),
    ...(legacyFeatureCompletionMessages[lang] || {}),
    ...(uiCompletionMessages[lang] || {}),
    ...(uiFeedbackMessages[lang] || {}),
    ...(creditTopupMessages[lang] || {})
  }
}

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

const loadedLanguages = [defaultLang]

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
  storage.set('lang', lang)
  if (i18n.locale === lang) {
    mergeLocaleOverrides(lang)
    return setI18nLanguage(lang)
  }

  if (!loadedLanguages.includes(lang)) {
    const loadLocale = localeLoaders[lang]
    if (!loadLocale) return setI18nLanguage(defaultLang)

    const msg = await loadLocale()
    const locale = sanitizeLocaleMessage({
      ...msg.default,
      ...localeOverrides(lang)
    })
    i18n.setLocaleMessage(lang, locale)
    loadedLanguages.push(lang)
    if (locale.momentName && locale.momentLocale) {
      moment.updateLocale(locale.momentName, locale.momentLocale)
    }
  }

  mergeLocaleOverrides(lang)
  return setI18nLanguage(lang)
}

export function i18nRender (key) {
  return i18n.t(`${key}`)
}

export default i18n
