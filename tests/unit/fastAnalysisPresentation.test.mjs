import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  evidenceProviderTokens,
  formatEvidenceObservation,
  reportScenarios,
  researchOutlooks,
  resolveDecisionLabelKey,
  resolveMarketBiasLabelKey,
  resolveTradeActionLabelKey
} from '../../src/utils/fastAnalysisPresentation.js'

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

test('professional analysis has one canonical page and no hidden legacy renderer', () => {
  const page = read('src/views/ai-analysis/index.vue')
  const routes = read('src/config/router.config.js')
  const workbench = read('src/views/ai-analysis/components/CopilotWorkbench.vue')

  assert.doesNotMatch(page, /v-if="false"/)
  assert.doesNotMatch(page, /getEconomicCalendar|fastAnalyze|FastAnalysisReport/)
  assert.match(page, /<CopilotWorkbench/)
  assert.match(routes, /path: '\/ai-asset-analysis'[\s\S]*?import\('@\/views\/ai-analysis'\)/)
  assert.doesNotMatch(routes, /import\('@\/views\/ai-asset-analysis'\)/)
  assert.match(workbench, /<ProfessionalAnalysisReport/)
  assert.match(workbench, /ProfessionalAnalysisReport from '\.\/ProfessionalAnalysisReport\.vue'/)
  assert.doesNotMatch(workbench, /<FastAnalysisReport/)
})

test('professional report renders only the versioned evidence contract', () => {
  const report = read('src/views/ai-analysis/components/ProfessionalAnalysisReport.vue')

  assert.match(report, /professional_report_v1/)
  assert.match(report, /evidence_snapshot\?\.observations/)
  assert.match(report, /data_quality/)
  assert.match(report, /decision_profile/)
  assert.match(report, /risk_plan/)
  assert.match(report, /net_risk_reward/)
  assert.match(report, /scenarioTriggerLabel\(scenario\)/)
  assert.match(report, /claimKindLabel\(claim\.kind\)/)
  assert.match(report, /safeUrl\(item\.source_url\)/)
  assert.doesNotMatch(report, /trading_plan|detailed_analysis|crypto_factors|regime_performance/)
})

test('new requests explicitly negotiate the professional response contract', () => {
  const workbench = read('src/views/ai-analysis/components/CopilotWorkbench.vue')

  assert.match(workbench, /response_contract: 'professional_report_v1'/)
  assert.match(workbench, /fastAnalysis\.professionalResponseInvalid/)
  assert.match(workbench, /schema_version: 'professional_analysis_envelope_v1'/)
  assert.match(workbench, /professionalArtifact \(value\)/)
  assert.match(workbench, /value\.report \|\| value\.professional_report \|\| value/)
  assert.doesNotMatch(workbench, /msg\.report\.trading_plan|msg\.report\.market_data/)
  assert.match(workbench, /professionalAnalysisError \(e, fallback\)/)
  assert.match(workbench, /fastAnalysis\.professionalGenerationFailed/)
})

test('hold reports do not present risk reward as actionable', () => {
  const workbench = read('src/views/ai-analysis/components/CopilotWorkbench.vue')

  assert.match(workbench, /reportRiskReward \(msg\)[\s\S]*?=== 'HOLD'\) return '--'/)
  assert.match(workbench, /reportHasRrWarning \(msg\)[\s\S]*?=== 'HOLD'\) return false/)
  assert.match(workbench, /plan\.net_risk_reward \?\? plan\.gross_risk_reward/)
})

test('symbol picker is restricted to the mandatory logical watchlist', () => {
  const workbench = read('src/views/ai-analysis/components/CopilotWorkbench.vue')
  const searchMethod = workbench.slice(
    workbench.indexOf('async doSymbolSearch (keyword)'),
    workbench.indexOf('handleSymbolChange (value)')
  )

  assert.doesNotMatch(searchMethod, /params\.market/)
  assert.match(searchMethod, /this\.symbolSearchKeyword/)
  assert.doesNotMatch(searchMethod, /searchSymbols|searchAssets|inferSymbolFromText/)
  assert.match(workbench, /selectableSymbols \(\)[\s\S]*?\[\.\.\.this\.watchlist\]/)
  assert.match(workbench, /const plainTicker = value\.trim\(\)\.match/)
  assert.ok(
    workbench.indexOf('const marketPair = value.match') < workbench.indexOf('const pair = value.match'),
    'explicit market prefixes must be resolved before slash-pair inference'
  )
  assert.match(workbench, /FOREX: 'Forex'/)
  assert.match(workbench, /FUTURES: 'Futures'/)
})

test('professional report formats prices using the instrument quote currency', () => {
  const report = read('src/views/ai-analysis/components/ProfessionalAnalysisReport.vue')

  assert.match(report, /instrument\.quote_currency \|\| 'USD'/)
  assert.match(report, /formatMoney \(value\)/)
  assert.doesNotMatch(report, /<div class="price-value">\$\{\{/)
})

test('professional report translations cover contract, dimensions and evidence columns', () => {
  const overrides = read('src/locales/professional-report-overrides.js')

  for (const key of [
    'professionalContractRequired', 'analysisDimensions', 'scenarioAnalysis',
    'riskPlan', 'evidenceMetric', 'evidenceValue', 'evidenceSource',
    'dimension.technical', 'dimension.fundamental', 'dimension.crypto_market_structure'
  ]) {
    assert.ok(overrides.includes(`fastAnalysis.${key}`), `missing translation: fastAnalysis.${key}`)
  }
})

test('professional report localizes backend metric paths, enum values and generated scenarios', () => {
  const report = read('src/views/ai-analysis/components/ProfessionalAnalysisReport.vue')
  const overrides = read('src/locales/professional-report-overrides.js')

  assert.match(report, /metricPartLabel \(value\)/)
  assert.match(report, /providerLabel \(value\)/)
  assert.match(report, /scalarEvidenceValue \(value\)/)
  assert.match(report, /evidenceFormatOptions \(\)/)
  assert.match(report, /formatEvidenceObservation\(item, this\.evidenceFormatOptions\(\)\)/)
  assert.match(report, /price and evidence confirm the upside thesis\./)
  assert.match(report, /fastAnalysis\.scenarioTrigger/)

  for (const key of [
    'evidenceReferences', 'metricPart.signal_line', 'metricPart.operating_margin',
    'evidenceValueEnum.bearish_alignment', 'evidenceValueEnum.heuristic_estimate',
    'evidenceValueEnum.previous_20_bars',
    'evidenceValueEnum.form4_filing_activity_not_trade_direction',
    'metricPart.put_call_open_interest_ratio', 'provider.sec_edgar',
    'provider.gate_public', 'provider.ticker', 'provider.quantdinger',
    'provider.yfinance_yfinance_statements', 'provider.market_provider',
    'provider.coingecko', 'metricPart.open_interest_change_24h',
    'metricPart.long_short_ratio', 'unit.count', 'unit.ratio'
  ]) {
    assert.ok(overrides.includes(`fastAnalysis.${key}`), `missing translation: fastAnalysis.${key}`)
  }
})

test('evidence observations use financial semantics instead of blindly appending currency', () => {
  const options = { locale: 'en-US', shareLabel: 'share', countLabel: 'items', bpsLabel: 'bps' }

  assert.deepEqual(formatEvidenceObservation({
    metric: 'financial.latest_quarter.balance_sheet.total_assets',
    value: 148524000000,
    unit: 'USD',
    currency: 'USD'
  }, options), {
    display: '148.52B USD',
    exact: '148,524,000,000 USD',
    compacted: true
  })
  assert.equal(formatEvidenceObservation({ metric: 'financial.derived.profit_margin', value: 29.25, unit: 'percent' }, options).display, '29.25%')
  assert.equal(formatEvidenceObservation({ metric: 'crypto.funding_rate', value: 0.005, unit: 'percent' }, options).display, '0.005%')
  assert.equal(formatEvidenceObservation({ metric: 'financial.market_cap', value: 148524000000, unit: 'USD', currency: 'USD' }, options).display, '148.52B USD')
  assert.equal(formatEvidenceObservation({ metric: 'financial.eps', value: 21.995, unit: 'currency_per_share', currency: 'USD' }, options).display, '21.995 USD/share')
  assert.equal(formatEvidenceObservation({ metric: 'quote.price', value: 438.4, unit: 'price', currency: 'HKD' }, options).display, '438.40 HKD')
  assert.equal(formatEvidenceObservation({ metric: 'financial.pe_ratio', value: 14.95, unit: 'multiple' }, options).display, '14.95×')
  assert.equal(formatEvidenceObservation({ metric: 'indicator.rsi.value', value: 43.191, unit: 'percent' }, options).display, '43.191')
  assert.equal(formatEvidenceObservation({ metric: 'financial.inventory', value: 1250000000, unit: 'currency', currency: 'USD' }, options).display, '1.25B USD')
  assert.equal(formatEvidenceObservation({ metric: 'crypto.open_interest', value: 1250000, unit: 'contracts' }, options).display, '1.25M contracts')
  assert.equal(formatEvidenceObservation({ metric: 'financial.latest_date', value: '2026-06-30', unit: 'USD', currency: 'USD' }, options), null)
  assert.deepEqual(evidenceProviderTokens('finnhub+yfinance+yfinance statements'), ['finnhub', 'yfinance_statements'])
})

test('compact professional report summary hides inline evidence ids', () => {
  const workbench = read('src/views/ai-analysis/components/CopilotWorkbench.vue')

  assert.match(workbench, /reportSummary \(msg\)[\s\S]*?replace\(\/\\s\*\\\[/)
})

test('professional evidence table inherits report theme colors in dark mode', () => {
  const report = read('src/views/ai-analysis/components/ProfessionalAnalysisReport.vue')

  assert.match(report, /\.evidence-collapse \/deep\/ \.ant-collapse-header[\s\S]*?color: var\(--report-text\)/)
  assert.match(report, /\.evidence-collapse \/deep\/ \.ant-collapse-content[\s\S]*?background: var\(--report-bg\)/)
  assert.match(report, /\.evidence-row strong, \.evidence-row > span \{ color: var\(--report-text\)/)
  assert.match(report, /\.theme-dark \{[\s\S]*?--report-text:/)
  assert.doesNotMatch(report, /<a-progress|confidence-meter/)
  assert.match(report, /qualityPercent != null/)
})

test('professional loading workflow follows the active theme color', () => {
  const report = read('src/views/ai-analysis/components/ProfessionalAnalysisReport.vue')

  assert.doesNotMatch(report, /loadingScope" :key="item" color="blue"/)
  assert.match(report, /\.research-loading__mark[\s\S]*?var\(--primary-color/)
  assert.match(report, /\.research-stage\.is-active \.research-stage__icon[\s\S]*?var\(--primary-color/)
  assert.match(report, /\.research-scope \/deep\/ \.ant-tag[\s\S]*?var\(--primary-color/)
  assert.match(report, /getPropertyValue\('--primary-color'\)/)
})

test('professional evidence rows constrain long labels and observations', () => {
  const report = read('src/views/ai-analysis/components/ProfessionalAnalysisReport.vue')

  assert.match(report, /class="evidence-metric"/)
  assert.match(report, /:title="evidenceValueTitle\(item\)"/)
  assert.match(report, /\.evidence-head > \*, \.evidence-row > \* \{ min-width: 0; \}/)
  assert.match(report, /\.evidence-metric strong, \.evidence-metric small, \.evidence-provider[\s\S]*?text-overflow: ellipsis/)
  assert.match(report, /\.evidence-observed[\s\S]*?-webkit-line-clamp: 2/)
})

test('new research workflow copy is localized for every supported language', async () => {
  const { default: messages } = await import('../../src/locales/professional-report-overrides.js')
  const english = messages['en-US']
  const keys = Object.keys(english).filter(key => key.startsWith('fastAnalysis.loading') || key.startsWith('fastAnalysis.priceChart'))

  for (const [locale, localeMessages] of Object.entries(messages)) {
    for (const key of keys) assert.equal(typeof localeMessages[key], 'string', `${locale} missing ${key}`)
    if (locale !== 'en-US') {
      assert.notEqual(localeMessages['fastAnalysis.loadingTitle'], english['fastAnalysis.loadingTitle'], `${locale} loading title must be localized`)
      assert.notEqual(localeMessages['fastAnalysis.loadingActivity.risk'], english['fastAnalysis.loadingActivity.risk'], `${locale} risk activity must be localized`)
    }
  }
})

test('diagnose command uses the final curated translation layer', async () => {
  const { default: messages } = await import('../../src/locales/ai-analysis-workbench-overrides.js')
  const workbench = read('src/views/ai-analysis/components/CopilotWorkbench.vue')

  assert.equal(messages['zh-CN']['aiAssetAnalysis.copilot.diagnoseCommand'], '诊断 {market}:{symbol}')
  assert.equal(messages['zh-TW']['aiAssetAnalysis.copilot.diagnoseCommand'], '診斷 {market}:{symbol}')
  for (const localeMessages of Object.values(messages)) {
    assert.doesNotMatch(localeMessages['aiAssetAnalysis.copilot.diagnoseCommand'], /显示|數字/)
  }
  assert.match(workbench, /displayDiagnoseText \(value\)/)
  assert.match(workbench, /session\.title\) \|\| text\.untitled/)
  assert.match(workbench, /renderMarkdown\(displayDiagnoseText\(msg\.role === 'user' \? splitPastedText\(msg\.content\)\.content : msg\.content\)\)/)
})

test('professional reports support anonymous read-only snapshot links', () => {
  const workbench = read('src/views/ai-analysis/components/CopilotWorkbench.vue')
  const marketApi = read('src/api/market.js')
  const routes = read('src/config/router.config.js')
  const permission = read('src/permission.js')
  const publicPage = read('src/views/public-report/index.vue')

  assert.match(workbench, /type: 'share_report'/)
  assert.match(workbench, /createChatReportShare\(\{[\s\S]*?message_id: msg\.id/)
  assert.match(workbench, /navigator\.clipboard/)
  assert.match(marketApi, /ShareChatReport: '\/api\/ai\/chat\/report\/share'/)
  assert.match(routes, /path: '\/report\/share\/:token'/)
  assert.match(permission, /'PublicProfessionalReport'/)
  assert.match(publicPage, /<ProfessionalAnalysisReport :result="sharedResult"/)
  assert.match(publicPage, /getSharedChatReport\(this\.\$route\.params\.token\)/)
})

test('dimension evidence is prioritized so macro and market-specific sources remain visible', () => {
  const report = read('src/views/ai-analysis/components/ProfessionalAnalysisReport.vue')

  assert.match(report, /this\.dimensions\.flatMap\(item => item\.evidence_refs \|\| \[\]\)/)
  assert.match(report, /\.slice\(0, 120\)/)
})

test('mobile users can reopen historical professional reports', () => {
  const workbench = read('src/views/ai-analysis/components/CopilotWorkbench.vue')

  assert.match(workbench, /:aria-expanded="historyVisible" @click="historyVisible = !historyVisible"/)
  assert.match(workbench, /<a-drawer[\s\S]*?:visible="historyVisible"[\s\S]*?width="min\(460px, 100vw\)"/)
  assert.match(workbench, /wrap-class-name="research-history-drawer"/)
  assert.match(workbench, /@close="historyVisible = false"/)
  assert.match(workbench, /class="session-card" @click="loadHistory\(session.id\)"/)
  assert.match(workbench, /async loadHistory \(sessionId\)[\s\S]*?this\.historyVisible = false/)
})

test('MACD alignment states remain localized', () => {
  const locales = ['ar-SA', 'de-DE', 'en-US', 'fr-FR', 'ja-JP', 'ko-KR', 'ru-RU', 'th-TH', 'vi-VN', 'zh-CN', 'zh-TW']

  for (const locale of locales) {
    const messages = read(`src/locales/lang/${locale}.js`)
    assert.match(messages, /"fastAnalysis\.trend\.bearish_alignment":/)
    assert.match(messages, /"fastAnalysis\.trend\.bullish_alignment":/)
  }
})

test('credit balance refreshes after billed AI actions and when the page becomes active', () => {
  const header = read('src/components/GlobalHeader/AvatarDropdown.vue')
  const workbench = read('src/views/ai-analysis/components/CopilotWorkbench.vue')

  assert.match(header, /'currentUser\.credits': \{[\s\S]*?immediate: true/)
  assert.match(header, /window\.addEventListener\('focus', this\.handleWindowFocus\)/)
  assert.match(header, /document\.addEventListener\('visibilitychange', this\.handleVisibilityChange\)/)
  assert.match(header, /window\.setInterval\(this\.refreshVisibleCredits, 60 \* 1000\)/)
  assert.match(workbench, /const credits = Number\(this\.billing\.credits\)[\s\S]*?\$emit\('credits-updated', credits\)/)
  assert.ok((workbench.match(/this\.loadBilling\(\)/g) || []).length >= 5)
})

test('strategy logs render typed market-data failures with actionable reasons', () => {
  const logs = read('src/views/strategy-center/components/StrategyLogs.vue')

  assert.match(logs, /event_type === 'market_data_unavailable'/)
  assert.match(logs, /market_data_error/)
  assert.match(logs, /marketDataReasonLabel/)
  assert.match(logs, /marketDataAction/)
  assert.match(logs, /technical_detail/)
})

test('hold reports preserve mild directional bias instead of flattening to neutral', () => {
  assert.equal(resolveDecisionLabelKey({ decision: 'HOLD', score: 17.6 }), 'fastAnalysis.outlookMildBull')
  assert.equal(resolveDecisionLabelKey({ decision: 'HOLD', bias: 'MILD_BEARISH' }), 'fastAnalysis.outlookMildBear')
  assert.equal(resolveDecisionLabelKey({ decision: 'HOLD', score: 3 }), 'fastAnalysis.outlookNeutral')
  assert.equal(resolveDecisionLabelKey({ decision: 'BUY', score: -30 }), 'fastAnalysis.outlookBull')
})

test('market bias and trade action are independent presentation concepts', () => {
  assert.equal(resolveMarketBiasLabelKey({ marketBias: 'BULLISH' }), 'fastAnalysis.marketBiasBullish')
  assert.equal(resolveMarketBiasLabelKey({ marketBias: 'BEARISH' }), 'fastAnalysis.marketBiasBearish')
  assert.equal(resolveMarketBiasLabelKey({ technicalScore: 42 }), 'fastAnalysis.marketBiasBearish')
  assert.equal(resolveMarketBiasLabelKey({ technicalScore: 54 }), 'fastAnalysis.marketBiasBullish')
  assert.equal(resolveMarketBiasLabelKey({ technicalScore: 58 }), 'fastAnalysis.marketBiasBullish')
  assert.equal(resolveTradeActionLabelKey('HOLD'), 'fastAnalysis.tradeActionHold')
  assert.equal(resolveTradeActionLabelKey('SELL'), 'fastAnalysis.tradeActionSell')
})

test('outlooks are independent from technical bias and the current action', () => {
  const report = {
    decision_profile: { market_bias: 'BEARISH', decision: 'HOLD' },
    research_view: {
      short_term: { direction: 'bullish', rationale: 'Short-term rebound' },
      long_term: { direction: 'neutral', valuation: 'fair', rationale: 'Margins remain stable' },
      opportunity: { status: 'wait_pullback', rationale: 'At resistance' }
    }
  }
  const rows = researchOutlooks(report.research_view)
  assert.deepEqual(rows.map(item => item.label), ['bullish', 'neutral', 'wait_pullback'])
  assert.equal(rows[1].valuation, 'fair')
  assert.equal(rows[2].rationale, 'At resistance')
  assert.equal(resolveTradeActionLabelKey(report.decision_profile.decision), 'fastAnalysis.tradeActionHold')
  assert.deepEqual(researchOutlooks(undefined), [])
  assert.deepEqual(researchOutlooks({ short_term: { direction: 'buy' }, opportunity: { status: '__proto__' } }), [])
  assert.equal(researchOutlooks({ long_term: { direction: 'uncertain', valuation: 'not_applicable' } })[0].label, 'uncertain')
})

test('both scenario triggers and invalidations survive HOLD without replacing archived prices or mutating the report', () => {
  const original = [{ case: 'bull', target_price: 123, trigger: 'Original', invalidation: 92 }]
  const bull = { trigger: 'Break above 121', invalidation: 'Close below 117' }
  const bear = { trigger: 'Fall below 95', invalidation: 'Reclaim 102' }
  const report = { scenarios: original, research_view: { bull_case: bull, bear_case: bear } }
  const scenarios = reportScenarios(report)
  assert.deepEqual(scenarios, [{ case: 'bull', target_price: 123, ...bull }, { case: 'bear', ...bear }])
  assert.equal(original[0].invalidation, 92)
  assert.deepEqual(reportScenarios({ scenarios: original }), original)
  assert.deepEqual(reportScenarios({ research_view: { bull_case: bull } }), [{ case: 'bull', ...bull }])
  assert.deepEqual(reportScenarios({}), [])
})

test('professional report shows watch-only candidate levels without making HOLD actionable', () => {
  const report = read('src/views/ai-analysis/components/ProfessionalAnalysisReport.vue')
  const workbench = read('src/views/ai-analysis/components/CopilotWorkbench.vue')

  assert.match(report, /decisionProfile\.market_bias/)
  assert.match(report, /tradeActionLabel/)
  assert.match(report, /riskPlan\?\.candidate_setup/)
  assert.match(report, /candidateSetupDescription/)
  assert.match(report, /recommended_position_pct/)
  assert.match(workbench, /return `\$\{bias\} · \$\{action\}`/)
})
