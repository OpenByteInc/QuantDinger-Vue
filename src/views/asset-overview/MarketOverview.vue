<template>
  <section class="markets" :aria-label="tr('marketOverview')" :aria-busy="loading">
    <div class="market-head">
      <div class="market-meta">
        <a-icon type="global" aria-hidden="true" />
        <h2>{{ tr('marketOverview') }}</h2>
        <span v-if="failed && quotes.length" class="delayed">{{ tr('delayedQuotes') }}</span>
        <time v-if="updated" :title="updated.toLocaleString(locale)">{{ updated.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) }}</time>
      </div>
      <div class="market-switch" role="group" :aria-label="tr('marketOverview')">
        <button
          v-for="(label,kind) in groups"
          :key="kind"
          :aria-pressed="group===kind"
          type="button"
          @click="selectGroup(kind)">{{ tr(label) }}</button>
      </div>
    </div>
    <ul v-if="quotes.length" :key="group">
      <li v-for="quote in quotes" :key="quote.key">
        <span class="quote-name">{{ quote.label }}</span>
        <strong :class="quote.tone">{{ quote.price }} <small v-if="quote.unit">{{ quote.unit }}</small></strong>
        <span class="move" :class="quote.tone">{{ quote.change }}</span>
      </li>
    </ul>
    <div v-else class="market-empty" role="status">
      {{ tr(loading ? 'loading' : 'noQuotes') }}
      <button v-if="!loading" type="button" @click="refresh()">{{ tr('refresh') }}</button>
    </div>
  </section>
</template>

<script>
import { getMarketOverview } from '@/api/global-market'
import { marketQuotes, quoteDate } from './marketQuotes.mjs'

export default {
  name: 'MarketOverview',
  props: {
    locale: { type: String, required: true },
    tr: { type: Function, required: true }
  },
  data () {
    return { groups: { indices: 'indexDay', forex: 'fxDay', commodities: 'commoditiesDay', crypto: 'cryptoDay' }, group: 'indices', feed: {}, loading: false, failed: false, timer: null, lastFetch: 0 }
  },
  computed: {
    quotes () { return marketQuotes(this.feed[this.group], this.group, this.locale) },
    updated () { return quoteDate(this.feed.timestamp) }
  },
  mounted () { return this.start() },
  activated () { return this.start() },
  deactivated () { this.stop() },
  beforeDestroy () { this.stop() },
  methods: {
    start () {
      if (this.timer != null) return
      this.timer = setInterval(this.check, 60000)
      document.addEventListener('visibilitychange', this.check)
      return this.check()
    },
    stop () {
      clearInterval(this.timer)
      clearTimeout(this._retry)
      this.timer = null
      document.removeEventListener('visibilitychange', this.check)
    },
    check () {
      if (!document.hidden && Date.now() - this.lastFetch >= 60000) return this.refresh()
    },
    selectGroup (kind) {
      this.group = kind
      clearTimeout(this._retry)
      if (!this.quotes.length && !this.loading) {
        const delay = Math.max(0, 1500 - (Date.now() - this.lastFetch))
        this._retry = setTimeout(() => this.refresh(), delay)
      }
    },
    async refresh (attempt = 0) {
      if (this.loading) return
      clearTimeout(this._retry)
      this.loading = true
      this.lastFetch = Date.now()
      try {
        const { data } = await getMarketOverview()
        if (!data || !Object.keys(this.groups).some(k => marketQuotes(data[k], k, this.locale).length)) {
          throw new Error('No quotes available')
        }
        this.feed = data
        this.failed = false
      } catch {
        this.failed = true
      } finally {
        this.loading = false
        if (this.timer != null && !document.hidden && !this.quotes.length && attempt < 2) {
          this._retry = setTimeout(() => this.refresh(attempt + 1), 1800 * (attempt + 1))
        }
      }
    }
  }
}
</script>

<style scoped>
.markets {container-type:inline-size;margin-bottom:14px;border:1px solid var(--hairline);border-radius:var(--panel-radius);background:var(--sheet);box-shadow:var(--panel-shadow);padding:14px 18px 16px}
.market-head,.market-meta,.market-switch {display:flex;align-items:center;gap:9px;flex-wrap:wrap}
.market-head {justify-content:space-between;gap:8px;margin-bottom:14px}
.market-meta {font-size:12px;color:var(--sub)}
.market-meta .anticon {color:var(--brand);font-size:17px}
h2 {font-size:15px;font-weight:600;margin:0;color:var(--ink)}
.delayed {color:var(--red)}
.market-switch {background:var(--ground);border-radius:10px;border:1px solid var(--hairline);padding:3px;gap:2px}
button {font:inherit;font-size:12px;font-weight:500;color:var(--sub);background:none;border:0;border-radius:7px;cursor:pointer;padding:4px 12px;min-height:27px}
button:focus-visible {outline:2px solid var(--brand);outline-offset:1px}
button:hover,.market-empty button {color:var(--action)}
button[aria-pressed=true] {color:var(--action);background:var(--sheet);box-shadow:0 1px 4px #0001;font-weight:600}
ul {padding:0;margin:0;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));row-gap:14px;list-style:none}
li {display:grid;grid-template-columns:1fr auto;align-items:center;gap:5px 6px;padding-inline:clamp(10px,1.25cqw,24px);border-inline-start:1px solid var(--hairline);line-height:1.3}
li:first-child {border:0;padding-inline-start:0}
li:last-child {padding-inline-end:0}
.quote-name {font-size:13px;color:var(--sub);overflow-wrap:anywhere}
strong {grid-column:1/-1;font-size:clamp(17px,1.55cqw,22px);font-weight:600;letter-spacing:-.02em;overflow-wrap:anywhere}
strong small {font-size:11px;font-weight:400;color:var(--sub);letter-spacing:normal;white-space:nowrap}
.move {grid-column:2;grid-row:1;font-size:12px;font-weight:600;padding:2px 6px;border-radius:7px}
.up {color:var(--green)}
.down {color:var(--red)}
.move.up,.move.down {background:color-mix(in srgb,currentColor 9%,transparent)}
.market-empty {display:flex;align-items:center;gap:6px;min-height:52px;color:var(--sub)}
@container (max-width: 980px) {
  ul {grid-template-columns:repeat(3,minmax(0,1fr))}
  li:nth-child(3n+1) {border:0;padding-inline-start:0}
}
@container (max-width: 520px) {
  ul {grid-template-columns:repeat(2,minmax(0,1fr))}
  li:nth-child(n) {border-inline-start:1px solid var(--edge);padding-inline:8px}
  li:nth-child(odd) {border:0;padding-inline-start:0}
  .quote-name,.move {font-size:11px}
}
</style>
