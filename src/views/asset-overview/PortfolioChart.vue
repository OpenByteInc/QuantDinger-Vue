<template>
  <div ref="plot" class="asset-plot" role="img" :aria-label="label"></div>
</template>
<script>
import { init, use } from 'echarts/core'
import { LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

use([LineChart, GridComponent, TooltipComponent, CanvasRenderer])
export default {
  name: 'PortfolioChart',
  props: {
    series: { type: Array, required: true },
    mode: { type: String, required: true },
    benchmark: { type: String, default: '' },
    locale: { type: String, required: true },
    label: { type: String, required: true }
  },
  watch: {
    locale: 'draw',
    label: 'draw',
    series: 'draw',
    mode: 'draw',
    benchmark: 'draw'
  },
  mounted () {
    this.plot = init(this.$refs.plot)
    this.observer = new ResizeObserver(() => this.plot && this.plot.resize())
    this.observer.observe(this.$refs.plot)
    this.draw()
  },
  beforeDestroy () { this.release() },
  beforeUnmount () { this.release() },
  methods: {
    release () {
      if (this.observer) this.observer.disconnect()
      if (this.plot) this.plot.dispose()
      this.plot = null
    },
    draw () {
      if (!this.plot || !this.series.length) return
      const metric = this.mode
      const data = this.series.map(p => {
        const v = metric === 'return' ? p.twr : p.drawdown
        return v == null ? null : v * 100
      })
      const theme = getComputedStyle(this.$refs.plot)
      const color = theme.getPropertyValue(metric === 'drawdown' ? '--red' : '--brand').trim()
      const lines = [{ name: this.label, type: 'line', showSymbol: false, data, color, lineStyle: { width: 2.5 }, areaStyle: { opacity: 0.24, color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color }, { offset: 1, color: 'transparent' }] } } }]
      if (metric === 'return' && this.benchmark) {
        const k = this.benchmark
        const base = this.series[0][k]
        lines.push({
          type: 'line',
          name: k,
          showSymbol: false,
          color: '#9ba7bc',
          lineStyle: { type: 'dashed' },
          data: this.series.map(p => base && p[k] ? (p[k] / base - 1) * 100 : null)
        })
      }
      let low = Infinity
      let high = -Infinity
      for (const line of lines) {
        for (const value of line.data) {
          if (!Number.isFinite(value)) continue
          low = Math.min(low, value)
          high = Math.max(high, value)
        }
      }
      const range = high - low
      const precision = range > 0 ? Math.min(8, Math.max(2, 1 - Math.floor(Math.log10(range)))) : 2
      const percent = new Intl.NumberFormat(this.locale, { style: 'percent', minimumFractionDigits: precision, maximumFractionDigits: precision })
      const stamp = new Intl.DateTimeFormat(this.locale, { timeZone: 'UTC', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      const format = v => v == null ? '—' : percent.format(v / 100)
      this.plot.setOption({
        animation: false,
        grid: { left: 0, right: 36, top: 15, bottom: 3, containLabel: true },
        tooltip: { trigger: 'axis', renderMode: 'richText', confine: true, valueFormatter: format },
        xAxis: {
          type: 'category',
          boundaryGap: false,
          axisTick: { show: false },
          axisLine: { show: false },
          axisLabel: { color: '#8693a8', hideOverlap: true, fontSize: 10 },
          data: this.series.map(p => stamp.format(p.at * 1000))
        },
        yAxis: {
          type: 'value',
          scale: true,
          ...(high === 0 && low === 0 ? { min: -0.02, max: 0.02 } : {}),
          splitNumber: 4,
          minInterval: 10 ** -precision,
          axisLabel: { color: '#8693a8', fontSize: 10, formatter: format },
          splitLine: { lineStyle: { color: 'rgba(135,150,170,.18)', type: 'dashed' } }
        },
        series: lines
      }, true)
    }
  }
}
</script>
