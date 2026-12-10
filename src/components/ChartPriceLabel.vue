<template>
  <div class="chart-price-layer" aria-hidden="true">
    <div v-if="label && active" class="chart-price-label" :style="label.style">
      <rolling-number :text="label.text" :value="label.value" :context-key="contextKey" />
    </div>
  </div>
</template>

<script>
import { utils } from 'klinecharts'
import RollingNumber from './RollingNumber.vue'

const actions = ['onDataReady', 'onVisibleRangeChange', 'onZoom', 'onScroll', 'onPaneDrag', 'onCrosshairChange']

export default {
  name: 'ChartPriceLabel',
  components: { RollingNumber },
  props: {
    chart: { type: Object, default: null },
    contextKey: { type: String, default: '' },
    theme: { type: String, default: '' },
    active: { type: Boolean, default: true }
  },
  data: () => ({ label: null }),
  watch: {
    chart () { this.bindChart() },
    contextKey () { this.label = null; this.schedule() },
    theme () { this.schedule() },
    active () { this.schedule() }
  },
  mounted () { this.bindChart() },
  activated () { this.schedule() },
  beforeDestroy () { this.unbindChart() },
  beforeUnmount () { this.unbindChart() },
  methods: {
    bindChart () {
      this.unbindChart()
      const chart = this.chart
      if (!chart || !this.$el) return
      const host = chart.getDom()
      actions.forEach(action => chart.subscribeAction(action, this.schedule))
      host?.addEventListener('pointermove', this.schedule, { passive: true })
      host?.addEventListener('pointerup', this.schedule, { passive: true })
      this._observer = new ResizeObserver(this.schedule)
      if (host) this._observer.observe(host)
      const axis = chart.getDom('candle_pane', 'yAxis')
      if (axis) this._observer.observe(axis)
      this._release = () => {
        actions.forEach(action => chart.unsubscribeAction(action, this.schedule))
        host?.removeEventListener('pointermove', this.schedule)
        host?.removeEventListener('pointerup', this.schedule)
      }
      this.schedule()
    },
    unbindChart () {
      this._release?.()
      this._release = null
      this._observer?.disconnect()
      if (this._frame) cancelAnimationFrame(this._frame)
      this._frame = 0
      this.label = null
    },
    schedule () {
      if (this._frame) return
      this._frame = requestAnimationFrame(() => { this._frame = 0; this.updateLabel() })
    },
    updateLabel () {
      const chart = this.chart
      if (!chart || !this.active || !this.$el?.isConnected) { this.label = null; return }
      const data = chart.getDataList()
      const last = data[data.length - 1]
      const styles = chart.getStyles()
      const mark = styles.candle.priceMark
      const axis = chart.getDom('candle_pane', 'yAxis')
      if (!last || !axis || !mark.show || !mark.last.show || !mark.last.text.show || styles.yAxis.type === 'percentage') { this.label = null; return }
      const bounds = axis.getBoundingClientRect()
      const root = this.$el.getBoundingClientRect()
      const pixel = chart.convertToPixel({ value: last.close }, { paneId: 'candle_pane' })
      if (!bounds.width || !bounds.height || !Number.isFinite(pixel?.y)) { this.label = null; return }
      const font = mark.last.text
      const size = font.size
      const text = utils.formatFoldDecimal(utils.formatThousands(utils.formatPrecision(last.close, chart.getPriceVolumePrecision().price), ','), 3)
      const fromLeft = (styles.yAxis.position === 'left') === !!styles.yAxis.inside
      const width = utils.calcTextWidth(text, size, font.weight, font.family) + font.paddingLeft + font.paddingRight
      // Keep the native canvas label beneath this layer for image exports and fallback.
      this.label = {
        value: last.close,
        text,
        style: {
          left: `${bounds.left - root.left + (fromLeft ? 0 : bounds.width)}px`,
          top: `${bounds.top - root.top + Math.round(Math.max(bounds.height * 0.05, Math.min(pixel.y, bounds.height * 0.98)))}px`,
          transform: `translate(${fromLeft ? '0' : '-100%'}, -50%)`,
          minWidth: `${Math.ceil(width)}px`,
          padding: `${font.paddingTop}px ${font.paddingRight}px ${font.paddingBottom}px ${font.paddingLeft}px`,
          borderRadius: `${font.borderRadius}px`,
          fontSize: `${size}px`,
          fontFamily: font.family,
          fontWeight: font.weight,
          color: font.color,
          backgroundColor: last.close > last.open ? mark.last.upColor : last.close < last.open ? mark.last.downColor : mark.last.noChangeColor
        }
      }
    }
  }
}
</script>

<style scoped>
.chart-price-layer { position: absolute; inset: 0; pointer-events: none; overflow: hidden; z-index: 2; }
.chart-price-label { position: absolute; display: flex; align-items: center; box-sizing: border-box; white-space: nowrap; pointer-events: none; }
</style>
