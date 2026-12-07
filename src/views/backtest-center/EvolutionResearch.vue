<template>
  <section class="research-progress" data-testid="evolution-research">
    <header>
      <div><h2>{{ $t(running ? 'evolutionAi.liveResults' : view === 'process' ? 'evolutionAi.tab.process' : 'evolutionAi.comparison') }} <evolution-info v-if="view !== 'process'" :label="$t('evolutionAi.comparison')" :text="comparisonHint" /></h2></div>
      <span v-if="running" class="research-count">{{ study.completed || 0 }} / {{ study.total || '—' }}</span>
    </header>
    <div v-for="(item, index) in visibleAdvice" :key="index" class="research-advice">
      <a-icon :type="item.status === 'ready' ? 'bulb' : 'info-circle'" />
      <div>
        <strong>{{ $t(index ? fullPeriod ? 'evolutionAi.fullRefinement' : 'evolutionAi.refinement' : 'evolutionAi.proposal') }}</strong>
        <p>{{ item.status === 'ready' ? item.rationale : $t(item.messageKey || 'evolutionAi.unavailable') }}</p>
        <small v-if="item.risks">{{ item.risks }}</small>
      </div>
    </div>
    <p v-if="view !== 'process' && study.comparison" class="research-delta">
      <strong>{{ $t(fullPeriod ? study.comparison.improved ? 'evolutionAi.fullImproved' : 'evolutionAi.fullUnchanged' : study.comparison.improved ? 'evolutionAi.improved' : 'evolutionAi.keepOriginal') }}</strong>
      <span>{{ $t('evolutionAi.returnDelta') }} {{ signed(study.comparison.returnDelta) }} pp</span>
      <span>{{ $t('evolutionAi.drawdownDelta') }} {{ signed(study.comparison.drawdownDelta) }} pp</span>
    </p>
    <div v-if="view !== 'process' && curves.length" class="curve-controls">
      <span>{{ $t('evolutionAi.curveCount', { visible: visibleCurveCount, total: curves.length }) }}</span>
      <button type="button" @click="selectCurves(false)">{{ $t('evolutionAi.showAll') }}</button>
      <button type="button" @click="selectCurves(true)">{{ $t('evolutionAi.invertSelection') }}</button>
    </div>
    <div v-if="view !== 'process' && curves.length" class="curve-legend" :aria-label="$t('evolutionAi.comparison')">
      <button
        v-for="(row, index) in curves"
        :key="row.number"
        type="button"
        :aria-pressed="hiddenCurves.includes(row.number) ? 'false' : 'true'"
        :title="formatParams(row.params)"
        @click="toggleCurve(row.number)">
        <i :style="{ background: curveColor(index) }" />{{ curveName(row) }}
      </button>
    </div>
    <div v-if="view !== 'process' && curves.length" ref="comparisonChart" class="research-chart" :aria-label="$t('evolutionAi.comparison')" />
    <div v-if="view === 'live' && rows.length" class="research-table-wrap">
      <table class="research-table">
        <thead><tr><th>{{ $t('evolutionAi.candidate') }}</th><th>{{ $t('strategyEvolution.parameterSpace') }}</th><th>{{ $t(fullPeriod ? 'evolutionAi.searchScore' : 'evolutionAi.trainingScore') }}</th><th>{{ $t(fullPeriod ? 'evolutionAi.backtestReturn' : 'evolutionAi.validationReturn') }}</th><th>{{ $t('strategyEvolution.maxDrawdown') }}</th></tr></thead>
        <tbody><tr v-for="row in rows" :key="row.number" :class="{ 'is-baseline': row.number === 0 }">
          <td>{{ row.number === 0 ? $t('evolutionAi.baseline') : '#' + row.number }}</td>
          <td><span v-for="(value, key) in row.params" :key="key" class="research-param">{{ key }}=<b>{{ value }}</b></span></td>
          <td>{{ number(row.searchScore) }}</td><td>{{ number(candidateMetrics(row).return) }}%</td><td>{{ number(row.components.maxDrawdown) }}%</td>
        </tr></tbody>
      </table>
    </div>
    <ai-usage-receipt v-if="view !== 'comparison' && study.ai_usage" :usage="study.ai_usage" />
  </section>
</template>

<script>
import * as echarts from 'echarts'
import EvolutionInfo from './EvolutionInfo.vue'
import { evolutionIsFullPeriod, evolutionCandidateMetrics } from '@/utils/evolutionCandidates.mjs'

export default {
  name: 'EvolutionResearch',
  components: { EvolutionInfo, AiUsageReceipt: () => import('@/components/AiUsageReceipt.vue') },
  props: { study: { type: Object, required: true }, view: { type: String, default: 'live' }, running: Boolean, dark: Boolean, accent: { type: String, default: '#52C41A' } },
  data () { return { hiddenCurves: [] } },
  computed: {
    fullPeriod () { return evolutionIsFullPeriod(this.study) },
    curves () { return (this.study.comparisonCurves || []).filter(row => row.points && row.points.length) },
    visibleCurveCount () { return this.curves.filter(row => !this.hiddenCurves.includes(row.number)).length },
    comparisonHint () {
      const stored = this.curves.filter(row => row.number !== 0).length
      const completed = Number((this.study.summary || {}).completedTrials || this.study.completed || stored)
      const parts = [this.$t(this.fullPeriod ? 'evolutionAi.fullComparisonScope' : 'evolutionAi.comparisonScope')]
      if (this.running) parts.push(this.$t(this.fullPeriod ? 'evolutionAi.fullProvisional' : 'evolutionAi.provisional'))
      if (!this.running && stored < completed) parts.push(this.$t('evolutionAi.storedCurves', { stored, completed }))
      return parts.join('\n\n')
    },
    rows () { return [...(this.study.baseline ? [this.study.baseline] : []), ...(this.study.candidates || this.study.topCandidates || [])] },
    visibleAdvice () { return this.view === 'comparison' ? [] : (this.study.advice || []) }
  },
  watch: {
    '$i18n.locale' () { this.$nextTick(this.draw) },
    study () { this.$nextTick(this.draw) },
    view () { this.$nextTick(this.draw) },
    dark () { this.draw() },
    accent () { this.draw() }
  },
  mounted () { this.draw(); window.addEventListener('resize', this.resize) },
  beforeDestroy () { window.removeEventListener('resize', this.resize); if (this.observer) this.observer.disconnect(); if (this.chart) this.chart.dispose() },
  methods: {
    candidateMetrics: evolutionCandidateMetrics,
    curveName (row) { return row.number === 0 ? this.$t('evolutionAi.baseline') : '#' + row.number },
    formatParams (params) { return Object.entries(params || {}).map(([key, value]) => `${key}=${value}`).join(' · ') },
    curveColor (index) {
      if (index === 0) return this.dark ? '#c4cbd2' : '#56616d'
      if (index === 1) return this.accent
      return `hsl(${(index * 137.508 + 210) % 360}, ${this.dark ? 65 : 68}%, ${this.dark ? 65 : 40}%)`
    },
    toggleCurve (number) {
      this.hiddenCurves = this.hiddenCurves.includes(number) ? this.hiddenCurves.filter(value => value !== number) : [...this.hiddenCurves, number]
      this.draw()
    },
    selectCurves (invert) {
      this.hiddenCurves = invert ? this.curves.filter(row => !this.hiddenCurves.includes(row.number)).map(row => row.number) : []
      this.draw()
    },
    number (value) { return value !== null && value !== undefined && Number.isFinite(Number(value)) ? Number(value).toFixed(2) : '—' },
    signed (value) { return (Number(value) > 0 ? '+' : '') + this.number(value) },
    comparisonTooltip (items) {
      const visible = (Array.isArray(items) ? items : [items]).filter(item => item && !this.hiddenCurves.includes(Number(item.seriesId)))
      if (!visible.length) return ''
      const escape = echarts.format.encodeHTML
      const date = new Intl.DateTimeFormat(this.$i18n.locale, { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(visible[0].value[0]))
      return `<strong>${escape(date)}</strong>` + visible.map(item => `<div style="display:flex;align-items:center;gap:16px;margin-top:6px"><span>${item.marker || ''}${escape(item.seriesName)}</span><b style="margin-inline-start:auto;font-variant-numeric:tabular-nums">${this.signed(item.value[1])}%</b></div>`).join('')
    },
    resize () { if (this.chart) this.chart.resize() },
    draw () {
      if (this.chart && this.chart.getDom() !== this.$refs.comparisonChart) {
        this.chart.dispose(); this.chart = null
        if (this.observer) this.observer.disconnect()
      }
      if (!this.$refs.comparisonChart) return
      if (!this.chart) {
        this.chart = echarts.init(this.$refs.comparisonChart)
        this.observer = new ResizeObserver(this.resize)
        this.observer.observe(this.$refs.comparisonChart)
      }
      const style = getComputedStyle(this.$el)
      const text = style.getPropertyValue('--evo-muted').trim() || '#888'
      const border = style.getPropertyValue('--evo-border').trim() || '#888'
      this.chart.setOption({
        color: this.curves.map((row, index) => this.curveColor(index)),
        animation: false,
        tooltip: {
          trigger: 'axis',
          triggerOn: 'mousemove|click',
          confine: true,
          renderMode: 'html',
          enterable: true,
          transitionDuration: 0,
          backgroundColor: style.getPropertyValue('--evo-panel').trim(),
          borderColor: border,
          textStyle: { color: style.getPropertyValue('--evo-text').trim(), fontSize: 12 },
          extraCssText: 'max-height:200px;overflow-y:auto;min-width:150px;',
          axisPointer: { type: 'line', snap: true, lineStyle: { color: text, type: 'dashed' } },
          formatter: this.comparisonTooltip
        },
        legend: { show: false, selected: Object.fromEntries(this.curves.map(row => [this.curveName(row), !this.hiddenCurves.includes(row.number)])) },
        grid: { left: 50, right: 16, top: 16, bottom: 30 },
        xAxis: { type: 'time', axisLabel: { color: text, hideOverlap: true, formatter: value => new Intl.DateTimeFormat(this.$i18n.locale, { year: '2-digit', month: '2-digit', day: '2-digit' }).format(new Date(value)) }, axisLine: { lineStyle: { color: border } } },
        yAxis: { type: 'value', axisLabel: { color: text, formatter: '{value}%' }, splitLine: { lineStyle: { color: border } } },
        series: this.curves.map(row => ({
          id: String(row.number),
          name: this.curveName(row),
          emphasis: { focus: 'series' },
          type: 'line',
          showSymbol: false,
          lineStyle: { width: row.number === 0 ? 2 : 1.8, type: row.number === 0 ? 'dashed' : 'solid' },
          data: row.points.map(point => [point.time, point.value])
        }))
      }, true)
    }
  }
}
</script>

<style scoped lang="less">
.research-progress { margin-bottom: 24px; color: var(--evo-text); }
header { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
h2 { margin: 4px 0 16px; font-size: 19px; color: var(--evo-heading); }
.eyebrow, .research-count { font-size: 12px; color: var(--evo-muted); }
.research-advice { display: flex; align-items: flex-start; gap: 12px; padding: 14px 0; border-top: 1px solid var(--evo-border); }
.research-advice > i { margin-top: 4px; color: var(--evo-accent); }
.research-advice p { margin: 4px 0; line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; }
.research-advice small { color: var(--evo-muted); line-height: 1.6; }
.research-delta { display: flex; flex-wrap: wrap; gap: 8px 20px; margin: 16px 0; }
.research-delta strong { color: var(--evo-heading); }
.curve-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; color: var(--evo-muted); font-size: 12px; }
.curve-controls button { border: 0; background: transparent; padding: 4px 0; color: var(--evo-accent); cursor: pointer; }
.curve-legend { display: flex; flex-wrap: wrap; gap: 4px 8px; max-height: 96px; overflow: auto; margin: 8px 0 12px; }
.curve-legend button { display: inline-flex; align-items: center; gap: 6px; padding: 4px 6px; border: 1px solid transparent; border-radius: 4px; background: transparent; color: var(--evo-text); font-size: 12px; cursor: pointer; }
.curve-legend button:hover { background: var(--evo-surface); border-color: var(--evo-border); }
.curve-legend button[aria-pressed="false"] { opacity: .45; color: var(--evo-muted); text-decoration: line-through; }
.curve-legend button[aria-pressed="false"] i { filter: grayscale(1); }
.curve-legend i { width: 14px; height: 3px; border-radius: 2px; }
.curve-controls button:focus-visible, .curve-legend button:focus-visible { outline: 2px solid var(--evo-accent); outline-offset: 1px; }
.research-chart { width: 100%; height: 260px; }
.research-table-wrap { overflow: auto; border-top: 1px solid var(--evo-border); }
.research-table { width: 100%; text-align: left; font-variant-numeric: tabular-nums; }
th { color: var(--evo-muted); font-weight: 500; white-space: nowrap; }
td, th { padding: 12px 10px; border-bottom: 1px solid var(--evo-border); font-size: 12px; }
td:first-child { white-space: nowrap; }
.is-baseline { background: var(--evo-surface); }
.research-param { display: inline-block; margin: 2px 12px 2px 0; overflow-wrap: anywhere; }
.research-param b { font-weight: 600; }
@media (max-width: 700px) { .research-chart { height: 210px; } .research-table { min-width: 620px; } }
</style>
