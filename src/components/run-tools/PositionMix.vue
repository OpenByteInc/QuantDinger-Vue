<template>
  <section class="mix">
    <div class="mix-heading">
      <h2>{{ $t('runTools.positionMix') }}</h2>
      <small>{{ $t('runTools.positions') }} · {{ rows.length }}</small>
    </div>
    <template v-if="breakdown.length">
      <div class="mix-body">
        <div class="mix-ring" aria-hidden="true">
          <div ref="ring" class="mix-plot"></div>
          <div class="mix-total">
            <strong>{{ symbolCount }}</strong>
            <small>{{ $t('runTools.instrumentsHeld') }}</small>
          </div>
        </div>
        <ul class="mix-legend" :aria-label="$t('runTools.positionMixBasis')">
          <li
            v-for="(part, i) in breakdown"
            :key="i"
            @mouseenter="highlight(i)"
            @mouseleave="highlight(null)">
            <i :style="{ backgroundColor: colors[i] }" aria-hidden="true"></i>
            <bdi :title="part.name">{{ part.name }}</bdi>
            <strong dir="ltr">{{ share(part.value) }}</strong>
          </li>
        </ul>
      </div>
      <small class="mix-note">{{ $t('runTools.positionMixBasis') }}</small>
    </template>
    <div v-if="sides.long + sides.short === rows.length" class="mix-sides">
      <div class="mix-heading">
        <b class="mix-long">{{ $t('runTools.long') }} {{ sides.long }}</b>
        <small>{{ $t('runTools.sideCounts') }}</small>
        <b class="mix-short">{{ $t('runTools.short') }} {{ sides.short }}</b>
      </div>
      <div class="mix-bar" aria-hidden="true">
        <span v-if="sides.long" class="mix-buy" :style="{ flex: sides.long }"></span>
        <span v-if="sides.short" :style="{ flex: sides.short }"></span>
      </div>
    </div>
  </section>
</template>

<script>
import { init, use } from 'echarts/core'
import { PieChart } from 'echarts/charts'
import { SVGRenderer } from 'echarts/renderers'

export default {
  name: 'PositionMix',
  props: {
    rows: { type: Array, required: true },
    locale: { type: String, required: true }
  },
  data () {
    return { colors: ['#13b69c', '#568cff', '#f4b35a', '#9f86ed', '#e17da6', '#8999ac'] }
  },
  computed: {
    sides () {
      return {
        long: this.rows.filter(row => row.side === 'long').length,
        short: this.rows.filter(row => row.side === 'short').length
      }
    },
    symbolCount () { return new Set(this.rows.map(row => row.symbol)).size },
    breakdown () {
      // Use one complete basis. A missing quote must not inflate other holdings.
      const basis = ['marketValue', 'weight'].find(key =>
        this.rows.every(row => Number.isFinite(row[key]) && row[key] > 0))
      if (!basis) return []
      const values = new Map()
      for (const row of this.rows) values.set(row.symbol, (values.get(row.symbol) || 0) + row[basis])
      const parts = Array.from(values, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
      if (parts.length > this.colors.length) {
        const tail = parts.splice(this.colors.length - 1)
        parts.push({ name: this.$t('runTools.otherHoldings'), value: tail.reduce((sum, part) => sum + part.value, 0) })
      }
      return parts
    },
    total () { return this.breakdown.reduce((sum, part) => sum + part.value, 0) }
  },
  watch: {
    breakdown () { this.$nextTick(this.renderRing) }
  },
  mounted () {
    use([PieChart, SVGRenderer])
    this.renderRing()
  },
  beforeDestroy () { this._ring?.dispose() },
  methods: {
    share (value) {
      return (value / this.total).toLocaleString(this.locale, { style: 'percent', maximumFractionDigits: 2 })
    },
    renderRing () {
      if (!this.$refs.ring) {
        this._ring?.dispose()
        this._ring = null
        return
      }
      if (!this._ring) this._ring = init(this.$refs.ring, null, { renderer: 'svg', width: 144, height: 144 })
      this._ring.setOption({
        animation: false,
        color: this.colors,
        series: [{
          type: 'pie',
          radius: ['72%', '94%'],
          label: { show: false },
          emphasis: { scaleSize: 3 },
          padAngle: this.breakdown.length > 1 ? 1 : 0,
          data: this.breakdown
        }]
      })
    },
    highlight (index) {
      this._ring?.dispatchAction({ type: index == null ? 'downplay' : 'highlight', seriesIndex: 0, dataIndex: index })
    }
  }
}
</script>

<style scoped>
.mix { min-width: 0; }
.mix-heading, .mix-body { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.mix-heading { flex-wrap: wrap; }
.mix h2 { font-size: 16px; color: var(--text); font-weight: 650; margin: 0; }
.mix small { font-size: 12px; color: var(--muted); line-height: 1.4; }
.mix-body { margin-top: 16px; gap: 18px; }
.mix-ring { position: relative; flex: none; height: 144px; width: 144px; }
.mix-total { position: absolute; inset: 0 24px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; pointer-events: none; }
.mix-total strong { font-size: 25px; line-height: 1.2; letter-spacing: -.03em; }
.mix-total small { max-width: 92px; margin-top: 3px; }
.mix-legend { flex: 1; min-width: 0; list-style: none; padding: 0; margin: 0; }
.mix-legend li { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 7px; align-items: center; padding-block: 4px; font-size: 13px; }
.mix-legend bdi { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mix-legend i { width: 8px; height: 8px; border-radius: 50%; }
.mix-legend strong { font-weight: 600; }
.mix-note { display: block; margin-top: 8px; }
@media (min-width: 1101px) {
  .mix { display: flex; flex-direction: column; justify-content: center; }
  .mix-body { flex: 1; margin-top: 18px; }
  .mix-legend li { padding-block: 5px; font-size: 14px; }
}
.mix-sides { margin-top: 20px; font-size: 13px; }
.mix-long { color: var(--up); }
.mix-short { color: var(--down); }
.mix-bar { display: flex; gap: 3px; overflow: hidden; height: 6px; margin-top: 10px; border-radius: 6px; }
.mix-bar span { background: var(--down); }
.mix-bar .mix-buy { background: var(--up); }
@media (max-width: 440px) {
  .mix-body { gap: 10px; }
  .mix-legend li { font-size: 12px; gap: 5px; }
}
@media (max-width: 359px) {
  .mix-body { flex-direction: column; }
  .mix-legend { width: 100%; }
}
</style>
