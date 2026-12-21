<template>
  <details v-if="view && view.status !== 'disabled'" class="equity-evidence">
    <summary>
      <strong>{{ view.symbol || symbol }}</strong>
      <span v-if="view.price && view.price.price != null">
        {{ number(view.price.price) }} {{ view.currency }}
        <template v-if="view.price.changePercent != null"> · {{ number(view.price.changePercent) }}%</template>
      </span>
      <span v-if="view.price && view.price.basis === 'daily_close'" role="status">
        {{ view.last_session }} · {{ $t('fastAnalysis.refClose') }}
      </span>
      <span v-else-if="view.status !== 'ready'" role="status">{{ stateLabel }}</span>
      <span v-else-if="view.last_session">{{ view.last_session }} · {{ view.sessions }} {{ label('sessions') }}</span>
      <span v-else role="status">{{ label('partial') }}</span>
      <span class="equity-evidence__toggle">{{ label('sources') }} <a-icon type="down" /></span>
    </summary>
    <section>
      <p v-if="view.company">{{ view.company.name }} <small>{{ view.company.isin || view.company.cik }}</small></p>
      <p v-if="view.price && view.price.price != null">
        {{ view.price.source }} · {{ view.price.basis === 'daily_close' ? view.last_session : localTime(view.price.timestamp) }} · {{ view.timezone }}
        <template v-if="view.price.session"> · {{ label(view.price.session === 'regular' ? 'regular' : 'closed') }}</template>
      </p>
      <p v-if="view.adjustment === 'qfq'">{{ label('adjusted') }}</p>
      <p v-if="view.company && view.company.ipo_date">{{ label('listed') }} · {{ view.company.ipo_date }}</p>
      <p v-if="view.fundamental && view.fundamental.market_cap">
        {{ label('cap') }} · {{ number(view.fundamental.market_cap) }} {{ view.currency }} · Eastmoney
      </p>
      <p v-if="ratios.length">{{ ratios.join(' · ') }} · Eastmoney</p>
      <details v-if="hiring || companyEvents.length" class="equity-evidence__more">
        <summary>{{ label('companySignals') }} · {{ companyEvents.length + (hiring ? 1 : 0) }}</summary>
        <div v-if="hiring" class="equity-evidence__row">
          <a :href="hiring.href" target="_blank" rel="noopener noreferrer">
            {{ hiring.title }} · {{ label(hiring.basis === 'distinct_internal_job_ids' ? 'boardPositions' : 'boardAds') }}
            <strong>{{ number(hiring.count) }}</strong> · {{ hiring.as_of.slice(0, 10) }} UTC
          </a>
          <small>{{ label('boardScope') }}</small>
          <p v-for="point in hiring.comparisons" :key="point.prior_as_of">
            {{ label('versus') }} {{ point.prior_as_of.slice(0, 10) }} · {{ delta(point.change) }}
            <small v-if="numeric(point.change_pct)"> ({{ delta(point.change_pct) }}%)</small>
          </p>
          <p v-if="hiring.roles.length">{{ label('roleExamples') }} · {{ hiring.roles.join(' · ') }}</p>
        </div>
        <div v-for="(item, index) in companyEvents" :key="'signal-' + index" class="equity-evidence__row">
          <strong>{{ label(item.kind) }}</strong> · {{ item.date }}
          <small v-if="item.basis === 'news_lead'"> · {{ label('newsLead') }}</small>
          <small v-else-if="item.basis === 'filing_title'"> · {{ label('title') }}</small>
          <small v-if="item.filing_mentions_10b5_1_plan"> · {{ label('planMention') }}</small>
          <a v-if="item.href" :href="item.href" target="_blank" rel="noopener noreferrer">{{ item.title }}</a>
          <p v-else>{{ item.title }}</p>
          <template v-if="item.transactions && item.transactions.length">
            <p v-for="(owner, ownerIndex) in item.reporting_owners" :key="'owner-' + ownerIndex">
              {{ owner.name }}<template v-if="owner.title"> · {{ owner.title }}</template>
            </p>
            <p v-for="(entry, entryIndex) in item.transactions" :key="'trade-' + entryIndex">{{ transactionLine(entry) }}</p>
          </template>
          <p v-else-if="item.excerpt && item.excerpt !== item.title" class="equity-evidence__excerpt">{{ item.excerpt }}</p>
        </div>
      </details>
      <a v-if="showQuarter" :href="link(quarter.source_url)" target="_blank" rel="noopener noreferrer">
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
      <template v-if="annualHistory.length">
        <strong>{{ label('revenue') }} · SEC</strong>
        <a v-for="point in annualHistory" :key="point.period_end" :href="link(point.source_url)" target="_blank" rel="noopener noreferrer">
          {{ point.period_end }} · {{ number(point.value) }} {{ point.unit }} <a-icon type="export" />
        </a>
      </template>
      <details v-if="periods.length" open class="equity-evidence__more">
        <summary>{{ label('periods') }} · {{ periods.length }}</summary>
        <div v-for="row in periods" :key="row.period_type + row.period_end" class="equity-evidence__row">
          <a :href="link(row.source_url)" target="_blank" rel="noopener noreferrer">
            {{ $t(financialPeriodKey(row.period_type)) }} · {{ row.period_end }} · {{ row.source }}
          </a>
          <p v-if="numeric(row.total_revenue)">
            {{ label('sales') }} {{ number(row.total_revenue) }} {{ row.currency }}
            <small v-if="numeric(row.revenue_yoy_pct)"> · {{ label('yoy') }} {{ delta(row.revenue_yoy_pct) }}%</small>
            <small v-if="numeric(row.revenue_qoq_pct)"> · {{ label('qoq') }} {{ delta(row.revenue_qoq_pct) }}%</small>
          </p>
          <p v-if="numeric(row.net_income)">
            {{ label('netIncome') }} {{ number(row.net_income) }} {{ row.currency }}
            <small v-if="numeric(row.net_income_yoy_pct)"> · {{ label('yoy') }} {{ delta(row.net_income_yoy_pct) }}%</small>
            <small v-if="numeric(row.net_income_qoq_pct)"> · {{ label('qoq') }} {{ delta(row.net_income_qoq_pct) }}%</small>
          </p>
          <p v-if="numeric(row.net_margin_change_pp)">{{ label('marginChange') }} {{ delta(row.net_margin_change_pp) }}</p>
        </div>
      </details>
      <div v-for="row in view.events" :key="row.event_id" class="equity-evidence__row">
        <a :href="link(row.url)" target="_blank" rel="noopener noreferrer">
          <small>{{ row.source }} · {{ row.filing_date || localTime(row.datetime) }}</small>
          {{ row.form ? filingTitle(row.form) : row.headline }} <a-icon type="export" />
        </a>
        <details v-if="row.transactions && row.transactions.length" class="equity-evidence__more">
          <summary>{{ label('transactions') }} · {{ row.transactions.length }}</summary>
          <p v-for="(entry, index) in row.transactions" :key="index">
            {{ transactionLine(entry) }}
          </p>
        </details>
        <details v-else-if="row.summary" class="equity-evidence__more">
          <summary>{{ label('excerpt') }}</summary>
          <p class="equity-evidence__excerpt">{{ row.summary }}</p>
        </details>
        <small v-else>{{ label('title') }}</small>
      </div>
      <template v-if="view.news && view.news.length">
        <strong>{{ label('news') }}</strong>
        <div v-for="item in view.news" :key="item.event_id" class="equity-evidence__row">
          <a :href="link(item.url)" target="_blank" rel="noopener noreferrer">
            <small>{{ localTime(item.datetime) }} · {{ item.source }}</small> {{ item.headline }}
          </a>
          <p v-if="item.summary">{{ item.summary }}</p>
          <p v-if="item.observed_window && item.observed_window.first_session && numeric(item.observed_window.return_pct)">
            {{ label('firstClose') }} · {{ item.observed_window.first_session }} · {{ delta(item.observed_window.return_pct) }}%
            <small v-if="numeric(item.observed_window.volume_vs_prior_20x)">
              · {{ label('volumeRatio') }} {{ number(item.observed_window.volume_vs_prior_20x, 3) }}×
            </small>
          </p>
        </div>
      </template>
      <div v-for="item in macroRows" :key="item.series" class="equity-evidence__row">
        <a :href="link(item.source_url)" target="_blank" rel="noopener noreferrer">
          BLS · {{ item.period }} · {{ label(item.series === 'CES0000000001' ? 'payroll' : 'rawCpi') }} {{ number(item.value) }}
          <small v-if="preliminary(item)"> · {{ label('preliminary') }}</small>
        </a>
        <p v-if="blsChanges(item)">{{ blsChanges(item) }}</p>
      </div>
      <p v-for="rate in rates" :key="rate.metric">
        HKMA · {{ rate.period }} · HIBOR {{ rate.label }} {{ number(rate.value) }}%
        <small v-if="rate.previousDate"> · {{ label('versus') }} {{ rate.previousDate }} {{ delta(rate.changeBps, 3) }} bp</small>
      </p>
      <p v-if="gaps.length" class="equity-evidence__gaps">{{ label('gaps') }} · {{ gaps.join(' · ') }}</p>
      <p v-if="view.id"><small>{{ label('collected') }} · {{ localTime(view.as_of) }} · {{ view.timezone }} · {{ view.id.slice(0, 12) }}</small></p>
      <button v-if="!evidence && view.status !== 'pending'" type="button" @click="refresh">{{ $t('common.refresh') }}</button>
    </section>
  </details>
</template>

<script>
import { blsRows, hiborRows, pollDelay, previewTiming } from './equityEvidence.mjs'
import { financialPeriodKey } from '@/utils/researchNote'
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
    hiring () {
      const value = this.view?.hiring
      const href = this.companyLink(value?.display_url) || this.companyLink(value?.source_url)
      if (!href || !value.title || typeof value.as_of !== 'string' || !Number.isInteger(value.count) || value.count < 0) return null
      return {
        ...value,
        href,
        roles: Array.isArray(value.roles) ? value.roles.filter(role => typeof role === 'string').slice(0, 4) : [],
        comparisons: Array.isArray(value.comparisons)
          ? value.comparisons.filter(point => typeof point?.prior_as_of === 'string' && this.numeric(point.change)).slice(0, 3)
          : []
      }
    },
    companyEvents () {
      const kinds = ['upstream', 'downstream', 'industry_chain', 'executive_change', 'insider_trade', 'buyback', 'issuance']
      return [this.view?.supply_chain, this.view?.capital_events].filter(Array.isArray).flat()
        .filter(item => kinds.includes(item?.kind) && item.date && (item.title || item.excerpt))
        .map(item => ({
          ...item,
          title: item.basis === 'ownership_filing' ? this.filingTitle(item.title) : item.title || item.excerpt,
          href: this.companyLink(item.source_url)
        }))
        .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    },
    periods () {
      if (!Array.isArray(this.view?.financial_periods)) return []
      return this.view.financial_periods.filter(row =>
        row?.period_end && row.currency && ['quarterly', 'annual', 'interim', 'ttm'].includes(row.period_type) &&
        (this.numeric(row.total_revenue) || this.numeric(row.net_income))
      )
    },
    annualHistory () {
      return (this.view?.revenue || []).filter(point =>
        !this.periods.some(row => row.period_type === 'annual' && row.period_end === point.period_end && this.numeric(row.total_revenue))
      )
    },
    showQuarter () {
      return this.quarter && !this.periods.some(row => row.period_type === 'quarterly' && row.period_end === this.quarter.period_end)
    },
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
        daily_window: 'dailyBars',
        annual_revenue: 'revenue',
        historical_hibor: 'historical',
        disclosures: 'title',
        filings: 'title',
        company: 'listed',
        security: 'listed',
        news: 'news',
        daily: 'dailyBars',
        stale_quote: 'stale',
        quote: 'stale',
        quote_identity: 'stale',
        financials: 'quarter',
        financial_periods: 'periods',
        fundamental: 'cap',
        us_macro: 'macro',
        hibor: 'historical'
      }
      const missing = this.view?.missing_sessions
      return [...new Set((this.view?.gaps || []).map(key => {
        const label = this.label(keys[key] || 'excerpt')
        return keys[key] === 'dailyBars' && Array.isArray(missing) && missing.length ? `${label} (${missing.length})` : label
      }))]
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
    filingTitle (form) {
      return this.$t('equityResearch.secForm', { id: String(form).replace(/^Form\s+/i, '') })
    },
    transactionLine (entry) {
      const actions = { P: 'purchase', S: 'sale', M: 'exercise', F: 'taxOrExercise', A: 'award', D: 'issuerTransfer', C: 'conversion', G: 'gift' }
      const parts = [entry.date, entry.security]
      if (entry.kind === 'derivative') parts.push(this.label('derivative'))
      if (Object.prototype.hasOwnProperty.call(actions, entry.code)) parts.push(this.label(actions[entry.code]))
      if (entry.side === 'A' || entry.side === 'D') parts.push(this.label(entry.side === 'A' ? 'acquired' : 'disposed'))
      if (entry.shares != null) parts.push(this.label('quantity') + ' ' + entry.shares)
      if (entry.price != null) parts.push(this.label('unitPrice') + ' ' + entry.price)
      if (entry.plan_10b5_1) parts.push('10b5-1')
      return parts.filter(Boolean).join(' · ')
    },
    companyLink (raw) {
      try {
        const url = new URL(raw)
        const hosts = ['jobs.apple.com', 'careers.tencent.com', 'boards-api.greenhouse.io', 'job-boards.greenhouse.io',
          'www.asana.com', 'www.sec.gov', 'di.hkex.com.hk', 'www1.hkexnews.hk', 'www.hkexnews.hk',
          'static.cninfo.com.cn', 'news.google.com', 'www.msn.com']
        if (url.protocol === 'https:' && !url.username && !url.password && hosts.includes(url.host)) return url.href
      } catch {
        return undefined
      }
    },
    financialPeriodKey,
    numeric (value) { return Number.isFinite(value) },
    delta (value, digits = 2) { return (value > 0 ? '+' : '') + this.number(value, digits) },
    blsChanges (row) {
      const payroll = row.series === 'CES0000000001'
      const changes = []
      for (const [key, base] of [['mom', 'previous'], ['yoy', 'year_ago']]) {
        const period = row[base + '_period']
        const change = row[key + (payroll ? '_change_thousands' : '_pct')]
        if (!period || period >= row.period || !this.numeric(change)) continue
        const notes = row[base + '_footnotes']
        const flag = notes?.some?.(note => note?.code === 'P') ? ' ' + this.label('preliminary') : ''
        changes.push(this.label(key) + ' (' + period + flag + ') ' + this.delta(change, 4) + (payroll ? '' : '%'))
      }
      return changes.join(' · ')
    },
    preliminary (item) { return item.footnotes?.some?.(note => note?.code === 'P') },
    label (key) { return this.$t('equityResearch.' + key) },
    number (value, digits = 6) { return Number(value).toLocaleString(this.$i18n.locale, { maximumFractionDigits: digits }) },
    localTime (value) {
      if (!value) return ''
      const date = new Date(value)
      if (!Number.isFinite(date.getTime())) return ''
      try {
        return date.toLocaleString(this.$i18n.locale, { calendar: 'gregory', timeZone: this.view.timezone })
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
        const { expiresAt, refreshIn } = previewTiming(record)
        this.$emit('ready', { market: this.market, symbol: this.symbol, id: record.id, expiresAt })
        this.timer = setTimeout(() => this.refresh(), refreshIn)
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
.equity-evidence > summary {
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
.equity-evidence__row { min-width: 0; padding: 4px 0; font-variant-numeric: tabular-nums; }
.equity-evidence__row + .equity-evidence__row { border-top: 1px solid var(--report-border, var(--qd-border)); }
.equity-evidence__more > summary { padding: 6px 0; cursor: pointer; font-weight: 600; }
.equity-evidence__more > summary:focus-visible { outline: 2px solid currentColor; outline-offset: -2px; }
.equity-evidence__excerpt { white-space: pre-line; line-height: 1.65; }
.equity-evidence__gaps { font-weight: 600; }
</style>
