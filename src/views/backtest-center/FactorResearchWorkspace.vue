<template>
  <div class="factor-lab" :class="{ 'factor-lab--dark': isDark }">
    <div class="factor-lab__context"><strong>{{ result.universe && (result.universe.nameI18nKey && $te(result.universe.nameI18nKey) ? $t(result.universe.nameI18nKey) : result.universe.name) }}</strong><span>{{ result.frequency }}</span><span>{{ assumptions.startDate }} — {{ assumptions.endDate }}</span><span>{{ $t(isSegmented ? 'factorLab.segmented' : 'factorLab.fullPeriod') }}</span></div>
    <div class="factor-lab__selection">
      <label for="factor-result-selection">{{ $t('factorLab.selectedFactor') }}</label>
      <a-select
        id="factor-result-selection"
        v-model="selectedId"
        show-search
        option-filter-prop="children"
        :aria-label="$t('factorLab.selectedFactor')"
        @change="selectResult">
        <a-select-option v-for="row in choices" :key="row.factorId" :value="row.factorId">{{ name(row.factorId) }}</a-select-option>
      </a-select>
    </div>
    <a-tabs v-model="tab" :animated="false" class="factor-lab__tabs">
      <a-tab-pane key="overview" :tab="$t('strategyV2.backtest.tabs.overview')">
        <div class="factor-lab__metrics">
          <article v-for="metric in metrics" :key="metric.label"><span>{{ metric.label }}</span><strong :class="metric.tone">{{ metric.value }}</strong></article>
        </div>
        <section class="factor-lab__section">
          <div class="factor-lab__heading"><h3>{{ $t('factorLab.portfolioComparison') }}</h3><evolution-info :label="$t('factorLab.portfolioComparison')" :text="$t('factorLab.portfolioHint')" /></div>
          <div v-if="chartRows.length" ref="comparison" class="factor-lab__chart" />
          <a-empty v-else :description="$t('factorLab.unavailableHistory')" />
        </section>
        <section class="factor-lab__section">
          <div class="factor-lab__heading"><h3>{{ $t('factorLab.ranking') }}</h3><span>{{ rows.length }} · {{ $t(isSegmented ? 'strategyV2.factorResearch.testRankIc' : 'strategyV2.factorResearch.netReturn') }}</span></div>
          <a-table
            :columns="columns"
            :data-source="ranked"
            row-key="factorId"
            size="middle"
            :scroll="{ x: 850 }"
            :pagination="{ current: page, pageSize, showSizeChanger: true, pageSizeOptions: ['10', '20', '40'] }"
            @change="tableChange">
            <template slot="factor" slot-scope="value"><button type="button" class="factor-lab__link" @click="openAnalysis(value)">{{ name(value) }}</button><code>{{ value }}</code></template>
            <template slot="return" slot-scope="value, row"><span :class="tone(row.portfolio && row.portfolio.netReturn)">{{ rate(row.portfolio && row.portfolio.netReturn) }}</span></template>
            <template slot="ic" slot-scope="value"><span :class="tone(value)">{{ number(value, 4) }}</span></template>
            <template slot="coverage" slot-scope="value">{{ rate(value) }}</template>
            <template slot="drawdown" slot-scope="value, row"><span :class="drawdownTone(row.portfolio && row.portfolio.maxDrawdown)">{{ rate(row.portfolio && row.portfolio.maxDrawdown) }}</span></template>
          </a-table>
        </section>
      </a-tab-pane>
      <a-tab-pane key="analysis" :tab="$t('factorLab.analyze')">
        <a-spin :spinning="detailLoading">
          <factor-research-result v-if="detail" :result="detail" :is-dark="isDark" :accent="accent" analysis-only />
          <a-alert v-else-if="detailError" type="error" :message="detailError" />
          <a-empty v-else :description="$t('factorLab.unavailableHistory')" />
        </a-spin>
        <details v-if="isBenchmark && correlation.factors && correlation.factors.length" class="factor-lab__details"><summary>{{ $t('strategyV2.factorResearch.benchmarkCorrelation') }}<evolution-info :label="$t('strategyV2.factorResearch.benchmarkCorrelation')" :text="$t('strategyV2.factorResearch.benchmarkCorrelationHint')" /></summary>
          <div class="factor-lab__matrix"><table><thead><tr><th></th><th v-for="factor in correlation.factors" :key="factor">{{ name(factor) }}</th></tr></thead><tbody><tr v-for="(factor, i) in correlation.factors" :key="factor"><th>{{ name(factor) }}</th><td v-for="(value, j) in correlation.matrix[i]" :key="j" :style="heat(value)">{{ number(value, 2) }}</td></tr></tbody></table></div>
        </details>
        <details v-if="isBenchmark && isSegmented" class="factor-lab__details"><summary>{{ $t('strategyV2.factorResearch.validationDesign') }}</summary><a-table
          :columns="validationColumns"
          :data-source="rows"
          row-key="factorId"
          :pagination="{ pageSize: 10 }"
          :scroll="{ x: 850 }"
          size="small" /></details>
      </a-tab-pane>
      <a-tab-pane key="process" :tab="$t('factorLab.process')">
        <div class="factor-lab__metrics">
          <article><span>{{ $t('strategyV2.factorResearch.members') }}</span><strong>{{ result.symbolsRequested == null ? '—' : result.symbolsRequested }}</strong></article>
          <article><span>{{ $t('factorLab.availableSymbols') }}</span><strong>{{ result.symbolsUsed == null ? '—' : result.symbolsUsed }}</strong></article>
          <article><span>{{ $t('factorLab.effectiveSymbols') }}</span><strong>{{ number(coverage.medianCrossSectionSize, 0) }}</strong></article>
        </div>
        <section class="factor-lab__section">
          <div class="factor-lab__heading"><h3>{{ $t('factorLab.dataCoverage') }}</h3><evolution-info :label="$t('factorLab.dataCoverage')" :text="$t('factorLab.coverageHint')" /></div>
          <dl><div><dt>{{ $t('factorLab.sampledDates') }}</dt><dd>{{ coverage.firstSignal || '—' }} → {{ coverage.lastReturn || coverage.lastSignal || '—' }}</dd></div><div><dt>{{ $t('strategyV2.factorResearch.frequency') }}</dt><dd>{{ result.frequency }}</dd></div><div><dt>{{ $t('strategyV2.factorResearch.holdingPeriod') }}</dt><dd>{{ assumptions.holdingPeriod || '—' }}</dd></div><div><dt>{{ $t('backtest-center.commission') }}</dt><dd>{{ rate(assumptions.commission) }}</dd></div><div><dt>{{ $t('backtest-center.slippage') }}</dt><dd>{{ rate(assumptions.slippage) }}</dd></div></dl>
        </section>
        <a-alert v-if="result.symbolsSkipped && result.symbolsSkipped.length" type="info" :message="$t('strategyV2.factorResearch.notEvaluated')" :description="skippedText" />
        <a-alert v-for="error in result.errors || []" :key="error.factorId" type="warning" :message="name(error.factorId)" :description="localizeError(error.error)" />
        <a-alert v-if="result.factorSpecifications && result.factorSpecifications.length > 1 && !result.combinedResult && combinationRequested" type="info" :message="$t('factorLab.combinationIncomplete')" />
        <section class="factor-lab__section">
          <div class="factor-lab__heading"><h3>{{ $t('factorLab.savedParameters') }}</h3></div>
          <article v-for="spec in specifications" :key="spec.factorId" class="factor-lab__specification">
            <strong>{{ name(spec.factorId) }}</strong>
            <span>{{ $t(spec.direction === -1 ? 'factorLab.lower' : 'factorLab.higher') }}<template v-if="combinationRequested"> · {{ $t('factorLab.weight') }} {{ spec.weight }}</template></span>
            <dl><div v-for="(value, key) in spec.factorParams" :key="key"><dt>{{ parameterName(key) }}</dt><dd>{{ value }}</dd></div></dl>
          </article>
          <details class="factor-lab__details"><summary>{{ $t('factorLab.rawParameters') }}</summary><pre>{{ specifications }}</pre></details>
        </section>
      </a-tab-pane>
    </a-tabs>
  </div>
</template>

<script>
import * as echarts from 'echarts'
import moment from 'moment'
import FactorResearchResult from './FactorResearchResult.vue'
import EvolutionInfo from './EvolutionInfo.vue'
import { getStrategyFactorResearchRun } from '@/api/strategy'
import { factorPortfolio, factorResultRows, researchSpecifications, sortedFactorRows } from '@/utils/factorResearchPresentation'
import { translateStrategyRuntimeError } from '@/utils/strategyRuntimeError'
export default {
  name: 'FactorResearchWorkspace',
  components: { FactorResearchResult, EvolutionInfo },
  props: { result: { type: Object, required: true }, factors: { type: Array, default: () => [] }, isDark: Boolean, accent: { type: String, default: '#1890ff' } },
  data: () => ({ tab: 'overview', selectedId: '', page: 1, pageSize: 10, sortField: 'netReturn', ascending: false, detail: null, detailLoading: false, detailError: '', sequence: 0, chart: null, observer: null, detailCache: {} }),
  computed: {
    isBenchmark () { return this.result.researchMode === 'benchmark' },
    isSegmented () { return this.isBenchmark && this.result.evaluationMode !== 'full' },
    rows () { return factorResultRows(this.result) },
    ranked () { return sortedFactorRows(this.rows, this.sortField, this.ascending) },
    choices () { return this.result.combinedResult ? [{ ...this.result.combinedResult, portfolio: factorPortfolio(this.result.combinedResult) }, ...this.ranked] : this.ranked },
    current () { return this.choices.find(item => item.factorId === this.selectedId) || {} },
    selectedPortfolio () { return this.current.portfolio || factorPortfolio(this.detail) },
    assumptions () { return this.result.executionAssumptions || {} },
    coverage () { return this.current.dataCoverage || (this.detail && this.detail.dataCoverage) || (this.detail && this.detail.sampleDiagnostics) || {} },
    specifications () { return researchSpecifications(this.result, this.selectedId) },
    combinationRequested () { return this.result.combinationRequested === true },
    correlation () { return this.result.correlation || {} },
    skippedText () { return (this.result.symbolsSkipped || []).map(item => typeof item === 'string' ? item : `${item.symbol || item.instrument || ''}: ${this.localizeError(item.error || item.reason || '')}`).join('\n') },
    chartRows () {
      const rows = this.choices.filter(item => item.portfolio && (item.portfolio.curve || []).length).map(item => ({ id: item.factorId, points: item.portfolio.curve }))
      if (this.selectedPortfolio && this.selectedPortfolio.baselineCurve) rows.unshift({ id: 'baseline', points: this.selectedPortfolio.baselineCurve })
      return rows
    },
    metrics () {
      const portfolio = this.selectedPortfolio || {}
      return [
        { label: this.$t('strategyV2.factorResearch.netReturn'), value: this.rate(portfolio.netReturn), tone: this.tone(portfolio.netReturn) },
        { label: this.$t('factorLab.baseline'), value: this.rate(portfolio.baselineReturn), tone: this.tone(portfolio.baselineReturn) },
        { label: this.$t('factorLab.excess'), value: this.rate(portfolio.excessReturn), tone: this.tone(portfolio.excessReturn) },
        { label: this.$t('factorLab.drawdown'), value: this.rate(portfolio.maxDrawdown), tone: this.drawdownTone(portfolio.maxDrawdown) },
        { label: this.$t('strategyV2.factorResearch.rankIc'), value: this.number(this.current.rankIc, 4), tone: this.tone(this.current.rankIc) },
        { label: this.$t('strategyV2.factorResearch.turnover'), value: this.rate(portfolio.averageTurnover), tone: '' }
      ]
    },
    columns () {
      return [
        { title: '#', width: 55, customRender: (text, row, index) => (this.page - 1) * this.pageSize + index + 1 },
        { title: this.$t('strategyV2.factorResearch.factor'), dataIndex: 'factorId', width: 240, scopedSlots: { customRender: 'factor' } },
        { title: this.$t('strategyV2.factorResearch.netReturn'), key: 'netReturn', sorter: true, sortOrder: this.order('netReturn'), scopedSlots: { customRender: 'return' } },
        { title: this.$t('strategyV2.factorResearch.rankIc'), dataIndex: 'rankIc', sorter: true, sortOrder: this.order('rankIc'), scopedSlots: { customRender: 'ic' } },
        { title: this.$t('strategyV2.factorResearch.coverage'), dataIndex: 'coverage', sorter: true, sortOrder: this.order('coverage'), scopedSlots: { customRender: 'coverage' } },
        { title: this.$t('factorLab.drawdown'), key: 'maxDrawdown', sorter: true, sortOrder: this.order('maxDrawdown'), scopedSlots: { customRender: 'drawdown' } }
      ]
    },
    validationColumns () { return ['factorId', 'trainRankIc', 'testRankIc', 'qValue', 'classification'].map(key => ({ title: this.$t(`strategyV2.factorResearch.${key === 'factorId' ? 'factor' : key === 'qValue' ? 'significance' : key}`), dataIndex: key, customRender: value => key === 'classification' ? this.$t(`strategyV2.factorResearch.classification.${value}`) : key === 'factorId' ? this.name(value) : this.number(value, 4) })) }
  },
  watch: {
    result: { immediate: true, handler () { this.sequence++; this.detailCache = {}; this.detail = null; this.sortField = this.isSegmented ? 'testRankIc' : 'netReturn'; this.selectedId = (this.ranked[0] || {}).factorId || ''; this.page = 1; this.tab = 'overview'; this.loadDetail(); this.redraw() } },
    tab () { this.redraw() },
    isDark () { this.redraw() },
    accent () { this.redraw() },
    '$i18n.locale' () { this.redraw() }
  },
  mounted () { this.redraw() },
  beforeDestroy () { this.sequence++; if (this.observer) this.observer.disconnect(); if (this.chart) this.chart.dispose() },
  methods: {
    parameterName (key) { if (key === 'period') return this.$t('factorLab.parameterPeriod'); return this.$te(`factorLibrary.params.${key}`) ? this.$t(`factorLibrary.params.${key}`) : key.replace(/_/g, ' ') },
    name (id) { if (id === 'baseline') return this.$t('factorLab.baseline'); if (id === 'combined') return this.$t('factorLab.combination'); const item = this.factors.find(f => f.factor_id === id); return item ? (item.name_i18n_key && this.$te(item.name_i18n_key) ? this.$t(item.name_i18n_key) : item.display_name || id) : id },
    rate (value) { return value == null || !Number.isFinite(Number(value)) ? '—' : `${(Number(value) * 100).toFixed(2)}%` },
    number (value, digits = 2) { return value == null || !Number.isFinite(Number(value)) ? '—' : Number(value).toFixed(digits) },
    tone (value) { return value == null ? '' : Number(value) > 0 ? 'positive' : Number(value) < 0 ? 'negative' : '' },
    drawdownTone (value) { return value != null && Number(value) > 0 ? 'negative' : '' },
    order (key) { return key === this.sortField ? this.ascending ? 'ascend' : 'descend' : null },
    tableChange (pagination, filters, sorter) { this.page = pagination.current; this.pageSize = pagination.pageSize; if (sorter && sorter.order) { this.sortField = sorter.columnKey || sorter.field; this.ascending = sorter.order === 'ascend' } },
    selectResult () {
      const detail = this.loadDetail()
      this.redraw()
      return detail
    },
    openAnalysis (id) { this.selectedId = id; this.tab = 'analysis'; return this.loadDetail() },
    localizeError (error) { return translateStrategyRuntimeError(error, key => this.$t(key)) || String(error || '') },
    heat (value) { return value == null ? {} : { background: `color-mix(in srgb, ${Number(value) >= 0 ? this.accent : 'var(--lab-negative)'} ${Math.abs(Number(value)) * 42 + 4}%, var(--lab-surface))` } },
    chartTooltip (points) {
      const rows = Array.isArray(points) ? points : [points]
      const date = rows[0] && rows[0].value && moment(rows[0].value[0]).format('YYYY-MM-DD')
      return [date || '', ...rows.map(point => `${point.marker || ''}${echarts.format.encodeHTML(this.name(point.seriesId))}: <b>${Number(point.value[1]).toFixed(2)}%</b>`)].join('<br>')
    },
    async loadDetail () {
      const sequence = ++this.sequence
      this.detailError = ''; this.detail = null; this.detailLoading = false
      if (!this.isBenchmark) { this.detail = this.result; return }
      if (this.selectedId === 'combined') { this.detail = this.result.combinedResult; return }
      if (this.detailCache[this.selectedId]) { this.detail = this.detailCache[this.selectedId]; return }
      const row = this.rows.find(item => item.factorId === this.selectedId)
      if (!row || !row.runId) return
      this.detailLoading = true
      try { const response = await getStrategyFactorResearchRun(row.runId); if (sequence !== this.sequence) return; this.detail = response.data && response.data.result; this.$set(this.detailCache, this.selectedId, this.detail); this.redraw() } catch (error) { if (sequence === this.sequence) this.detailError = error.backendMessage || this.$t('strategyV2.factorResearch.historyLoadFailed') } finally { if (sequence === this.sequence) this.detailLoading = false }
    },
    redraw () { this.$nextTick(this.renderChart) },
    renderChart () {
      if (!this.$refs.comparison || this.tab !== 'overview') return
      if (!this.$refs.comparison.clientWidth || !this.$refs.comparison.clientHeight) return
      if (this.chart && this.chart.getDom() !== this.$refs.comparison) { this.chart.dispose(); this.chart = null; if (this.observer) this.observer.disconnect() }
      if (!this.chart) { this.chart = echarts.init(this.$refs.comparison); this.observer = new ResizeObserver(() => this.chart && this.chart.resize()); this.observer.observe(this.$refs.comparison) }
      const muted = this.isDark ? '#a3abb6' : '#677489'
      const selected = ((this.chart.getOption() || {}).legend || [])[0]?.selected || {}
      this.chart.setOption({
        color: [this.accent, '#2d9a7b', '#bc62bf', '#d99930', '#528acb', '#c85872', '#7a86bd', '#6aa247'],
        animation: false,
        tooltip: { trigger: 'axis', confine: true, appendToBody: false, backgroundColor: this.isDark ? '#24282d' : '#fff', textStyle: { color: this.isDark ? '#e6ebf0' : '#273444' }, formatter: this.chartTooltip },
        legend: { type: 'scroll', top: 0, textStyle: { color: muted }, inactiveColor: this.isDark ? '#484b50' : '#c6cbd3', selected, formatter: id => this.name(id), pageTextStyle: { color: muted } },
        grid: { left: 55, right: 20, top: 54, bottom: 65 },
        xAxis: { type: 'time', axisLabel: { color: muted, formatter: value => moment(value).format('YY/MM/DD') } },
        yAxis: { type: 'value', axisLabel: { color: muted, formatter: '{value}%' }, splitLine: { lineStyle: { color: this.isDark ? '#30343b' : '#e7ebf1' } } },
        dataZoom: [{ type: 'inside' }, { type: 'slider', height: 18, bottom: 8, borderColor: 'transparent', textStyle: { color: muted } }],
        series: this.chartRows.map(row => ({ id: row.id, name: row.id, type: 'line', showSymbol: false, connectNulls: false, lineStyle: { width: row.id === this.selectedId ? 3 : 1.5, type: row.id === 'baseline' ? 'dashed' : 'solid' }, ...(row.id === 'baseline' ? { itemStyle: { color: muted } } : {}), data: row.points.map(point => [moment.utc(point.time).valueOf(), (Number(point.net) - 1) * 100]) }))
      }, true)
      this.chart.resize()
    }
  }
}
</script>

<style lang="less" scoped>
.factor-lab {
  --lab-surface: #f7f8fb; --lab-border: #e7ebf1; --lab-muted: #6c7890; --lab-text: #273444; --lab-positive: #168466; --lab-negative: #dc354c;
  --evo-muted: var(--lab-muted); --evo-accent: var(--primary-color); --evo-surface: var(--lab-surface);
  color: var(--lab-text); min-width: 0;
  &--dark { --lab-surface: #1b1e22; --lab-border: #30343b; --lab-muted: #9aa4b2; --lab-text: #e1e7ef; --lab-positive: #51c99b; --lab-negative: #ff6674; }
  &__context { display: flex; gap: 12px; flex-wrap: wrap; color: var(--lab-muted); font-size: 12px; margin-bottom: 12px; }
  &__selection { position: sticky; top: 0; z-index: 6; display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 8px 0; background: var(--backtest-surface, #fff); label { flex: none; margin: 0; font-size: 12px; color: var(--lab-muted); } .ant-select { min-width: 0; flex: 1; max-width: 480px; } }
  &__tabs { overflow: visible; }
  &__tabs /deep/ .ant-tabs-bar { position: sticky; top: 48px; z-index: 5; background: var(--backtest-surface, #fff); }
  &__tabs /deep/ .factor-detail-tabs .ant-tabs-bar { position: static; }
  &__specification { padding: 14px; border: 1px solid var(--lab-border); border-radius: 8px; margin-bottom: 10px; > strong { display: block; font-size: 13px; } > span { color: var(--lab-muted); font-size: 12px; } dl { margin-top: 8px; display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 0 20px; div { padding: 8px 0; } } }
  &__metrics { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 12px; margin: 16px 0 24px; article { display: flex; flex-direction: column; gap: 12px; border: 1px solid var(--lab-border); border-radius: 10px; padding: 18px; background: var(--lab-surface); } span { color: var(--lab-muted); font-size: 12px; } strong { font-size: 24px; font-variant-numeric: tabular-nums; } }
  &__section { margin: 20px 0; min-width: 0; }
  &__heading { display: flex; align-items: center; gap: 8px; margin-bottom: 14px; h3 { margin: 0; color: var(--lab-text); font-size: 16px; } > span { margin-left: auto; color: var(--lab-muted); font-size: 12px; } }
  &__chart { height: 360px; width: 100%; }
  &__link { border: 0; background: none; color: var(--primary-color); cursor: pointer; padding: 0; font-weight: 600; text-align: start; }
  code { display: block; color: var(--lab-muted); font-size: 11px; overflow-wrap: anywhere; }
  &__details { border: 1px solid var(--lab-border); border-radius: 8px; margin: 16px 0; padding: 14px; summary { cursor: pointer; font-weight: 600; } pre { white-space: pre-wrap; margin: 12px 0 0; } }
  &__matrix { overflow: auto; margin-top: 16px; max-height: 420px; td, th { min-width: 100px; text-align: center; border: 2px solid var(--lab-surface); padding: 10px; font-size: 11px; } }
  dl { margin: 0; div { display: flex; justify-content: space-between; gap: 18px; border-bottom: 1px solid var(--lab-border); padding: 12px 0; } dt { color: var(--lab-muted); } dd { margin: 0; text-align: end; } }
  .positive { color: var(--lab-positive); } .negative { color: var(--lab-negative); }
  /deep/ .ant-tabs-bar { margin-bottom: 18px; border-color: var(--lab-border); }
  /deep/ .ant-tabs-tabpane { color: var(--lab-text); }
  /deep/ .ant-table { color: var(--lab-text); background: transparent; }
  /deep/ .ant-table-thead > tr > th { background: var(--lab-surface); color: var(--lab-muted); border-color: var(--lab-border); }
  /deep/ .ant-table-tbody > tr > td { border-color: var(--lab-border); }
  /deep/ .ant-table-tbody > tr:hover > td { background: var(--lab-surface); }
  /deep/ .ant-alert { margin-bottom: 12px; }
  button:focus-visible, summary:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 3px; }
}
@media (max-width: 760px) { .factor-lab { &__metrics { grid-template-columns: repeat(2,minmax(0,1fr)); article { padding: 12px; } strong { font-size: 21px; } } &__selection { flex-wrap: wrap; .ant-select { width: 100%; } } } }
</style>
