<template>
  <details v-if="view && view.status !== 'disabled'" class="equity-evidence">
    <summary>
      <strong>{{ view.symbol || symbol }}</strong>
      <span v-if="view.price && view.price.price != null">
        {{ number(view.price.price) }} {{ view.currency }}
        <template v-if="view.price.changePercent != null"> · {{ number(view.price.changePercent) }}%</template>
      </span>
      <span v-if="view.status !== 'ready'" role="status">{{ stateLabel }}</span>
      <span v-else-if="view.last_session">{{ view.last_session }} · {{ view.sessions }} {{ label('sessions') }}</span>
      <span v-else role="status">{{ label('partial') }}</span>
      <span class="equity-evidence__toggle">{{ label('sources') }} <a-icon type="down" /></span>
    </summary>
    <section>
      <p v-if="view.company">{{ view.company.name }} <small>{{ view.company.isin || view.company.cik }}</small></p>
      <p v-if="view.price && view.price.price != null">
        {{ view.price.source }} · {{ localTime(view.price.timestamp) }} · {{ view.timezone }}
        <template v-if="view.price.session"> · {{ label(view.price.session === 'regular' ? 'regular' : 'closed') }}</template>
      </p>
      <p v-if="view.adjustment === 'qfq'">{{ label('adjusted') }}</p>
      <p v-if="view.company && view.company.ipo_date">{{ label('listed') }} · {{ view.company.ipo_date }}</p>
      <p v-if="view.fundamental && view.fundamental.market_cap">
        {{ label('cap') }} · {{ number(view.fundamental.market_cap) }} {{ view.currency }} · Eastmoney
      </p>
      <p v-if="ratios.length">{{ ratios.join(' · ') }} · Eastmoney</p>
      <a v-if="quarter" :href="link(quarter.source_url)" target="_blank" rel="noopener noreferrer">
        <strong>SEC · {{ label('quarter') }} · {{ quarter.period_start }} — {{ quarter.period_end }}</strong>
        <span v-if="quarter.income_statement.total_revenue != null">
          {{ label('quarterRevenue') }} {{ number(quarter.income_statement.total_revenue) }} {{ quarter.currency }}
          <template v-if="quarter.derived && quarter.derived.revenue_growth != null">
            · {{ label('yoy') }} {{ number(quarter.derived.revenue_growth, 2) }}%
          </template>
        </span>
        <span v-if="quarter.income_statement.net_income != null">
          {{ label('netIncome') }} {{ number(quarter.income_statement.net_income) }} {{ quarter.currency }}
        </span>
      </a>
      <template v-if="view.revenue && view.revenue.length">
        <strong>{{ label('revenue') }} · SEC</strong>
        <a v-for="point in view.revenue" :key="point.period_end" :href="link(point.source_url)" target="_blank" rel="noopener noreferrer">
          {{ point.period_end }} · {{ number(point.value) }} {{ point.unit }} <a-icon type="export" />
        </a>
      </template>
      <a v-for="row in view.events" :key="row.event_id" :href="link(row.url)" target="_blank" rel="noopener noreferrer">
        <small>{{ row.source }} · {{ row.filing_date || localTime(row.datetime) }} · {{ label(row.evidence_depth === 'document_excerpt' ? 'excerpt' : 'title') }}</small>
        {{ row.form || row.headline }} <a-icon type="export" />
      </a>
      <template v-if="view.news && view.news.length">
        <strong>{{ label('news') }}</strong>
        <a v-for="item in view.news" :key="item.event_id" :href="link(item.url)" target="_blank" rel="noopener noreferrer">
          <small>{{ localTime(item.datetime) }} · {{ item.source }}</small> {{ item.headline }}
        </a>
      </template>
      <a v-for="item in macroRows" :key="item.series" :href="link(item.source_url)" target="_blank" rel="noopener noreferrer">
        BLS · {{ item.period }} · {{ item.series === 'CES0000000001' ? label('payroll') : 'CPI-U' }} {{ number(item.value) }}
        <small v-if="preliminary(item)"> · {{ label('preliminary') }}</small>
      </a>
      <p v-for="rate in rates" :key="rate.metric">HKMA · {{ rate.period }} · HIBOR {{ rate.label }} {{ number(rate.value) }}%</p>
      <p v-if="gaps.length" class="equity-evidence__gaps">{{ label('gaps') }} · {{ gaps.join(' · ') }}</p>
      <p v-if="view.id"><small>{{ label('collected') }} · {{ localTime(view.as_of) }} · {{ view.timezone }} · {{ view.id.slice(0, 12) }}</small></p>
      <button v-if="!evidence && view.status !== 'pending'" type="button" @click="refresh">{{ $t('common.refresh') }}</button>
    </section>
  </details>
</template>

<script>
import { blsRows, hiborRows, pollDelay } from './equityEvidence.mjs'
import { equityContext } from '@/api/fast-analysis'

export default {
  name: 'EquityEvidence',
  props: {
    market: { type: String, default: '' },
    symbol: { type: String, default: '' },
    evidence: { type: Object, default: null }
  },
  data () {
    return { current: null, generation: 0, timer: null, inactive: false }
  },
  computed: {
    target () { return this.evidence ? '' : [this.market, this.symbol].join(':') },
    view () { return this.evidence || this.current },
    quarter () {
      const period = this.view?.fundamental?.financial_statements?.latest_quarter
      return period?.income_statement ? period : null
    },
    ratios () {
      const data = this.view?.fundamental
      if (this.view?.market !== 'HKStock' || !data) return []
      const labels = {
        profit_margin: 'fastAnalysis.metricPart.profit_margin',
        roe: 'fastAnalysis.metricPart.roe',
        roa: 'factor.return_on_assets.name'
      }
      return Object.keys(labels).filter(key => Number.isFinite(data[key]))
        .map(key => this.$t(labels[key]) + ' ' + this.number(data[key], 2) + '%')
    },
    macroRows () { return blsRows(this.view) },
    rates () { return hiborRows(this.view) },
    stateLabel () {
      return this.label(['pending', 'stale', 'partial'].includes(this.view.status) ? this.view.status : 'notReady')
    },
    gaps () {
      const keys = {
        directory: 'directory',
        daily_window: 'sessions',
        annual_revenue: 'revenue',
        historical_hibor: 'historical',
        disclosures: 'title',
        filings: 'title',
        company: 'listed',
        security: 'listed',
        news: 'news',
        daily: 'sessions',
        stale_quote: 'stale',
        quote: 'stale',
        quote_identity: 'stale',
        financials: 'quarter',
        fundamental: 'cap',
        us_macro: 'macro',
        hibor: 'historical'
      }
      return [...new Set((this.view?.gaps || []).map(key => this.label(keys[key] || 'excerpt')))]
    }
  },
  watch: {
    target: { immediate: true, handler () { this.refresh() } }
  },
  mounted () {
    if (!this.evidence) document.addEventListener('visibilitychange', this.onVisibility)
  },
  deactivated () {
    this.inactive = true
    this.suspend()
  },
  activated () {
    if (!this.inactive) return
    this.inactive = false
    this.refresh()
  },
  beforeDestroy () {
    document.removeEventListener('visibilitychange', this.onVisibility)
    this.suspend()
  },
  methods: {
    preliminary (item) { return item.footnotes?.some?.(note => note?.code === 'P') },
    label (key) { return this.$t('equityResearch.' + key) },
    number (value, digits = 6) { return Number(value).toLocaleString(this.$i18n.locale, { maximumFractionDigits: digits }) },
    localTime (value) {
      if (!value) return ''
      const date = new Date(value)
      if (!Number.isFinite(date.getTime())) return ''
      try {
        return date.toLocaleString(this.$i18n.locale, { timeZone: this.view.timezone })
      } catch {
        return date.toISOString()
      }
    },
    link (url) { return /^https:\/\//i.test(url || '') ? url : undefined },
    cancel () {
      clearTimeout(this.timer)
      this.timer = null
      this.generation++
    },
    onVisibility () {
      if (this.inactive || this.evidence) return
      if (document.hidden) this.suspend()
      else this.refresh()
    },
    suspend () {
      this.cancel()
      if (this.current?.status === 'ready') this.$emit('reset')
      this.current = null
    },
    refresh () {
      this.cancel()
      this.current = null
      if (this.evidence || this.inactive || !['USStock', 'HKStock'].includes(this.market) || !this.symbol) return
      if (typeof document !== 'undefined' && document.hidden) return
      this.$emit('reset')
      const generation = this.generation
      this.timer = setTimeout(() => this.load(generation), 200)
    },
    async load (generation, startedAt = Date.now()) {
      if (generation !== this.generation) return
      this.timer = null
      let record
      try {
        const result = await equityContext({ market: this.market, symbol: this.symbol })
        record = result?.data
      } catch (e) {
        record = { status: [404, 405].includes(e?.response?.status) ? 'disabled' : 'unavailable' }
      }
      if (generation !== this.generation) return
      if (!record?.status || (record.status === 'ready' && !record.id)) record = { status: 'unavailable' }
      this.current = record
      if (record.status === 'disabled') {
        this.$emit('disabled', { market: this.market, symbol: this.symbol, disabled: true })
      } else if (record.status === 'ready') {
        this.$emit('ready', { market: this.market, symbol: this.symbol, id: record.id })
        this.timer = setTimeout(() => this.refresh(), 600000)
      } else {
        const delay = pollDelay(record.status, Date.now() - startedAt)
        if (delay) this.timer = setTimeout(() => this.load(generation, startedAt), delay)
        else if (record.status === 'pending') this.current = { status: 'unavailable' }
      }
    }
  }
}
</script>

<style scoped>
.equity-evidence {
  margin: 4px 0 8px;
  border-radius: 9px;
  background: var(--report-bg, var(--qd-panel-soft));
  color: var(--report-text, var(--qd-text));
  font-size: 12px;
  overflow-wrap: anywhere;
}
.equity-evidence summary {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px 12px;
  padding: 8px 12px;
  cursor: pointer;
}
.equity-evidence__toggle { margin-inline-start: auto; }
.equity-evidence[open] .anticon-down { transform: rotate(180deg); }
.equity-evidence section { max-height: min(32vh, 310px); overflow-y: auto; padding: 4px 12px 12px; }
.equity-evidence a > span { display: block; }
.equity-evidence p { margin: 4px 0; }
.equity-evidence small { font-size: 11px; opacity: 0.8; }
.equity-evidence a, .equity-evidence button {
  display: block;
  color: inherit;
  background: transparent;
  border: 0;
  padding: 4px 0;
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.equity-evidence__gaps { font-weight: 600; }
</style>
