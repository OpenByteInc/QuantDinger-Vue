<template>
  <details class="fd-depth" open @toggle="toggle">
    <summary>
      <span>{{ label('title') }}</span>
      <small v-if="book" :class="{ 'fd-late': delayed }">
        <i v-if="book.streaming && !delayed" class="fd-pulse"></i>
        {{ label(delayed ? 'old' : book.streaming ? 'stream' : 'snapshot') }}<span v-if="stamp"> · {{ stamp }}</span>
      </small>
    </summary>
    <div v-if="book" class="fd-book" dir="ltr">
      <div v-for="side in sides" :key="side" :class="'fd-' + side">
        <div class="fd-level fd-head"><span>{{ label(side) }}</span><span>{{ label('size') }}</span></div>
        <div v-for="row in book[side]" :key="row[0]" class="fd-level">
          <i :style="{ width: row[1] / maximum * 100 + '%' }"></i>
          <b>{{ format(row[0], book.precision) }}</b><span>{{ format(row[1], 0) }}</span>
        </div>
        <div v-if="!book[side].length" class="fd-level">—</div>
      </div>
    </div>
    <div v-else class="fd-empty">{{ pending ? '…' : $t('brokerAccounts.forthright.unavailable') }}</div>
  </details>
</template>

<script>
import { fdCall } from '@/utils/forthrightDesk'
import { startVisiblePolling } from '@/utils/visiblePolling'

export default {
  name: 'ForthrightDepth',
  props: {
    credentialId: { type: [Number, String], required: true },
    market: { type: String, required: true },
    symbol: { type: String, required: true }
  },
  data () {
    return {
      sides: ['bids', 'asks'],
      book: null,
      pending: true,
      generation: 0,
      nextRead: 0,
      delayed: false
    }
  },
  computed: {
    context () { return [this.credentialId, this.market, this.symbol].join('|') },
    bestPrices () {
      if (!this.book || this.delayed) return null
      const price = rows => rows.length ? this.format(rows[0][0], this.book.precision) : '—'
      return { context: this.context, ask: price(this.book.asks), bid: price(this.book.bids) }
    },
    maximum () { return Math.max(1, ...this.sides.flatMap(side => this.book[side].map(row => row[1]))) },
    stamp () {
      if (!this.book?.timestamp) return ''
      const time = new Date(this.book.timestamp * 1000)
      const clock = time.toLocaleTimeString([], { hour12: false })
      return this.delayed ? time.toLocaleDateString() + ' ' + clock : clock
    }
  },
  watch: {
    context () { return this.restart() },
    bestPrices (value) { this.$emit('best-prices', value) }
  },
  mounted () {
    this.stopPolling = startVisiblePolling(() => this.refresh(), { interval: 1000 })
    return this.restart()
  },
  beforeDestroy () {
    this.generation++
    this.stopPolling?.()
    this.$emit('best-prices', null)
  },
  methods: {
    label (key) { return this.$t('brokerAccounts.forthright.depth.' + key) },
    format (value, digits) {
      return value.toLocaleString(undefined, { minimumFractionDigits: Math.min(2, digits), maximumFractionDigits: digits })
    },
    toggle () {
      if (!this.$el.open || !this.pending) return this.restart()
    },
    restart () {
      this.generation++
      this.book = null
      this.nextRead = 0
      this.pending = false
      return this.refresh()
    },
    async refresh () {
      if (this.pending || document.hidden || !this.$el?.open || !this.$el.getClientRects().length ||
          !this.credentialId || !this.symbol || Date.now() < this.nextRead) return
      const generation = this.generation
      this.pending = true
      try {
        const data = await fdCall('order-book', this.credentialId, { market: this.market, symbol: this.symbol })
        if (generation !== this.generation) return
        this.book = data?.source === 'forthright' && (data.bids.length || data.asks.length) ? data : null
        this.delayed = Boolean(data?.stale)
        if (this.delayed || !this.book) this.nextRead = Date.now() + 15000
        else if (!data.streaming) this.nextRead = Date.now() + 3000
      } catch {
        if (generation !== this.generation) return
        this.book = null
        this.nextRead = Date.now() + 15000
      } finally {
        if (generation === this.generation) this.pending = false
      }
    }
  }
}
</script>

<style scoped>
.fd-depth { min-width: 0; grid-column: 1 / -1; margin: 6px 0 10px; color: var(--ft-text, var(--qtc-text, inherit)); font-size: 12px; font-variant-numeric: tabular-nums; }
.fd-depth summary { font-weight: 600; cursor: pointer; line-height: 32px; }
.fd-pulse { display: inline-block; vertical-align: 1px; width: 6px; height: 6px; border-radius: 50%; background: var(--qtc-green, var(--up, #079b73)); }
.fd-depth summary small { float: right; font-size: 11px; font-weight: 400; opacity: .85; }
.fd-depth summary::after { display: block; content: ''; clear: both; }
.fd-depth .fd-late { color: var(--warning, #d18a25); opacity: 1; }
.fd-book { clear: both; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.fd-level b, .fd-level span { position: relative; }
.fd-level b { font-weight: 600; }
.fd-level i { pointer-events: none; }
.fd-level { display: flex; justify-content: space-between; flex-wrap: wrap; padding: 2px 4px; gap: 0 4px; position: relative; line-height: 18px; overflow-wrap: anywhere; }
.fd-head, .fd-empty { font-size: 11px; opacity: .7; }
.fd-level i { position: absolute; top: 1px; bottom: 1px; right: 0; opacity: .11; border-radius: 2px; background: currentColor; }
.fd-asks i { left: 0; right: auto; }
.fd-bids b, .fd-bids i { color: var(--qtc-green, var(--up, #079b73)); }
.fd-asks b, .fd-asks i { color: var(--qtc-red, var(--down, #ed5365)); }
</style>
