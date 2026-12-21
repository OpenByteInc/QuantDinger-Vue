<template>
  <section class="professional-report" :class="{ 'theme-dark': isDarkTheme }">
    <div v-if="loading" class="research-loading" role="status" aria-live="polite">
      <header class="research-loading__header">
        <span class="research-loading__mark"><a-icon type="thunderbolt" /></span>
        <div>
          <strong>{{ loadingTitle }}</strong>
          <p>{{ $t('fastAnalysis.loadingSubtitle') }}</p>
        </div>
        <time>{{ $t('fastAnalysis.loadingElapsed', { time: elapsedText }) }} · {{ $t('fastAnalysis.loadingTypicalDuration') }}</time>
      </header>

      <div class="research-pipeline" :aria-label="$t('fastAnalysis.loadingWorkflow')">
        <div
          v-for="stage in loadingStages"
          :key="stage.key"
          class="research-stage"
          :class="`is-${stage.status}`"
        >
          <span class="research-stage__icon">
            <a-icon :type="stage.status === 'complete' ? 'check' : stage.icon" :class="{ spinning: stage.status === 'active' && stage.icon === 'loading' }" />
          </span>
          <span>{{ $t(`fastAnalysis.loadingStage.${stage.key}`) }}</span>
        </div>
      </div>

      <div class="research-activity">
        <span class="research-activity__pulse" />
        <div>
          <strong>{{ $t(`fastAnalysis.loadingActivity.${activeLoadingStage.key}`) }}</strong>
          <span>{{ $t('fastAnalysis.loadingActivityHint') }}</span>
        </div>
      </div>

      <div class="research-scope">
        <span>{{ $t('fastAnalysis.loadingResearchScope') }}</span>
        <a-tag v-for="item in loadingScope" :key="item">{{ $t(`fastAnalysis.loadingScope.${item}`) }}</a-tag>
      </div>

      <div class="report-preview">
        <article v-for="item in reportPreviewItems" :key="item.key">
          <a-icon :type="item.icon" />
          <div>
            <strong>{{ $t(`fastAnalysis.loadingPreview.${item.key}`) }}</strong>
            <span>{{ $t(`fastAnalysis.loadingPreviewHint.${item.key}`) }}</span>
          </div>
        </article>
      </div>
    </div>

    <div v-else-if="error" class="report-state report-error">
      <a-icon :type="errorTone === 'warning' ? 'clock-circle' : 'warning'" class="state-icon" />
      <strong>{{ error }}</strong>
      <a-button type="primary" @click="$emit('retry')">{{ $t('fastAnalysis.retry') }}</a-button>
    </div>

    <a-alert
      v-else-if="!report"
      type="warning"
      show-icon
      :message="$t('fastAnalysis.professionalContractRequired')"
      :description="$t('fastAnalysis.professionalContractRequiredDescription')"
    />

    <template v-else>
      <article class="publication">
        <header class="publication-header">
          <div class="masthead">
            <div class="imprint" dir="ltr"><strong>QuantDinger</strong><span>{{ $t('fastAnalysis.publication.imprint') }}</span></div>
            <time v-if="report.generated_at || dataAsOf">{{ dateLabel(report.generated_at || dataAsOf) }}</time>
          </div>
          <div class="security-line">
            <div class="security-symbol">
              <bdi>{{ ticker }}</bdi>
              <span v-if="researchIntelligence.workflow_id">{{ capabilityLabel(researchIntelligence.workflow_id) }}</span>
              <span v-else>{{ instrument.market }}</span>
              <span v-if="note.headline && issuer !== ticker">{{ issuer }}</span>
            </div>
            <div v-if="quote" class="security-quote">
              <small v-if="quote.close">{{ $t('fastAnalysis.refClose') }}</small>
              <small v-else-if="quote.chart">{{ $t('fastAnalysis.publication.chartPrice') }}</small>
              <time v-if="quote.timestamp">{{ dateLabel(quote.timestamp, marketTimeZone) }}</time>
              <bdi>{{ formatPrice(quote.value) }} {{ quote.currency }}</bdi>
              <span v-if="quote.change != null" :class="direction(quote.change)" dir="ltr">{{ formatChange(quote.change) }}</span>
            </div>
          </div>
          <h1><ResearchText :value="note.headline || issuer" /></h1>
          <p v-if="standfirst" class="standfirst"><ResearchText :value="standfirst" /></p>
        </header>

        <p v-if="decision.incomplete" class="publication-warning" role="status">{{ $t('fastAnalysis.publication.incomplete') }}</p>
        <p v-if="quality.directional_conclusion_allowed === false" class="publication-warning">
          {{ $t('fastAnalysis.publication.limitedData') }}
        </p>

        <div class="research-body">
          <aside v-if="hasRail" class="margin-notes">
            <h2>{{ $t('fastAnalysis.view.title') }}</h2>
            <ResearchOutlooks :rows="outlooks" :timeframe="priceChart.timeframe || decisionProfile.horizon" />
            <dl class="decision-record">
              <template v-if="hasBias && !outlooks.length">
                <dt>{{ $t('fastAnalysis.marketBias') }}</dt>
                <dd :class="biasClass">{{ marketBiasLabel }}</dd>
              </template>
              <template v-if="decision.action">
                <dt>{{ $t('fastAnalysis.tradeAction') }}</dt>
                <dd>{{ tradeActionLabel }}</dd>
              </template>
            </dl>
            <table v-if="financials" class="figures">
              <caption>
                <component :is="safeUrl(financials.period.source_url) ? 'a' : 'span'" :href="safeUrl(financials.period.source_url) || undefined" rel="noopener noreferrer" target="_blank">
                  {{ $t(financials.periodKey) }}
                  · {{ financials.period.period_end }}
                </component>
              </caption>
              <thead>
                <tr>
                  <th scope="col">{{ financials.period.currency }}</th>
                  <th scope="col">{{ $t('fastAnalysis.evidenceValue') }}</th>
                  <th scope="col">{{ $t('equityResearch.yoy') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in financials.figures" :key="row.label">
                  <th scope="row">{{ $t('equityResearch.' + row.label) }}</th>
                  <td :title="row.value.toLocaleString($i18n.locale)">{{ compactFigure(row.value) }}</td>
                  <td :class="direction(row.change)" dir="ltr">{{ formatChange(row.change) }}</td>
                </tr>
              </tbody>
            </table>
          </aside>

          <figure v-if="priceChartBars.length" class="exhibit">
            <figcaption>
              <strong>{{ $t('fastAnalysis.priceChartTitle') }}</strong>
              <span>{{ $t('fastAnalysis.priceChartBars', { count: priceChartBars.length, timeframe: priceChart.timeframe || '1D' }) }} · {{ priceChartCutoff }}</span>
            </figcaption>
            <div ref="priceChart" class="price-chart" dir="ltr" role="img" :aria-label="$t('fastAnalysis.priceChartAriaLabel')" />
            <div v-if="chartLevels.length" class="chart-levels">
              <span v-for="level in chartLevels" :key="level.name">
                <i :style="{ borderColor: level.lineStyle.color }" aria-hidden="true" />{{ level.name }} <strong>{{ formatPrice(level.yAxis) }}</strong>
              </span>
            </div>
          </figure>

          <section v-for="(section, index) in essays" :key="index" class="essay">
            <h2 v-if="section.title"><span class="folio">{{ serial(index) }}</span><ResearchText :value="section.title" /></h2>
            <p v-for="(paragraph, i) in section.paragraphs" :key="i">
              <ResearchText :value="paragraph" />
              <template v-if="i === section.paragraphs.length - 1">
                <sup v-for="source in section.citations" :key="source.number" class="citation">
                  <a v-if="source.url" :href="source.url" :title="source.title" target="_blank" rel="noopener noreferrer">[{{ source.number }}]</a>
                  <span v-else :title="source.title">[{{ source.number }}]</span>
                </sup>
              </template>
            </p>
          </section>
        </div>

        <section v-if="optionMarket" class="ruled option-market">
          <h2>{{ $t(optionMarket.positioningOnly ? 'equityResearch.optionActivity' : 'equityResearch.optionTitle') }}</h2>
          <div v-if="optionMarket.move" class="option-range">
            <strong dir="ltr">{{ optionMarket.move }}</strong>
            <bdi v-if="optionMarket.low" dir="ltr">{{ optionMarket.low }} – {{ optionMarket.high }} {{ optionMarket.currency }}</bdi>
          </div>
          <div class="option-basis">
            <span>{{ $t('equityResearch.optionExpiry') }} <bdi dir="ltr">{{ optionMarket.expiry }}</bdi></span>
            <span>{{ $t('equityResearch.optionSpot') }} <bdi dir="ltr">{{ optionMarket.spot }} {{ optionMarket.currency }}</bdi></span>
          </div>
          <dl class="option-metrics">
            <div v-for="row in optionMarket.rows" :key="row.key">
              <dt>{{ $t('equityResearch.' + row.key, { days: optionMarket.days }) }}</dt>
              <dd><bdi dir="ltr">{{ row.value }}</bdi></dd>
            </div>
          </dl>
          <small>{{ $t(optionMarket.positioningOnly ? 'equityResearch.optionActivityNote' : 'equityResearch.optionNote') }}
            <span v-if="optionMarket.delay">{{ $t('equityResearch.optionDelay', { hours: optionMarket.delay }) }}</span>
          </small>
          <small v-if="optionMarket.source || optionMarket.asOf" class="option-basis">
            <a v-if="optionMarket.source && safeUrl(optionMarket.url)" :href="safeUrl(optionMarket.url)" target="_blank" rel="noopener noreferrer">{{ optionMarket.source }}</a>
            <span v-else-if="optionMarket.source">{{ optionMarket.source }}</span>
            <time v-if="optionMarket.asOf" :datetime="optionMarket.timestamp">{{ optionMarket.asOf }}</time>
          </small>
        </section>

        <section v-if="scenarios.length" class="ruled scenarios">
          <h2>{{ $t('fastAnalysis.scenarioAnalysis') }}</h2>
          <div v-for="scenario in scenarios" :key="scenario.case" class="scenario">
            <strong :class="'scenario-' + scenario.case">{{ scenarioLabel(scenario.case) }}</strong>
            <div>
              <p><ResearchText :value="scenarioTriggerLabel(scenario)" /></p>
              <small v-if="scenario.invalidation != null">{{ $t('fastAnalysis.invalidation') }} · <ResearchText :value="formatInvalidation(scenario.invalidation)" /></small>
            </div>
            <bdi v-if="scenario.target_price != null" dir="ltr">{{ formatMoney(scenario.target_price) }}</bdi>
          </div>
        </section>

        <section v-if="riskPlan && (riskRows.length || riskWarnings.length)" class="ruled">
          <h2>{{ isCandidateSetup ? $t('fastAnalysis.candidateSetup') : $t('fastAnalysis.riskPlan') }}</h2>
          <p v-if="isCandidateSetup" class="candidate-notice">{{ $t('fastAnalysis.candidateSetupDescription') }}</p>
          <div v-if="riskRows.length" class="ledger">
            <div v-for="row in riskRows" :key="row.key"><span>{{ $t('fastAnalysis.' + row.key) }}</span><strong dir="ltr">{{ row.value }}</strong></div>
          </div>
          <p v-if="riskWarnings.length" class="warning-line">{{ riskWarnings.map(warningLabel).join(narrativeSeparator()) }}</p>
        </section>

        <section v-if="note.sources.length" class="ruled bibliography">
          <h2>{{ $t('fastAnalysis.publication.sources') }}</h2>
          <ol>
            <li v-for="source in note.sources" :key="source.number">
              <span>[{{ source.number }}]</span>
              <div>
                <a v-if="source.url" :href="source.url" rel="noopener noreferrer" target="_blank"><ResearchText :value="source.title" /></a>
                <strong v-else><ResearchText :value="source.title" /></strong>
                <small>{{ [source.source !== source.title && source.source, source.date].filter(Boolean).join(' · ') }}</small>
              </div>
            </li>
          </ol>
        </section>

        <section class="appendices">
          <details v-if="hasResearchBrief || claims.length">
            <summary>{{ $t('fastAnalysis.evidenceClaims') }}</summary>
            <div v-for="entry in briefEntries" :key="entry.key" class="finding">
              <strong>{{ $t('fastAnalysis.' + entry.key) }}</strong>
              <p><ResearchText :value="cleanNarrative(entry.item.text)" /></p>
              <small v-if="entry.item.evidence_refs && entry.item.evidence_refs.length">{{ $t('fastAnalysis.evidenceReferences') }} · {{ entry.item.evidence_refs.join(', ') }}</small>
            </div>
            <div v-if="monitoringItems.length" class="finding">
              <strong>{{ $t('fastAnalysis.monitoringChecklist') }}</strong>
              <ul>
                <li v-for="(item, index) in monitoringItems" :key="index">
                  {{ monitoringLabel(item) }} · <ResearchText :value="item.kind === 'scenario' ? scenarioTriggerLabel({ ...item, trigger: item.text }) : cleanNarrative(item.text)" />
                  <small v-if="item.invalidation != null">{{ $t('fastAnalysis.invalidation') }} · <ResearchText :value="formatInvalidation(item.invalidation)" /></small>
                </li>
              </ul>
            </div>
            <div v-for="(claim, index) in claims" :key="claim.claim_id || index" class="finding">
              <strong>{{ claimKindLabel(claim.kind) }}</strong>
              <p><ResearchText :value="cleanNarrative(claim.text)" /></p>
              <small v-if="claim.evidence_refs && claim.evidence_refs.length">{{ $t('fastAnalysis.evidenceReferences') }} · {{ claim.evidence_refs.join(', ') }}</small>
            </div>
          </details>
          <details v-if="dimensions.length">
            <summary>{{ $t('fastAnalysis.analysisDimensions') }}</summary>
            <div v-for="item in dimensions" :key="item.key" class="finding">
              <strong>{{ dimensionLabel(item.key) }}</strong>
              <span v-if="item.status === 'partial'">{{ $t('fastAnalysis.partialData') }}</span>
              <span v-else-if="item.status !== 'available'">{{ $t('fastAnalysis.insufficientData') }}</span>
              <span v-else-if="item.score_kind === 'capability_coverage'">{{ $t('fastAnalysis.capabilityCoverage', { value: formatNumber(item.score, 0) }) }}</span>
              <span v-else-if="item.score_kind === 'evidence_coverage'">{{ $t('fastAnalysis.events.available') }}</span>
              <span v-else-if="item.score != null">{{ formatNumber(item.score, 0) }}</span>
              <small v-if="item.news_status">
                {{ $t('fastAnalysis.events.news') }} · {{ eventStatus(item.news_status) }}
                {{ $t('fastAnalysis.events.positioning') }} · {{ eventStatus(item.sentiment_status) }}
              </small>
              <ul v-if="item.events && item.events.length">
                <li v-for="event in item.events" :key="event.evidence_id">
                  <a v-if="safeUrl(event.url)" :href="safeUrl(event.url)" target="_blank" rel="noopener noreferrer">{{ event.title }}</a>
                  <span v-else>{{ event.title }}</span>
                  <small>{{ event.source }} · {{ event.published_at ? formatTimestamp(event.published_at) : $t('fastAnalysis.events.date_unknown') }} · {{ $t('fastAnalysis.events.' + (event.evidence_depth || 'headline')) }}</small>
                </li>
              </ul>
              <small v-if="item.missing_data && item.missing_data.length">{{ $t('fastAnalysis.missingData') }} · {{ item.missing_data.map(capabilityLabel).join(narrativeSeparator()) }}</small>
            </div>
          </details>
          <details>
            <summary>{{ $t('fastAnalysis.dataQuality') }}</summary>
            <div class="ledger">
              <div v-if="qualityPercent != null"><span>{{ $t('fastAnalysis.dataQuality') }}</span><strong>{{ qualityPercent }}%</strong></div>
              <div v-if="quality.coverage_ratio != null"><span>{{ $t('fastAnalysis.dataCoverage') }}</span><strong>{{ formatRatio(quality.coverage_ratio) }}</strong></div>
              <div v-if="quality.freshness_ratio != null"><span>{{ $t('fastAnalysis.dataFreshness') }}</span><strong>{{ formatRatio(quality.freshness_ratio) }}</strong></div>
              <div v-if="quality.conflict_ratio != null"><span>{{ $t('fastAnalysis.dataConflict') }}</span><strong>{{ formatRatio(quality.conflict_ratio) }}</strong></div>
              <div v-if="quality.max_conclusion_strength"><span>{{ $t('fastAnalysis.conclusionStrength') }}</span><strong>{{ strengthLabel(quality.max_conclusion_strength) }}</strong></div>
              <div v-if="hasBias"><span>{{ $t('fastAnalysis.view.technical') }}</span><strong>{{ marketBiasLabel }}</strong></div>
              <div v-if="confidencePercent != null"><span>{{ $t('fastAnalysis.modelStrength') }}</span><strong>{{ formatNumber(confidencePercent, 0) }}%</strong></div>
              <div v-if="dataAsOf"><span>{{ $t('fastAnalysis.dataAsOf') }}</span><strong>{{ formatTimestamp(dataAsOf) }}</strong></div>
              <div v-if="instrument.timezone"><span>{{ $t('fastAnalysis.instrumentTimezone') }}</span><strong>{{ instrument.timezone }}</strong></div>
              <div v-if="researchIntelligence.readiness_posture"><span>{{ $t('fastAnalysis.researchReadiness') }}</span><strong>{{ readinessLabel }}</strong></div>
              <div v-for="item in performanceRows" :key="item.key"><span>{{ capabilityLabel(item.key) }}</span><strong>{{ item.value }}</strong></div>
            </div>
            <small>{{ $t('fastAnalysis.qualityScopeNote') }}</small>
            <p v-if="researchIntelligence.available_capabilities && researchIntelligence.available_capabilities.length">{{ $t('fastAnalysis.researchIntelligence') }} · {{ researchIntelligence.available_capabilities.map(capabilityLabel).join(narrativeSeparator()) }}</p>
            <p v-if="missingItems.length">{{ $t('fastAnalysis.missingData') }} · {{ missingItems.map(capabilityLabel).join(narrativeSeparator()) }}</p>
          </details>
          <EquityEvidence v-if="equityEvidence" :evidence="equityEvidence" />
          <a-collapse v-if="evidenceRows.length" class="evidence-collapse" :bordered="false">
            <a-collapse-panel key="evidence" :header="$t('fastAnalysis.viewEvidence')">
              <div class="evidence-table">
                <div class="evidence-head">
                  <span>{{ $t('fastAnalysis.evidenceMetric') }}</span>
                  <span>{{ $t('fastAnalysis.evidenceValue') }}</span>
                  <span>{{ $t('fastAnalysis.evidenceSource') }}</span>
                  <span>{{ $t('fastAnalysis.dataAsOf') }}</span>
                </div>
                <div v-for="item in evidenceRows" :key="item.evidence_id" class="evidence-row">
                  <div class="evidence-metric"><strong :title="capabilityLabel(item.metric)">{{ capabilityLabel(item.metric) }}</strong><small :title="item.evidence_id">{{ item.evidence_id }}</small></div>
                  <span class="evidence-observed" :title="evidenceValueTitle(item)">{{ evidenceValue(item) }}</span>
                  <span class="evidence-provider" :title="providerLabel(item.source)">
                    <a v-if="safeUrl(item.source_url)" :href="safeUrl(item.source_url)" target="_blank" rel="noopener noreferrer">{{ providerLabel(item.source) }}</a>
                    <template v-else>{{ providerLabel(item.source) }}</template>
                  </span>
                  <span class="evidence-timestamp">{{ formatTimestamp(item.as_of) }}</span>
                </div>
              </div>
            </a-collapse-panel>
          </a-collapse>
        </section>

        <footer class="report-footer">
          <p>{{ $t('fastAnalysis.sharedReportDisclaimer') }}</p>
          <div>
            <span v-if="report.data_tier">{{ report.data_tier === 'professional' ? $t('fastAnalysis.professionalTier') : $t('fastAnalysis.communityTier') }}</span>
            <span>{{ $t('fastAnalysis.reportContract') }} · {{ report.schema_version }}</span>
            <span v-if="report.report_id">{{ $t('fastAnalysis.reportId') }} · {{ report.report_id }}</span>
            <span v-if="runtime.analysis_time_ms">{{ $t('fastAnalysis.analysisTime') }} · {{ runtime.analysis_time_ms }}ms</span>
          </div>
        </footer>
      </article>
    </template>
  </section>
</template>

<script>
import { blsRows, hiborRows } from './equityEvidence.mjs'
import EquityEvidence from './EquityEvidence.vue'
import ResearchOutlooks from './ResearchOutlooks.vue'
import { mapState } from 'vuex'
import { optionSnapshot } from '@/utils/optionSnapshot.mjs'
import { formatMarketPrice } from '@/utils/marketPricePrecision.mjs'
import { chartSessionDates, latestFinancials, publicationDecision, reportQuote, researchNote, ResearchText, sourceUrl } from '@/utils/researchNote'
import * as echarts from 'echarts'
import {
  evidenceProviderTokens,
  formatEvidenceObservation,
  reportScenarios,
  researchOutlooks,
  resolveMarketBiasLabelKey,
  resolveTradeActionLabelKey
} from '@/utils/fastAnalysisPresentation'

export default {
  name: 'ProfessionalAnalysisReport',
  components: { EquityEvidence, ResearchOutlooks, ResearchText },
  props: {
    result: { type: Object, default: null },
    loading: { type: Boolean, default: false },
    target: { type: Object, default: null },
    error: { type: String, default: null },
    errorTone: {
      type: String,
      default: 'error',
      validator: value => ['error', 'warning', 'info'].includes(value)
    }
  },
  data () {
    return { elapsedSeconds: 0, timer: null, priceChartInstance: null }
  },
  computed: {
    ...mapState({ navTheme: state => state.app.theme }),
    isDarkTheme () {
      return this.navTheme === 'dark' || this.navTheme === 'realdark'
    },
    equityEvidence () { return this.report?.evidence_snapshot?.collection?.equity },
    outlooks () { return researchOutlooks(this.report?.research_view) },
    report () {
      const candidate = this.result?.report || this.result?.professional_report || this.result
      return candidate && ['professional_report_v1', '1.0'].includes(candidate.schema_version)
        ? candidate
        : null
    },
    runtime () {
      return this.result?.runtime || {
        memory_id: this.result?.memory_id,
        analysis_time_ms: this.result?.analysis_time_ms
      }
    },
    instrument () {
      return this.report?.instrument || {}
    },
    decisionProfile () {
      return this.report?.decision_profile || {}
    },
    ticker () { return this.instrument.canonical_symbol || this.instrument.symbol || this.target?.symbol },
    issuer () { return this.instrument.name || this.equityEvidence?.company?.name || this.ticker },
    quote () { return reportQuote(this.report) },
    financials () { return latestFinancials(this.equityEvidence) },
    optionMarket () { return optionSnapshot(this.report, this.$i18n.locale, this.formatPrice) },
    note () {
      const note = researchNote(this.report)
      for (const citation of note.sources) {
        const provider = citation.source
        const normalized = provider === 'yahoo' ? 'yahoo_finance' : provider
        const key = 'fastAnalysis.provider.' + normalized
        if (provider === 'bls' || provider === 'hkex') citation.source = provider.toUpperCase()
        else if (/^[a-z_]+$/.test(normalized) && this.$te(key)) citation.source = this.$t(key)
        if (citation.title === provider) citation.title = citation.source
      }
      return note
    },
    standfirst () {
      return this.note.standfirst || this.cleanNarrative(this.report?.executive_summary || this.decisionProfile.rationale)
    },
    essays () {
      if (this.note.sections.length) return this.note.sections
      return this.dimensions.map(item => ({
        title: this.dimensionLabel(item.key),
        paragraphs: [this.dimensionNarrative(item)?.trim()].filter(Boolean)
      })).filter(section => section.paragraphs.length)
    },
    briefEntries () {
      return [
        { key: 'coreThesis', item: this.researchBrief.core_thesis },
        { key: 'variantView', item: this.researchBrief.variant_view }
      ].filter(entry => entry.item?.text)
    },
    riskRows () {
      const setup = this.displayRiskPlan
      return [
        ['entryPrice', this.formatMoney(setup.entry_price)],
        ['stopLoss', this.formatMoney(setup.stop_loss)],
        ['takeProfit', this.formatMoney(setup.take_profit)],
        ['grossRiskReward', this.formatRiskReward(setup.gross_risk_reward)],
        ['netRiskReward', this.formatRiskReward(setup.net_risk_reward)],
        ['riskBudget', this.formatPercent(this.riskPlan?.risk_budget_pct)],
        ['recommendedPosition', this.formatPercent(this.riskPlan?.recommended_position_pct)],
        ['estimatedCost', this.formatBps(this.riskPlan?.estimated_roundtrip_cost_bps)]
      ].filter(([, value]) => value !== '--').map(([key, value]) => ({ key, value }))
    },
    decision () { return publicationDecision(this.report) },
    confidencePercent () { return this.decision.confidence },
    technicalDimensionScore () {
      const score = this.dimensions.find(item => item.key === 'technical')?.score
      return score == null ? undefined : Number(score)
    },
    hasBias () {
      return Boolean(this.decisionProfile.market_bias || this.decisionProfile.market_bias_score != null || Number.isFinite(this.technicalDimensionScore))
    },
    hasRail () {
      return Boolean(this.outlooks.length || this.financials || this.decision.action || this.hasBias)
    },
    marketBiasLabelKey () {
      return resolveMarketBiasLabelKey({
        marketBias: this.decisionProfile.market_bias,
        biasScore: this.decisionProfile.market_bias_score,
        technicalScore: this.technicalDimensionScore
      })
    },
    marketBiasLabel () {
      return this.$t(this.marketBiasLabelKey)
    },
    tradeActionLabel () {
      return this.$t(resolveTradeActionLabelKey(this.decision.action))
    },
    biasClass () {
      if (this.marketBiasLabelKey.endsWith('Bullish')) return 'bias-bullish'
      if (this.marketBiasLabelKey.endsWith('Bearish')) return 'bias-bearish'
      return 'bias-neutral'
    },
    quality () {
      return this.report?.data_quality || {}
    },
    researchIntelligence () {
      return this.report?.research_intelligence || {}
    },
    researchBrief () {
      return this.researchIntelligence.research_brief || {}
    },
    monitoringItems () {
      const catalysts = Array.isArray(this.researchBrief.catalysts)
        ? this.researchBrief.catalysts.map(item => ({ ...item, kind: 'catalyst' }))
        : []
      const watchItems = Array.isArray(this.researchBrief.watch_items) ? this.researchBrief.watch_items : []
      return [...catalysts, ...watchItems.filter(item => item.kind !== 'scenario' || !this.scenarios.some(scenario =>
        scenario.case === item.case && scenario.trigger === item.text && scenario.invalidation === item.invalidation
      ))]
    },
    hasResearchBrief () {
      return Boolean(this.researchBrief.core_thesis || this.researchBrief.variant_view || this.monitoringItems.length)
    },
    readinessLabel () {
      const value = String(this.researchIntelligence.readiness_posture || 'insufficient')
      return this.$t(`fastAnalysis.readiness.${value}`)
    },
    performanceRows () {
      const performance = this.researchIntelligence.performance || {}
      return Object.entries(performance).map(([key, value]) => ({
        key,
        value: key.endsWith('_pct') ? this.formatPercent(value) : this.formatNumber(value, 0)
      }))
    },
    qualityPercent () {
      const value = this.quality.overall_score ?? (this.quality.quality_score == null ? NaN : this.quality.quality_score * 100)
      return Number.isFinite(Number(value)) ? Math.max(0, Math.min(100, Math.round(value))) : null
    },
    dataAsOf () {
      const asOf = this.report?.as_of
      const generatedAt = this.report?.generated_at
      const asOfMs = new Date(asOf).getTime()
      const generatedMs = new Date(generatedAt).getTime()
      return Number.isFinite(asOfMs) && Number.isFinite(generatedMs) && asOfMs > generatedMs
        ? generatedAt
        : asOf
    },
    missingItems () {
      const qualityMissing = this.quality.missing_metrics || []
      const featureMissing = this.report?.market_features?.missing_capabilities || []
      const researchMissing = [
        ...(this.researchIntelligence.missing_required_capabilities || []),
        ...(this.researchIntelligence.missing_optional_capabilities || [])
      ]
      return [...new Set([...qualityMissing, ...featureMissing, ...researchMissing])]
    },
    dimensions () {
      return Array.isArray(this.report?.dimensions) ? this.report.dimensions : []
    },
    scenarios () {
      return reportScenarios(this.report)
    },
    claims () {
      return Array.isArray(this.report?.claims) ? this.report.claims : []
    },
    riskPlan () {
      if (this.report?.research_note && !this.decision.action) return null
      return this.report?.risk_plan || null
    },
    displayRiskPlan () {
      return this.riskPlan?.candidate_setup || this.riskPlan || {}
    },
    isCandidateSetup () {
      return Boolean(this.riskPlan?.candidate_setup)
    },
    riskWarnings () {
      return [...new Set([
        ...(Array.isArray(this.riskPlan?.warnings) ? this.riskPlan.warnings : []),
        ...(Array.isArray(this.riskPlan?.candidate_setup?.warnings) ? this.riskPlan.candidate_setup.warnings : [])
      ])]
    },
    evidenceRows () {
      const rows = this.report?.evidence_snapshot?.observations
      if (!Array.isArray(rows)) return []
      const referenced = new Set([
        ...this.note.sources.map(source => source.id),
        ...this.claims.flatMap(claim => claim.evidence_refs || []),
        ...this.dimensions.flatMap(item => item.evidence_refs || [])
      ])
      return [...rows]
        .sort((a, b) => Number(referenced.has(b.evidence_id)) - Number(referenced.has(a.evidence_id)))
        .slice(0, 120)
    },
    quoteCurrency () {
      return this.instrument.quote_currency || 'USD'
    },
    loadingTargetLabel () {
      const target = this.target || {}
      return [target.market, target.symbol].filter(Boolean).join(':')
    },
    loadingTitle () {
      return this.loadingTargetLabel
        ? this.$t('fastAnalysis.loadingTitle', { target: this.loadingTargetLabel })
        : this.$t('fastAnalysis.loadingTitleGeneric')
    },
    loadingStageIndex () {
      if (this.elapsedSeconds < 5) return 0
      if (this.elapsedSeconds < 16) return 1
      if (this.elapsedSeconds < 34) return 2
      if (this.elapsedSeconds < 55) return 3
      if (this.elapsedSeconds < 78) return 4
      return 5
    },
    loadingStages () {
      const stages = [
        { key: 'marketData', icon: 'line-chart' },
        { key: 'fundamentals', icon: 'bank' },
        { key: 'newsSentiment', icon: 'notification' },
        { key: 'macro', icon: 'global' },
        { key: 'risk', icon: 'safety-certificate' },
        { key: 'conclusion', icon: 'file-done' }
      ]
      return stages.map((stage, index) => ({
        ...stage,
        status: index < this.loadingStageIndex ? 'complete' : index === this.loadingStageIndex ? 'active' : 'pending'
      }))
    },
    activeLoadingStage () {
      return this.loadingStages[this.loadingStageIndex] || this.loadingStages[0]
    },
    loadingScope () {
      const market = String((this.target || {}).market || '')
      if (market === 'Crypto') return ['market', 'derivatives', 'news', 'macro']
      if (market === 'Forex') return ['market', 'macro', 'positioning', 'risk']
      if (market === 'Futures') return ['market', 'curve', 'positioning', 'macro']
      return ['market', 'company', 'news', 'macro']
    },
    reportPreviewItems () {
      return [
        { key: 'priceChart', icon: 'stock' },
        { key: 'thesis', icon: 'bulb' },
        { key: 'scenarios', icon: 'branches' },
        { key: 'risk', icon: 'safety-certificate' }
      ]
    },
    priceChart () {
      return this.report?.price_chart || {}
    },
    priceChartBars () {
      if (!Array.isArray(this.priceChart.bars)) return []
      return this.priceChart.bars.filter(bar => bar?.timestamp && [bar.open, bar.high, bar.low, bar.close].every(n => n != null && n !== '' && Number.isFinite(Number(n))))
    },
    chartLevels () {
      return [
        { name: this.$t('fastAnalysis.priceChartSupport'), yAxis: Number(this.priceChart.support), lineStyle: { color: '#16a085' } },
        { name: this.$t('fastAnalysis.priceChartResistance'), yAxis: Number(this.priceChart.resistance), lineStyle: { color: '#c78130' } }
      ].filter(item => Number.isFinite(item.yAxis) && item.yAxis > 0)
    },
    marketTimeZone () { return this.instrument.timezone || this.equityEvidence?.timezone || 'UTC' },
    priceChartCutoff () {
      const last = this.priceChartBars[this.priceChartBars.length - 1]
      return this.dateLabel(last?.timestamp, this.marketTimeZone)
    },
    elapsedText () {
      const minutes = Math.floor(this.elapsedSeconds / 60)
      const seconds = this.elapsedSeconds % 60
      return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
    }
  },
  watch: {
    loading: {
      immediate: true,
      handler (active) {
        this.stopTimer()
        if (!active) return
        this.elapsedSeconds = 0
        this.timer = window.setInterval(() => { this.elapsedSeconds += 1 }, 1000)
      }
    },
    priceChartBars () {
      this.$nextTick(this.renderPriceChart)
    },
    isDarkTheme () {
      this.$nextTick(this.renderPriceChart)
    }
  },
  mounted () {
    window.addEventListener('resize', this.resizePriceChart)
    this.$nextTick(this.renderPriceChart)
  },
  beforeDestroy () {
    this.stopTimer()
    window.removeEventListener('resize', this.resizePriceChart)
    this.chartObserver?.disconnect()
    if (this.priceChartInstance) this.priceChartInstance.dispose()
    this.priceChartInstance = null
  },
  methods: {
    stopTimer () {
      if (this.timer) window.clearInterval(this.timer)
      this.timer = null
    },
    resizePriceChart () {
      if (this.priceChartInstance) this.priceChartInstance.resize()
    },
    movingAverage (period) {
      return this.priceChartBars.map((bar, index) => {
        if (index < period - 1) return '-'
        const windowBars = this.priceChartBars.slice(index - period + 1, index + 1)
        return windowBars.reduce((sum, item) => sum + Number(item.close || 0), 0) / period
      })
    },
    renderPriceChart () {
      const element = this.$refs.priceChart
      this.chartObserver?.disconnect()
      if (this.priceChartInstance) this.priceChartInstance.dispose()
      this.priceChartInstance = null
      if (!element || !this.priceChartBars.length) return
      this.priceChartInstance = echarts.init(element, null, { renderer: 'svg' })
      if (window.ResizeObserver) {
        this.chartObserver = new window.ResizeObserver(this.resizePriceChart)
        this.chartObserver.observe(element)
      }
      const dates = chartSessionDates(this.priceChartBars, this.marketTimeZone)
      const candles = this.priceChartBars.map(item => [item.open, item.close, item.low, item.high])
      const priceTooltip = { valueFormatter: value => Array.isArray(value) ? value.map(this.formatPrice) : this.formatPrice(value) }
      const upColor = this.isDarkTheme ? '#5ac9ac' : '#0b8b7a'
      const downColor = this.isDarkTheme ? '#ed8b81' : '#c05047'
      const volumes = this.priceChartBars.map(item => ({
        value: item.volume == null ? null : Number(item.volume),
        itemStyle: { color: Number(item.close) >= Number(item.open) ? upColor : downColor, opacity: 0.76 }
      }))
      const textColor = this.isDarkTheme ? '#b7c3d5' : '#64748b'
      const splitColor = this.isDarkTheme ? 'rgba(148, 163, 184, .12)' : '#edf1f7'
      const periods = Array.isArray(this.priceChart.moving_average_periods) ? this.priceChart.moving_average_periods : [5, 10, 20]
      const primaryColor = window.getComputedStyle(element).getPropertyValue('--primary-color').trim() || '#456ca2'
      const maColors = [this.isDarkTheme ? '#83bfff' : '#356490', this.isDarkTheme ? '#d3a7ec' : '#8766a0', this.isDarkTheme ? '#edc267' : '#af741c']
      const visiblePeriods = periods.filter(n => Number.isInteger(n) && n > 0 && n <= candles.length).slice(0, 3)
      const maSeries = visiblePeriods.map((period, index) => ({
        name: `MA${period}`,
        type: 'line',
        data: this.movingAverage(Number(period)),
        tooltip: priceTooltip,
        smooth: false,
        symbol: 'none',
        lineStyle: { width: 1.4, color: maColors[index] },
        xAxisIndex: 0,
        yAxisIndex: 0
      }))
      this.priceChartInstance.setOption({
        animation: false,
        textStyle: { color: textColor },
        tooltip: { trigger: 'axis', confine: true, renderMode: 'richText', axisPointer: { type: 'cross', lineStyle: { color: primaryColor } } },
        legend: { top: 0, right: 0, itemWidth: 17, itemHeight: 8, data: visiblePeriods.map(period => `MA${period}`), textStyle: { color: textColor, fontSize: 11 } },
        axisPointer: { link: [{ xAxisIndex: 'all' }] },
        grid: [
          { left: 10, right: 60, top: 35, height: '57%' },
          { left: 10, right: 60, top: '74%', height: '13%' }
        ],
        xAxis: [
          { type: 'category', data: dates, boundaryGap: true, axisLine: { lineStyle: { color: splitColor } }, axisLabel: { show: false }, splitLine: { show: false } },
          { type: 'category', gridIndex: 1, data: dates, boundaryGap: true, axisLine: { lineStyle: { color: splitColor } }, axisLabel: { color: textColor, fontSize: 10, hideOverlap: true, formatter: value => value.slice(5) }, splitLine: { show: false } }
        ],
        yAxis: [
          {
            scale: true,
            position: 'right',
            axisLabel: { color: textColor, fontSize: 10, hideOverlap: true },
            axisPointer: { label: { formatter: ({ value }) => this.formatPrice(value) } },
            splitLine: { lineStyle: { color: splitColor } }
          },
          { scale: true, gridIndex: 1, position: 'right', axisLabel: { show: false }, splitLine: { show: false } }
        ],
        dataZoom: [{ type: 'inside', xAxisIndex: [0, 1], zoomOnMouseWheel: 'ctrl', preventDefaultMouseMove: false, start: 0, end: 100 }],
        series: [
          {
            name: this.$t('fastAnalysis.priceChartCandles'),
            type: 'candlestick',
            data: candles,
            tooltip: priceTooltip,
            itemStyle: { color: upColor, color0: downColor, borderColor: upColor, borderColor0: downColor },
            markLine: { symbol: 'none', label: { show: false }, data: this.chartLevels }
          },
          ...maSeries,
          { name: this.$t('fastAnalysis.priceChartVolume'), type: 'bar', xAxisIndex: 1, yAxisIndex: 1, data: volumes, barMaxWidth: 8 }
        ]
      }, true)
    },
    serial (index) { return String(index + 1).padStart(2, '0') },
    direction (value) { return value > 0 ? 'bias-bullish' : value < 0 ? 'bias-bearish' : '' },
    compactFigure (value) {
      return value.toLocaleString(this.$i18n.locale, { notation: 'compact', maximumFractionDigits: 2 })
    },
    formatChange (value) {
      if (value == null) return '—'
      return (value / 100).toLocaleString(this.$i18n.locale, { style: 'percent', signDisplay: 'exceptZero', minimumFractionDigits: 2, maximumFractionDigits: 2 })
    },
    dateLabel (value, timeZone) {
      if (!value) return ''
      if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
      const date = new Date(value)
      if (!Number.isFinite(date.getTime())) return ''
      try {
        return date.toLocaleDateString(this.$i18n.locale, { calendar: 'gregory', year: 'numeric', month: 'short', day: 'numeric', timeZone: timeZone || undefined })
      } catch {
        return date.toISOString().slice(0, 10)
      }
    },
    formatNumber (value, decimals = 2) {
      if (value == null || value === '') return '--'
      const number = Number(value)
      return Number.isFinite(number) ? number.toFixed(decimals) : '--'
    },
    formatRatio (value) {
      const number = Number(value)
      return Number.isFinite(number) ? `${Math.round(number * 100)}%` : '--'
    },
    formatPercent (value) {
      if (value === null || value === undefined || value === '') return '--'
      return `${this.formatNumber(value, 2)}%`
    },
    formatBps (value) {
      return value === null || value === undefined || value === '' ? '--' : `${this.formatNumber(value, 0)} bps`
    },
    formatPrice (value) {
      if (value === null || value === undefined || value === '') return '--'
      const number = Number(value)
      if (!Number.isFinite(number)) return '--'
      if (number > 0) return formatMarketPrice(number, this.instrument.market, this.instrument.symbol || this.ticker, this.$i18n.locale)
      return number.toLocaleString(this.$i18n.locale, { minimumFractionDigits: 2, maximumFractionDigits: 8 })
    },
    formatMoney (value) {
      const price = this.formatPrice(value)
      return price === '--' ? '--' : `${price} ${this.quoteCurrency}`
    },
    formatRiskReward (value) {
      if (value === null || value === undefined || value === '') return '--'
      return `1 : ${this.formatNumber(value, 2)}`
    },
    formatTimestamp (value) {
      if (!value) return '--'
      const date = new Date(value)
      return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString(this.$i18n.locale, { calendar: 'gregory' })
    },
    cleanNarrative (value) {
      return String(value || '')
        .replace(/\s*\[(?:ev_[a-f0-9]+(?:\s*,\s*)?)+\]/gi, '')
        .replace(/\bstrong_downtrend\b/gi, this.$t('fastAnalysis.trend.strong_downtrend'))
        .replace(/\bstrong_uptrend\b/gi, this.$t('fastAnalysis.trend.strong_uptrend'))
        .replace(/\bbearish_alignment\b/gi, this.$t('fastAnalysis.trend.bearish_alignment'))
        .replace(/\bbullish_alignment\b/gi, this.$t('fastAnalysis.trend.bullish_alignment'))
        .replace(/\brevenue_growth\b/gi, this.capabilityLabel('revenue_growth'))
        .replace(/\bGreed\b/g, this.$t('globalMarket.greed'))
    },
    eventStatus (status) {
      const key = ['available', 'headline_only', 'fetch_failed', 'checked_empty'].includes(status) ? status : 'not_checked'
      return this.$t('fastAnalysis.events.' + key)
    },
    dimensionNarrative (item) {
      const code = item?.narrative_code || (
        item?.key === 'crypto_market_structure'
          ? this.legacyCryptoNarrativeCode(item?.narrative)
          : null
      )
      if (item?.key === 'crypto_market_structure' && code && typeof code === 'object') {
        const parts = ['volume_state', 'bias', 'crowding'].map(group => {
          const value = String(code[group] || 'unknown').toLowerCase()
          const summaryGroup = group === 'volume_state'
            ? 'volume'
            : group
          const key = `fastAnalysis.cryptoSummary.${summaryGroup}.${value}`
          const translated = this.$t(key)
          return translated === key ? '' : translated
        }).filter(Boolean)
        return parts.join(this.narrativeSeparator())
      }
      if (item?.key === 'macro') {
        if (item.narrative_code?.use_report_text === true && typeof item.narrative === 'string') {
          const analysis = this.cleanNarrative(item.narrative).trim()
          if (analysis) return analysis
        }
        const saved = Array.isArray(code?.facts) ? code.facts : []
        const rates = hiborRows(this.equityEvidence, saved)
        const facts = []
        for (const fact of saved) {
          if (!fact || fact.source === 'bls' || rates.some(rate => rate.metric === fact.metric)) continue
          const key = 'fastAnalysis.macroSummary.metric.' + fact.metric
          const label = this.$t(key)
          if (label !== key) facts.push(label + ' ' + fact.value + (fact.unit || ''))
        }
        for (const rate of rates) {
          const value = rate.value.toLocaleString(this.$i18n.locale, { maximumFractionDigits: 6 })
          facts.push(['HKMA', rate.period, 'HIBOR', rate.label, value + '%'].filter(Boolean).join(' '))
        }
        for (const entry of blsRows(this.equityEvidence, saved)) {
          const payroll = entry.series === 'CES0000000001'
          const label = payroll ? this.$t('equityResearch.payroll') : 'CPI-U'
          const preliminary = entry.footnotes?.some?.(note => note?.code === 'P')
          const value = Number(entry.value).toLocaleString(this.$i18n.locale, { maximumFractionDigits: 3 })
          facts.push(['BLS', entry.period, label, value, preliminary ? this.$t('equityResearch.preliminary') : ''].filter(Boolean).join(' '))
        }
        if (!facts.length && !code) return this.cleanNarrative(item.narrative)
        if (!facts.length) return this.$t('fastAnalysis.macroSummary.unavailable')
        const contextKey = `fastAnalysis.macroSummary.context.${String(code?.context || 'global_risk_assets')}`
        const context = this.$t(contextKey)
        return this.$t('fastAnalysis.macroSummary.available', {
          facts: facts.join(this.narrativeSeparator()),
          context: context === contextKey ? '' : context
        })
      }
      return this.cleanNarrative(item?.narrative)
    },
    legacyCryptoNarrativeCode (narrative) {
      const text = String(narrative || '')
      if (!/[\u6574\u9ad4][\u4f53\u9ad4]|\u64c1\u64e0|\u62e5\u6324/.test(text)) return null
      const volumeState = /\u653e\u5927/.test(text)
        ? 'expanding'
        : /\u56de\u843d/.test(text)
          ? 'shrinking'
          : /\u7a69[\u5b9a\u5b9a]/.test(text)
            ? 'stable'
            : 'unknown'
      const bias = /\u504f\u591a/.test(text)
        ? 'bullish'
        : /\u504f[\u7a7a\u7a7a]/.test(text)
          ? 'bearish'
          : 'neutral'
      const crowding = /(?:\u98a8\u96aa|\u98ce\u9669)\u9ad8/.test(text)
        ? 'high'
        : /\u62ac\u5347|\u5347\u9ad8/.test(text)
          ? 'medium'
          : /(?:\u98a8\u96aa|\u98ce\u9669)\u4f4e/.test(text)
            ? 'low'
            : 'unknown'
      return { volume_state: volumeState, bias, crowding }
    },
    narrativeSeparator () {
      const locale = String(this.$i18n?.locale || '').toLowerCase()
      if (locale.startsWith('zh') || locale.startsWith('ja')) return '、'
      if (locale.startsWith('ar')) return '، '
      return ', '
    },
    strengthLabel (value) {
      const key = `fastAnalysis.conclusionStrength.${String(value || 'none').toLowerCase()}`
      const translated = this.$t(key)
      return translated === key ? String(value || '--') : translated
    },
    dimensionLabel (value) {
      const key = `fastAnalysis.dimension.${String(value || '')}`
      const translated = this.$t(key)
      return translated === key ? String(value || '--').replace(/_/g, ' ') : translated
    },
    capabilityLabel (value) {
      const raw = String(value || '').trim()
      if (!raw) return '--'
      const normalized = this.normalizeMetricToken(raw.replace(/^missing[._\s-]+/i, ''))
      const aliases = { crypto_funding_rate: 'funding_rate', crypto_open_interest: 'open_interest' }
      const key = `fastAnalysis.capability.${aliases[normalized] || normalized}`
      const translated = this.$t(key)
      if (translated !== key) return translated
      return raw
        .replace(/^missing[._\s-]+/i, '')
        .split('.')
        .filter(Boolean)
        .map(part => this.metricPartLabel(part))
        .join(' · ')
    },
    normalizeMetricToken (value) {
      return String(value || '')
        .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
    },
    metricPartLabel (value) {
      const raw = String(value || '').trim()
      if (!raw) return '--'
      const normalized = this.normalizeMetricToken(raw)
      const key = `fastAnalysis.metricPart.${normalized}`
      const translated = this.$t(key)
      if (translated !== key) return translated
      if (/^(?:ma|ema|sma|rsi|macd|s|r)\d+$/i.test(raw)) return raw.toUpperCase()
      return raw.replace(/_/g, ' ')
    },
    providerLabel (value) {
      const raw = String(value || '').trim()
      if (!raw) return '--'
      const tokens = evidenceProviderTokens(raw)
      if (!tokens.length) return '--'
      return tokens.map(token => {
        const key = `fastAnalysis.provider.${token}`
        const translated = this.$t(key)
        return translated === key ? token.replace(/_/g, ' ') : translated
      }).join(' + ')
    },
    scenarioLabel (value) {
      if (this.report?.research_view?.[`${value}_case`] && ['bull', 'bear'].includes(value)) {
        return this.$t(`fastAnalysis.view.${value}_case`)
      }
      return this.$t(`fastAnalysis.scenario.${String(value || 'base')}`)
    },
    monitoringLabel (item) {
      if (item?.kind === 'scenario') return this.scenarioLabel(item.case)
      if (item?.kind === 'catalyst') return this.$t('fastAnalysis.monitoredCatalyst')
      return this.$t('fastAnalysis.monitoredInvalidation')
    },
    scenarioTriggerLabel (scenario) {
      const direct = scenario?.trigger || (Array.isArray(scenario?.triggers) ? scenario.triggers.join('；') : '')
      const normalized = String(direct || '').trim().toLowerCase()
      const generatedDefaults = {
        'price and evidence confirm the upside thesis.': 'bull',
        'current evidence remains mixed or follows the central path.': 'base',
        'downside catalyst or technical breakdown is confirmed.': 'bear',
        '价格走势与支持证据共同确认乐观情景。': 'bull',
        '当前证据仍然分化，维持基准路径。': 'base',
        '下行催化因素出现，或技术形态确认破位。': 'bear'
      }
      if (generatedDefaults[normalized]) {
        return this.$t(`fastAnalysis.scenarioTrigger.${generatedDefaults[normalized]}`)
      }
      if (direct) return this.cleanNarrative(direct)
      const key = `fastAnalysis.scenarioTrigger.${String(scenario?.case || 'base')}`
      const translated = this.$t(key)
      return translated === key ? '--' : translated
    },
    claimKindLabel (value) {
      const key = `fastAnalysis.claimKind.${String(value || 'thesis').toLowerCase()}`
      const translated = this.$t(key)
      return translated === key ? String(value || 'thesis').replace(/_/g, ' ') : translated
    },
    warningLabel (value) {
      const key = `fastAnalysis.warning.${String(value || '').toLowerCase()}`
      const translated = this.$t(key)
      return translated === key ? String(value || '--').replace(/_/g, ' ') : translated
    },
    formatInvalidation (value) {
      return typeof value === 'number' ? this.formatMoney(value) : this.cleanNarrative(value)
    },
    evidenceValue (item) {
      const rawValue = item?.value
      if (rawValue && typeof rawValue === 'object') return this.structuredEvidenceValue(rawValue, item)
      const formatted = formatEvidenceObservation(item, this.evidenceFormatOptions())
      return formatted?.display || this.scalarEvidenceValue(rawValue)
    },
    evidenceExactValue (item) {
      const formatted = formatEvidenceObservation(item, this.evidenceFormatOptions())
      return formatted?.compacted ? formatted.exact : ''
    },
    evidenceValueTitle (item) {
      return this.evidenceExactValue(item) || this.evidenceValue(item)
    },
    evidenceFormatOptions () {
      return {
        locale: this.$i18n?.locale,
        shareLabel: this.$t('fastAnalysis.unit.share'),
        countLabel: this.$t('fastAnalysis.unit.count'),
        bpsLabel: this.$t('fastAnalysis.unit.bps')
      }
    },
    scalarEvidenceValue (value) {
      if (value === null || value === undefined || value === '') return '--'
      if (typeof value === 'boolean') return this.$t(`fastAnalysis.evidenceValueEnum.${value ? 'true' : 'false'}`)
      if (typeof value !== 'string') return String(value)
      const normalized = this.normalizeMetricToken(value)
      const key = `fastAnalysis.evidenceValueEnum.${normalized}`
      const translated = this.$t(key)
      return translated === key ? value : translated
    },
    structuredEvidenceValue (value, parentItem = {}) {
      if (!value || typeof value !== 'object') return this.scalarEvidenceValue(value)
      return Object.entries(value)
        .filter(([, fieldValue]) => fieldValue !== null && fieldValue !== undefined && fieldValue !== '')
        .map(([field, fieldValue]) => `${this.metricPartLabel(field)} ${this.evidenceValue({
          ...parentItem,
          metric: `${parentItem.metric || ''}.${field}`,
          value: fieldValue
        })}`)
        .join(' · ') || '--'
    },
    safeUrl: sourceUrl
  }
}
</script>

<style scoped lang="less">
.professional-report {
  --report-bg: #fff;
  --report-soft: #f4f7f8;
  --report-border: #ccd6dc;
  --report-text: #233b4e;
  --report-muted: #52687a;
  --report-ink: #112840;
  --report-accent: #007a73;
  --report-bullish: #007466;
  --report-bearish: #af3836;
  --serif: Georgia, 'Times New Roman', 'Songti SC', SimSun, 'Noto Serif CJK SC', serif;
  width: 100%;
  min-width: 0;
  color: var(--report-text);
  background: var(--report-bg);
  box-sizing: border-box;
  white-space: normal;
  container: report / inline-size;
}

.theme-dark {
  --report-bg: #121312;
  --report-soft: #1d201f;
  --report-border: #3d4747;
  --report-text: #e0e7e6;
  --report-muted: #a7b6bb;
  --report-ink: #f3f6f4;
  --report-accent: #6ed5c7;
  --report-bullish: #6ed5c7;
  --report-bearish: #ff9d92;
}

.publication {
  padding: clamp(18px, 4.7cqw, 52px) clamp(18px, 5.4cqw, 66px);
  font-size: 15px;
  font-size: clamp(14px, 1.64cqw, 17px);
  font-variant-numeric: tabular-nums;
  line-height: 1.8;
  overflow-wrap: anywhere;

  p, h1, h2, figure, dl, dd, ol { margin: 0; }
  h1, h2, strong { color: var(--report-ink); }
  h1, h2 { font-family: var(--serif); text-wrap: balance; }
  h1 { font-size: clamp(26px, 4.35cqw, 48px); line-height: 1.22; letter-spacing: -.028em; font-weight: 700; }
  h2 { font-size: 1.4em; line-height: 1.35; font-weight: 700; }
  a { color: var(--report-accent); text-decoration: underline; text-underline-offset: 3px; text-decoration-thickness: 1px; }
  a:hover { color: var(--report-ink); }
  time, small { color: var(--report-muted); font-size: 12px; }
}

.masthead, .security-line, .security-symbol, .security-quote, .exhibit figcaption {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 5px 12px;
}

.masthead, .security-line, .exhibit figcaption { justify-content: space-between; }
.masthead {
  padding-bottom: 14px;
  border-bottom: 3px solid var(--report-ink);
  .imprint { display: flex; align-items: baseline; gap: 12px; line-height: 1; }
  strong { font-family: var(--serif); font-size: clamp(21px, 2.9cqw, 32px); letter-spacing: -.045em; }
  span { font-size: 11px; color: var(--report-accent); font-weight: 700; letter-spacing: .19em; text-transform: uppercase; }
  time { font-size: 13px; }
}
.security-line { margin: 16px 0 22px; color: var(--report-muted); font-size: 13px; line-height: 1.5; }
.security-symbol bdi { color: var(--report-accent); font-size: 15px; font-weight: 750; letter-spacing: .06em; }
.security-symbol span { padding-inline-start: 12px; border-inline-start: 1px solid var(--report-border); }
.security-quote bdi { color: var(--report-ink); font-weight: 700; font-size: 15px; }
.security-quote span { font-weight: 600; }
.publication .standfirst { margin-top: 16px; color: var(--report-text); font-size: 1.12em; line-height: 1.75; text-wrap: pretty; }
.publication-warning, .candidate-notice { color: var(--report-muted); border-inline-start: 2px solid var(--report-accent); padding-inline-start: 1em; font-size: .94em; }
.publication .publication-warning { margin-top: 1em; font-size: 13px; }

.research-body {
  display: flow-root;
  margin-top: 27px;
  border-top: 1px solid var(--report-border);
  padding-top: 26px;
}

.margin-notes {
  width: 31%;
  float: right;
  float: inline-end;
  margin-inline-start: 4%;
  margin-bottom: 24px;
  border-top: 3px solid var(--report-accent);
  font-size: 13px;
  line-height: 1.65;
  h2 { font-family: inherit; font-size: 15px; padding: 12px 0; }
  /deep/ .research-outlooks { display: grid; gap: 12px; margin: 0; padding-top: 10px; }
  /deep/ .research-outlooks article > span { color: var(--report-muted); }
  /deep/ .research-outlooks article p { margin-top: 3px; }
  /deep/ .research-outlooks .valuation { color: var(--report-muted); }
}
.decision-record {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 6px 12px;
  padding: 11px 0;
  border-block: 1px solid var(--report-border);
  &:empty { display: none; }
  dt { color: var(--report-muted); }
  dd { text-align: end; font-weight: 700; }
}
.research-body .decision-record { margin-top: 14px; }
.figures {
  width: 100%;
  margin-top: 18px;
  font-size: 12px;
  line-height: 1.55;
  caption { caption-side: top; text-align: start; font-weight: 700; padding: 0 0 6px; }
  th, td { font-weight: 500; text-align: end; border-bottom: 1px solid var(--report-border); padding: 6px 0; }
  th:first-child { text-align: start; }
  th + *, td + * { padding-inline-start: 4px; }
  thead th { color: var(--report-muted); font-size: 11px; }
}
.exhibit { display: flow-root; }
.exhibit figcaption { line-height: 1.45; font-size: 14px; margin-bottom: 9px; }
.exhibit figcaption span { font-size: 11px; color: var(--report-muted); }
.price-chart { height: clamp(225px, 29cqw, 320px); width: 100%; min-width: 0; }
.chart-levels {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 18px;
  color: var(--report-muted);
  font-size: 12px;
  i { display: inline-block; width: 18px; margin-inline-end: 6px; vertical-align: middle; border-top: 2px dashed; }
}
.essay { display: flow-root; }
.essay + .essay, .exhibit + .essay { margin-top: 1.8em; }
.essay p { margin-top: .65em; white-space: pre-line; text-wrap: pretty; }
.folio { color: var(--report-accent); padding-inline-end: 12px; font: 600 .65em/1.25 Arial, sans-serif; letter-spacing: .08em; vertical-align: .12em; }
.citation { padding-inline-start: .35em; color: var(--report-accent); font-size: .74em; }
.citation a { text-decoration: none; }
.citation a:hover { text-decoration: underline; }
.ruled { border-top: 1px solid var(--report-ink); padding-top: 1.25em; margin-top: 2.1em; }
.ruled h2 { margin-bottom: .65em; }
.option-market { break-inside: avoid; }
.option-range, .option-basis { display: flex; flex-wrap: wrap; align-items: baseline; gap: 3px 14px; }
.option-range { font-size: 17px; font-weight: 600; line-height: 1.5; }
.option-market .option-range strong { font-size: 26px; color: var(--report-accent); }
.option-market small, .option-basis { color: var(--report-muted); font-size: 12px; line-height: 1.55; }
.option-market small { display: block; }
.option-market small.option-basis { display: flex; margin-top: 4px; }
.option-market .option-metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0 16px;
  margin: 12px 0;
  border-bottom: 1px solid var(--report-border);
}
.option-metrics > div {
  display: grid;
  grid-template-rows: 1fr auto;
  gap: 4px;
  padding-block: 10px;
  border-top: 1px solid var(--report-border);
  line-height: 1.45;
}
.option-metrics dt { color: var(--report-muted); font-size: 12px; }
.option-metrics dd { margin: 0; color: var(--report-ink); font-size: 15px; font-weight: 650; }
@container report (max-width: 760px) {
  .option-market .option-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
.scenario {
  display: grid;
  grid-template-columns: minmax(108px, 23%) 1fr auto;
  gap: 5px 16px;
  align-items: baseline;
  border-top: 1px solid var(--report-border);
  padding: 13px 0;
  font-size: .94em;
  small { display: block; font-size: .89em; }
  > bdi { font-weight: 600; }
}
.publication .scenario-bull, .bias-bullish { color: var(--report-bullish); }
.publication .scenario-bear, .bias-bearish { color: var(--report-bearish); }

.ledger {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 5%;
  font-size: 14px;
  margin: 14px 0;
  > div { display: flex; justify-content: space-between; gap: 3px 14px; align-items: baseline; border-bottom: 1px solid var(--report-border); padding: 9px 0; }
  span { color: var(--report-muted); }
  strong { text-align: end; }
}
.warning-line { color: var(--report-muted); font-size: 13px; }
.bibliography {
  ol { padding: 0; list-style: none; columns: 2; column-gap: 30px; }
  li { display: flex; align-items: baseline; padding: 6px 0; gap: 12px; font-size: 14px; break-inside: avoid; }
  li > span { min-width: 23px; color: var(--report-muted); }
  small { display: block; }
}
.appendices {
  margin-top: 2em;
  padding-top: 6px;
  border-top: 1px solid var(--report-ink);
  font-size: 13px;
  details { border-bottom: 1px solid var(--report-border); padding-bottom: 12px; }
  details:not([open]) { padding-bottom: 0; }
  summary { padding: 12px 0; color: var(--report-ink); cursor: pointer; font-weight: 600; }
  summary:hover { color: var(--report-accent); }
  p { margin-top: .5em; }
  small { display: block; }
  /deep/ .equity-evidence { background: transparent; color: var(--report-text); border-radius: 0; }
  /deep/ .equity-evidence > summary { padding-inline: 0; }
}
.finding { border-top: 1px solid var(--report-border); padding: 12px 0; }
.finding > strong { margin-inline-end: 12px; }
.finding > span, .finding small { color: var(--report-muted); }
.finding ul { margin: 6px 0; padding-inline-start: 18px; }
.finding li + li { margin-top: 6px; }
.report-footer { margin-top: 2em; border-top: 2px solid var(--report-ink); padding-top: 16px; color: var(--report-muted); font-size: 13px; }
.report-footer > div { display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: 11px; margin-top: 7px; }

@container report (max-width: 780px) {
  .margin-notes { width: auto; float: none; margin-inline: 0; }
  .margin-notes /deep/ .research-outlooks { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
  .figures { font-size: 13px; }
  .bibliography ol { columns: 1; }
}
@container report (max-width: 560px) {
  .masthead { gap: 8px; padding-bottom: 11px; }
  .masthead .imprint { gap: 8px; }
  .masthead span { font-size: 9px; }
  .masthead time { font-size: 11px; }
  .security-line { margin: 12px 0 16px; }
  .security-symbol, .security-quote { gap: 5px 8px; font-size: 12px; }
  .security-symbol span { border: none; padding-inline-start: 0; }
  .margin-notes /deep/ .research-outlooks { grid-template-columns: 1fr; gap: 8px; }
  .margin-notes /deep/ .research-outlooks article > div { display: inline-flex; margin-inline-start: 9px; }
  .margin-notes /deep/ .research-outlooks article strong { font-size: 14px; }
  .ledger, .scenario { grid-template-columns: 1fr; }
}
@media print {
  .professional-report { --report-bg: white; --report-ink: #112840; --report-accent: #007a73; --report-text: #233b4e; --report-muted: #52687a; --report-border: #ccd6dc; --report-bullish: #007466; --report-bearish: #af3836; }
  .publication { padding: 0; }
  .publication h2 { break-after: avoid; }
  .publication p { orphans: 3; widows: 3; }
  .exhibit, .scenario, .figures, .bibliography li { break-inside: avoid; }
  .appendices details:not([open]), .evidence-collapse { display: none; }
}

.report-state { display: grid; place-items: center; gap: 10px; min-height: 260px; color: var(--report-muted); }
.state-icon { color: #f59e0b; font-size: 30px; }
.spinning { animation: spin 1s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

.research-loading {
  display: grid;
  gap: 18px;
  min-height: 400px;
  padding: 24px;
  border: 1px solid var(--report-border);
  border-radius: 12px;
  background:
    radial-gradient(circle at 100% 0, color-mix(in srgb, var(--primary-color, #1890ff) 10%, transparent), transparent 32%),
    var(--report-bg);
}
.research-loading__header { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 14px; }
.research-loading__header strong { display: block; color: var(--report-text); font-size: 18px; }
.research-loading__header p { margin: 4px 0 0; color: var(--report-muted); font-size: 12px; }
.research-loading__header time { color: var(--report-muted); font-size: 12px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.research-loading__mark { display: grid; width: 40px; height: 40px; place-items: center; border-radius: 12px; background: linear-gradient(135deg, var(--primary-color, #1890ff), var(--primary-color-hover, #40a9ff)); color: #fff; box-shadow: 0 8px 20px color-mix(in srgb, var(--primary-color, #1890ff) 28%, transparent); font-size: 18px; }

.research-pipeline { display: grid; grid-template-columns: repeat(6, minmax(72px, 1fr)); position: relative; padding: 5px 0; }
.research-pipeline::before { position: absolute; top: 22px; right: 8.5%; left: 8.5%; height: 2px; background: var(--report-border); content: ''; }
.research-stage { display: grid; position: relative; z-index: 1; justify-items: center; gap: 7px; color: var(--report-muted); font-size: 11px; text-align: center; }
.research-stage__icon { display: grid; width: 36px; height: 36px; place-items: center; border: 2px solid var(--report-border); border-radius: 50%; background: var(--report-bg); color: var(--report-muted); font-size: 14px; transition: 0.2s ease; }
.research-stage.is-complete { color: #137c62; }
.research-stage.is-complete .research-stage__icon { border-color: #12a87d; background: #eaf9f4; color: #0b8a68; }
.research-stage.is-active { color: var(--report-text); font-weight: 700; }
.research-stage.is-active .research-stage__icon { border-color: var(--primary-color, #1890ff); background: var(--primary-color-soft, color-mix(in srgb, var(--primary-color, #1890ff) 10%, var(--report-bg))); color: var(--primary-color, #1890ff); box-shadow: 0 0 0 5px color-mix(in srgb, var(--primary-color, #1890ff) 12%, transparent); animation: active-stage 1.8s ease-in-out infinite; }
@keyframes active-stage { 50% { box-shadow: 0 0 0 9px color-mix(in srgb, var(--primary-color, #1890ff) 4%, transparent); } }

.research-activity { display: flex; align-items: center; gap: 12px; padding: 13px 15px; border: 1px solid color-mix(in srgb, var(--primary-color, #1890ff) 22%, transparent); border-radius: 9px; background: color-mix(in srgb, var(--primary-color, #1890ff) 7%, var(--report-bg)); }
.research-activity__pulse { width: 9px; height: 9px; flex: 0 0 auto; border-radius: 50%; background: var(--primary-color, #1890ff); box-shadow: 0 0 0 0 color-mix(in srgb, var(--primary-color, #1890ff) 38%, transparent); animation: activity-pulse 1.6s infinite; }
@keyframes activity-pulse { 70% { box-shadow: 0 0 0 8px color-mix(in srgb, var(--primary-color, #1890ff) 0%, transparent); } }
.research-activity div { display: grid; gap: 3px; }
.research-activity strong { color: var(--report-text); font-size: 13px; }
.research-activity span { color: var(--report-muted); font-size: 11px; }
.research-scope { display: flex; flex-wrap: wrap; align-items: center; gap: 7px; color: var(--report-muted); font-size: 11px; }
.research-scope > span { margin-right: 2px; font-weight: 700; }
.research-scope /deep/ .ant-tag { margin: 0; border-color: color-mix(in srgb, var(--primary-color, #1890ff) 32%, transparent); border-radius: 10px; background: color-mix(in srgb, var(--primary-color, #1890ff) 9%, var(--report-bg)); color: var(--primary-color, #1890ff); }

.report-preview { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 9px; }
.report-preview article { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 10px; min-width: 0; padding: 12px; border: 1px solid var(--report-border); border-radius: 9px; background: var(--report-soft); }
.report-preview article > .anticon { color: var(--primary-color, #1890ff); font-size: 17px; }
.report-preview article div { display: grid; min-width: 0; gap: 2px; }
.report-preview article strong { overflow: hidden; color: var(--report-text); font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.report-preview article span { overflow: hidden; color: var(--report-muted); font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }

.evidence-collapse { overflow: hidden; background: var(--report-bg); }
.evidence-collapse /deep/ .ant-collapse-item { border-color: var(--report-border); }
.evidence-collapse /deep/ .ant-collapse-header {
  color: var(--report-text);
  background: var(--report-soft);
}
.evidence-collapse /deep/ .ant-collapse-arrow { color: var(--report-muted); }
.evidence-collapse /deep/ .ant-collapse-content {
  color: var(--report-text);
  border-top-color: var(--report-border);
  background: var(--report-bg);
}
.evidence-collapse /deep/ .ant-collapse-content-box { max-width: 100%; overflow-x: auto; background: var(--report-bg); }
.evidence-table { display: grid; width: 100%; min-width: 620px; }
.evidence-head, .evidence-row { display: grid; width: 100%; grid-template-columns: minmax(145px, 1.25fr) minmax(165px, 1fr) minmax(100px, 0.75fr) minmax(140px, 0.9fr); gap: 10px; padding: 9px 6px; border-bottom: 1px solid var(--report-border); align-items: start; }
.evidence-head > *, .evidence-row > * { min-width: 0; }
.evidence-head { color: var(--report-muted); font-size: 12px; font-weight: 700; }
.evidence-row { color: var(--report-text); font-size: 12px; }
.evidence-row > div { display: grid; min-width: 0; gap: 3px; }
.evidence-row strong, .evidence-row > span { color: var(--report-text); }
.evidence-metric strong, .evidence-metric small, .evidence-provider { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.evidence-observed { display: -webkit-box; max-height: 3em; overflow: hidden; font-variant-numeric: tabular-nums; line-height: 1.5; overflow-wrap: anywhere; white-space: normal; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.evidence-row small { color: var(--report-muted); }
.evidence-timestamp { white-space: nowrap; }
.evidence-row a { color: var(--report-accent); }

@media (max-width: 900px) {
  .report-preview { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 600px) {
  .research-loading { min-height: 0; padding: 16px; }
  .research-loading__header { grid-template-columns: auto minmax(0, 1fr); }
  .research-loading__header time { grid-column: 2; }
  .research-pipeline { grid-template-columns: repeat(3, minmax(0, 1fr)); row-gap: 14px; }
  .research-pipeline::before { display: none; }
  .report-preview { grid-template-columns: minmax(0, 1fr); }
}
</style>
