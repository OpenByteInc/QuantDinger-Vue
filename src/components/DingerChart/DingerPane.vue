<template>
  <section class="qd-dinger-pane" :class="{ 'qd-dinger-pane--light': theme === 'light' }" :style="chartPalette.css" :aria-label="$t('indicatorIde.chartType.dinger')">
    <div class="qd-dinger-toolbar">
      <span class="qd-dinger-brand">{{ $t('dinger.brand') }}</span>
      <div class="qd-dinger-modes" role="group" :aria-label="$t('dinger.view')">
        <button
          v-for="view in views"
          :key="view"
          type="button"
          :class="{ active: mode === view }"
          :aria-pressed="mode === view ? 'true' : 'false'"
          @click="mode = view">
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path v-if="view === 'terrain'" d="M1 17 7 6 11 12 14 8 19 17ZM12 4h.01" />
            <path v-else-if="view === 'touch'" d="m3 6 7-4 7 4v8l-7 4-7-4ZM3 6l7 4 7-4M10 10v8" />
            <path v-else d="M2 2h16v16H2ZM2 8h16M2 13h16M8 2v16M13 2v16" />
          </svg>
          {{ $t('dinger.' + view) }}
        </button>
      </div>
      <div class="qd-dinger-tools">
        <button
          type="button"
          class="qd-dinger-judgement-toggle"
          role="switch"
          :aria-checked="judgementEnabled ? 'true' : 'false'"
          :aria-label="$t('dinger.judgement')"
          @click="judgementEnabled = !judgementEnabled">
          <a-icon type="bulb" /> {{ $t('dinger.judgement') }} <span class="qd-dinger-switch-track" aria-hidden="true"><i /></span>
        </button>
        <button
          type="button"
          class="qd-dinger-navigation"
          :class="{ active: navigation === 'rotate' }"
          :title="navigationHint"
          :aria-label="navigationHint"
          :aria-pressed="navigation === 'rotate' ? 'true' : 'false'"
          :disabled="mode === 'heatmap'"
          @click="navigation = navigation === 'pan' ? 'rotate' : 'pan'">
          <a-icon :type="navigation === 'pan' ? 'drag' : 'retweet'" />
        </button>
        <button type="button" :title="$t('dinger.latest')" :aria-label="$t('dinger.latest')" @click="goLatest"><a-icon type="double-right" /></button>
        <button type="button" :title="$t('dinger.reset')" :aria-label="$t('dinger.reset')" @click="resetView"><a-icon type="reload" /></button>
      </div>
    </div>
    <div class="qd-dinger-meta">
      <a-tooltip :title="$t('dinger.estimateHelp')"><span class="qd-dinger-source" tabindex="0">{{ $t('dinger.estimate') }} <a-icon type="info-circle" /></span></a-tooltip>
      <span class="qd-dinger-context">{{ context.symbol }} · {{ context.timeframe }}</span>
      <span v-if="mode === 'heatmap'" class="qd-dinger-legend"><i />{{ $t('dinger.contours') }} · {{ $t('dinger.intensity') }}</span>
      <a-tooltip v-else :title="$t('dinger.directionHelp')">
        <span class="qd-dinger-direction-legend" tabindex="0"><span class="down">↓ {{ $t('dinger.direction.down') }}</span><span class="neutral">— {{ $t('dinger.direction.neutral') }}</span><span class="up">↑ {{ $t('dinger.direction.up') }}</span></span>
      </a-tooltip>
    </div>
    <div class="qd-dinger-viewport">
      <div ref="scene" class="qd-dinger-scene" :class="{ 'qd-dinger-scene--empty': !hasData || loading || failed }" :aria-hidden="!hasData || loading || failed" />
      <dinger-judgement
        ref="observation"
        v-if="judgementEnabled && !loading && observation && !failed"
        :observation="selectedObservation || observation"
        :focused="Boolean(selectedObservation)"
        :historical="historical"
        :format-price="formatPrice"
        :format-quantity="formatQuantity"
        :format-time="formatObservationTime"
        @clear="clearObservation" />
      <div v-if="failed" class="qd-dinger-empty" role="status">
        <a-icon type="warning" />
        <span>{{ $t('dinger.unavailable') }}</span>
        <button type="button" @click="createRenderer">{{ $t('dinger.retry') }}</button>
      </div>
      <div v-else-if="loading || !ready || !hasData" class="qd-dinger-empty" role="status">
        <a-icon v-if="loading || !ready" type="loading" spin />
        <span>{{ $t(loading || !ready ? 'dinger.loading' : 'dinger.empty') }}</span>
      </div>
    </div>
    <div class="qd-dinger-footer">
      <span v-if="sample" class="qd-dinger-readout">{{ sample.time }} <b>{{ sample.price }}</b> {{ $t('dinger.sample', { value: sample.volume }) }}</span>
      <span v-else>{{ $t('dinger.linked') }}</span>
      <span class="qd-dinger-hint">{{ $t(navigation === 'pan' ? 'dinger.panHint' : 'dinger.rotateHint') }}</span>
    </div>
  </section>
</template>

<script>
import { buildCandleField, nativeWindow } from './field.mjs'
import { observeChart, dataSignature } from './chartBridge.mjs'
import { analyseCandles, observationAt, judgementSignature, buildJudgementEvents, eventSignature } from './judgement.mjs'
import DingerJudgement from './DingerJudgement.vue'
import { dingerPalette } from './palette.mjs'

export default {
  name: 'DingerPane',
  components: { DingerJudgement },
  props: {
    chart: { type: Object, default: null },
    theme: { type: String, default: 'light' },
    context: { type: Object, required: true },
    loading: Boolean
  },
  data: () => ({ mode: 'terrain', navigation: 'rotate', ready: false, hasData: false, failed: false, sample: null, judgementEnabled: true, observation: null, selectedObservation: null, historical: false, views: ['terrain', 'touch', 'heatmap'] }),
  computed: {
    primaryColor () { return this.$store?.state?.app?.color || '#13c2c2' },
    chartPalette () { return dingerPalette(this.primaryColor, this.theme === 'light') },
    navigationHint () {
      return this.mode === 'heatmap' ? this.$t('dinger.panHint') : this.$t('dinger.navigationToggle', { current: this.$t('dinger.' + (this.navigation === 'pan' ? 'pan' : 'rotate')), next: this.$t('dinger.' + (this.navigation === 'pan' ? 'rotate' : 'pan')) })
    },
    contextKey () {
      return [this.context.symbol, this.context.market, this.context.exchangeId, this.context.marketType, this.context.instrumentId, this.context.timeframe].join('|')
    }
  },
  watch: {
    chart () { this._waitingForData = false; this.bindChart() },
    contextKey () {
      this._waitingForData = true
      this._selectionTime = null
      this.hasData = false
      this.sample = null
      this.observation = null
      this.selectedObservation = null
      this._observationSignature = null
      this._eventSignature = null
      this._events = []
      this.invalidate()
    },
    loading () { this.invalidate() },
    failed () { this.updateActivity() },
    mode (value, previous) {
      if (value === 'heatmap') {
        this._navigationBeforeHeatmap = this.navigation
        this.navigation = 'pan'
      } else if (previous === 'heatmap') {
        this.navigation = this._navigationBeforeHeatmap || 'rotate'
      }
      this.invalidate()
    },
    theme () { this.invalidate() },
    primaryColor () { this.invalidate() },
    '$i18n.locale' () { this.invalidate() },
    navigation (value) { this._engine?.setNavigation(value) },
    judgementEnabled () {
      this._observationSignature = null
      this._eventSignature = null
      this._events = []
      this.observation = null
      this.selectedObservation = null
      this.invalidate()
    }
  },
  mounted () {
    this._alive = true
    this._enabled = true
    this._visibility = () => this.updateActivity()
    document.addEventListener('visibilitychange', this._visibility)
    this.bindChart()
    this.createRenderer()
    this.updateActivity()
  },
  activated () {
    this._enabled = true
    if (this._alive) { this.bindChart(); this.updateActivity(); this.invalidate() }
  },
  deactivated () {
    this._enabled = false
    this._unsubscribe?.()
    this._unsubscribe = null
    this.updateActivity()
  },
  beforeDestroy () {
    this._alive = false
    clearInterval(this._timer)
    this._unsubscribe?.()
    document.removeEventListener('visibilitychange', this._visibility)
    this._engine?.destroy()
    this._engine = null
  },
  methods: {
    async createRenderer () {
      this.failed = false
      this.ready = false
      this._engine?.destroy()
      this._engine = null
      try {
        const { DingerRenderer } = await import('./DingerRenderer')
        if (!this._alive) return
        this._engine = new DingerRenderer(this.$refs.scene, {
          compact: true,
          label: this.labels(),
          sceneLabel: this.$t('dinger.scene'),
          onError: () => { this.failed = true },
          onSelect: point => this.select(point, true),
          onHover: point => { if (point) this.select(point) },
          onEvent: event => this.inspectObservation(event),
          onTimePan: fraction => {
            if (!this.loading) this.chart?.scrollByDistance(fraction * (this.chart.getSize('candle_pane', 'main')?.width || 0))
          },
          onTimeZoom: direction => { if (!this.loading) this.chart?.zoomAtCoordinate(direction > 0 ? 1.15 : 1 / 1.15) }
        })
        this._engine.setNavigation(this.navigation)
        this.ready = true
        this.updateActivity()
        this.invalidate()
        this.refresh()
      } catch (error) {
        this.failed = true
      }
    },
    updateActivity () {
      const active = this._alive && this._enabled && !document.hidden && !this.failed
      this._engine?.setActive(Boolean(active))
      clearInterval(this._timer)
      if (active) this._timer = setInterval(() => this.refresh(), 200)
    },
    bindChart () {
      this._unsubscribe?.()
      this._unsubscribe = null
      this.invalidate()
      if (!this.chart || !this._alive || !this._enabled) return
      this._unsubscribe = observeChart(this.chart, {
        onChange: () => this.invalidate(),
        onData: () => { this._waitingForData = false; this.invalidate() },
        onCrosshair: event => {
          if (this._sendingCrosshair || !this._field || !this.hasData) return
          const time = event?.kLineData?.timestamp
          if (!Number.isFinite(time)) return
          const t = this._field.frames.findIndex(f => time >= f.timestamp && time <= f.endTimestamp)
          if (t >= 0) this.select({ t, p: this.priceIndex(this._field.frames[t].close) })
        }
      })
    },
    invalidate () { this._signature = '' },
    refresh () {
      if (!this._engine || !this.chart || this.loading || this._waitingForData || !this._enabled || document.hidden) return
      const rows = this.chart.getDataList()
      const window = nativeWindow(this.chart)
      const observationKey = this.judgementEnabled ? judgementSignature(rows) : ''
      const eventsKey = this.judgementEnabled ? eventSignature(rows) : ''
      if (this.judgementEnabled && eventsKey !== this._eventSignature) {
        this._eventSignature = eventsKey
        this._events = buildJudgementEvents(rows)
        if (this.selectedObservation) this.selectedObservation = observationAt(rows, this.selectedObservation.timestamp)
      }
      if (this.judgementEnabled && observationKey !== this._observationSignature) {
        this._observationSignature = observationKey
        this.observation = analyseCandles(rows)
      }
      this.historical = Boolean(window && window.right < rows.length - 1)
      if (this.selectedObservation && window) {
        const index = rows.findIndex(row => row.timestamp === this.selectedObservation.timestamp)
        if (index < window.left || index > window.right) this.selectedObservation = null
      }
      const signature = `${dataSignature(rows)}|${window?.left.toFixed(3)}|${window?.right.toFixed(3)}|${this.mode}|${this.theme}|${this.primaryColor}|${this.contextKey}|${this.$i18n.locale}|${this.judgementEnabled}|${observationKey}|${eventsKey}|${this.selectedObservation?.timestamp}`
      if (signature === this._signature) return
      this._signature = signature
      this._field = buildCandleField(rows, window)
      this.hasData = Boolean(this._field)
      if (!this._field) { this.sample = null; return }
      this._engine.labelCopy = this.labels()
      this._engine.setData(this._field, {
        layer: 'volume',
        mode: this.mode,
        through: this._field.frames.length,
        exaggeration: 60,
        threshold: 0,
        showPath: true,
        theme: this.theme,
        palette: this.chartPalette,
        levels: this.judgementEnabled ? (this.selectedObservation?.levels || (!this.historical ? this.observation?.levels : []) || []) : [],
        events: this.judgementEnabled ? this._events : [],
        selectedEvent: this.selectedObservation?.timestamp,
        lastPrice: rows.at(-1)?.close
      })
      let t = this._field.frames.findIndex(f => this._selectionTime >= f.timestamp && this._selectionTime <= f.endTimestamp)
      if (t < 0) t = this._field.frames.length - 1
      this.select({ t, p: this.priceIndex(this._field.frames[t].close) })
    },
    priceIndex (price) {
      return Math.max(0, Math.min(this._field.prices.length - 1, Math.floor((price - this._field.prices[0]) / this._field.priceStep)))
    },
    inspectObservation (event) {
      if (!event) { this.$refs.observation?.close(); return }
      this.selectedObservation = observationAt(this.chart.getDataList(), event.timestamp)
      if (!this.selectedObservation) return
      const t = this._field.frames.findIndex(frame => event.timestamp >= frame.timestamp && event.timestamp <= frame.endTimestamp)
      if (t >= 0) this.select({ t, p: this.priceIndex(event.price) }, true)
      this.$refs.observation?.open()
      this.invalidate()
    },
    clearObservation () { this.selectedObservation = null; this.invalidate() },
    select (point, sync = false) {
      if (!this._field || !this._engine) return
      const frame = this._field.frames[point.t]; const cell = frame?.cells[point.p]
      if (!cell) return
      this._selectionTime = frame.timestamp
      this._engine.setSelection(point)
      this.sample = { time: this.formatTime(frame.timestamp), price: this.formatPrice(cell.price), volume: this.formatQuantity(cell.volume) }
      if (sync && this.chart) {
        this._sendingCrosshair = true
        try {
          const pixel = this.chart.convertToPixel({ dataIndex: Math.round(frame.index), value: frame.close }, { paneId: 'candle_pane' })
          this.chart.executeAction('onCrosshairChange', { ...pixel, paneId: 'candle_pane' })
        } finally { this._sendingCrosshair = false }
      }
    },
    formatPrice (value) {
      const precision = Math.min(10, Math.max(0, this.chart?.getPriceVolumePrecision()?.price ?? 2))
      return Number(value).toLocaleString(this.$i18n.locale, { maximumFractionDigits: precision })
    },
    formatQuantity (value) {
      return Number(value).toLocaleString(this.$i18n.locale, { maximumFractionDigits: 4, notation: value >= 100000 ? 'compact' : 'standard' })
    },
    formatTime (timestamp) {
      const daily = /[DWM]$/.test(this.context.timeframe)
      const frames = this._field?.frames
      const multiDay = frames && new Date(frames[0].timestamp).toISOString().slice(0, 10) !== new Date(frames.at(-1).timestamp).toISOString().slice(0, 10)
      return new Intl.DateTimeFormat(this.$i18n.locale, daily
        ? { timeZone: 'UTC', month: 'short', day: 'numeric' }
        : { timeZone: 'UTC', ...(multiDay ? { month: 'numeric', day: 'numeric' } : {}), hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(timestamp)
    },
    formatObservationTime (timestamp) {
      return new Intl.DateTimeFormat(this.$i18n.locale, { timeZone: 'UTC', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(timestamp)
    },
    labels () {
      return {
        price: this.$t('dinger.priceAxis'),
        time: this.$t('dinger.timeAxis'),
        volume: this.$t('dinger.volumeAxis'),
        level: kind => this.$t('dinger.level.' + kind),
        event: state => this.$t('dinger.state.' + state),
        inspect: this.$t('dinger.inspect'),
        formatQuantity: value => this.formatQuantity(value),
        formatPrice: value => this.formatPrice(value),
        formatTime: value => this.formatTime(value),
        sample: (price, volume) => `${this.formatPrice(price)} · ${this.formatQuantity(volume)}`
      }
    },
    goLatest () { this.chart?.scrollToRealTime() },
    resetView () { this._engine?.setView(this.mode) }
  }
}
</script>

<style>
.qd-dinger-pane { --dg-bg: #141414; --dg-fg: #d6d9df; --dg-muted: #a0a8b5; --dg-border: #ffffff12; --dg-active: #00bec7; --dg-fill: #003a40; --dg-up: #45c5ac; --dg-down: #f48294; --dg-center: #e9bc66; display: flex; flex: 1; flex-direction: column; min-height: 0; min-width: 0; background: var(--dg-bg); color: var(--dg-fg); overflow: hidden; }
.qd-dinger-pane--light { --dg-bg: #fff; --dg-fg: #273142; --dg-muted: #606e80; --dg-border: #10203018; --dg-active: #007f88; --dg-fill: #e4f5f6; --dg-up: #087864; --dg-down: #bd344e; --dg-center: #916216; }
.qd-dinger-pane button, .qd-dinger-pane select { font: inherit; font-size: 12px; color: inherit; background: transparent; border: 1px solid transparent; border-radius: 4px; cursor: pointer; padding: 5px 8px; white-space: nowrap; }
.qd-dinger-pane button:hover, .qd-dinger-pane select:hover { background: var(--dg-fill); }
.qd-dinger-pane button:focus-visible, .qd-dinger-pane select:focus-visible { outline: 2px solid var(--dg-active); outline-offset: -2px; }
.qd-dinger-pane select { background: var(--dg-bg); border-color: var(--dg-border); max-width: 130px; }
.qd-dinger-toolbar { flex-shrink: 0; display: flex; align-items: center; flex-wrap: wrap; gap: 6px; padding: 6px 10px; border-bottom: 1px solid var(--dg-border); }
.qd-dinger-brand { font: 11px ui-monospace, SFMono-Regular, Consolas, monospace; letter-spacing: .06em; margin-right: 5px; }
.qd-dinger-modes, .qd-dinger-tools { display: flex; align-items: center; gap: 3px; }
.qd-dinger-modes button { display: flex; align-items: center; gap: 5px; }
.qd-dinger-modes svg { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 1.3; stroke-linejoin: round; }
.qd-dinger-modes .active { color: var(--dg-active); background: var(--dg-fill); }
.qd-dinger-tools { margin-left: auto; }
.qd-dinger-navigation { width: 32px; min-height: 30px; font-size: 16px !important; }
.qd-dinger-navigation.active { color: var(--dg-active); background: var(--dg-fill); }
.qd-dinger-navigation:disabled { opacity: .4; cursor: default; }
.qd-dinger-judgement-toggle { display: flex; align-items: center; gap: 5px; min-height: 30px; }
.qd-dinger-switch-track { width: 22px; height: 12px; border-radius: 8px; background: #7c8592; padding: 2px; display: inline-flex; }
.qd-dinger-switch-track i { width: 8px; height: 8px; background: #fff; border-radius: 50%; }
.qd-dinger-judgement-toggle[aria-checked="true"] .qd-dinger-switch-track { background: var(--dg-active); justify-content: flex-end; }
.qd-dinger-judgement-toggle[aria-checked="true"] { color: var(--dg-active); }
.qd-dinger-scene .judgement-label { background: var(--dg-bg); padding: 2px 5px; border-radius: 3px; font-family: inherit; }
.qd-dinger-scene .judgement-label--center { color: var(--dg-center); }
.qd-dinger-scene .judgement-label--upper { color: var(--dg-down); }
.qd-dinger-scene .judgement-label--lower { color: var(--dg-up); }
.qd-dinger-scene .event-label { background: var(--dg-bg); padding: 4px 7px; border: 1px solid var(--dg-border); border-left: 2px solid var(--dg-muted); border-radius: 4px; color: var(--dg-fg); font-family: inherit; font-size: 11px; line-height: 1.3; box-shadow: 0 2px 6px #0000000a; }
.qd-dinger-scene .event-label--up { border-left-color: var(--dg-up); }
.qd-dinger-scene .event-label--down { border-left-color: var(--dg-down); }
.qd-dinger-scene .event-label--stall { border-left-color: var(--dg-center); }
.qd-dinger-scene button.event-label { pointer-events: auto; min-height: 28px; font-family: inherit; }
.qd-dinger-scene .event-label[aria-pressed="true"] { outline: 1px solid var(--dg-active); background: var(--dg-fill); }
.qd-dinger-scene .contour-label { padding: 1px 4px; background: var(--dg-bg); border: 1px solid var(--dg-border); border-radius: 3px; }
.qd-dinger-meta { flex-shrink: 0; display: flex; align-items: center; gap: 10px; padding: 5px 12px 0; color: var(--dg-muted); font-size: 10px; }
.qd-dinger-source { cursor: help; border-bottom: 1px dotted var(--dg-muted); white-space: nowrap; }
.qd-dinger-context { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.qd-dinger-legend { margin-left: auto; white-space: nowrap; display: flex; align-items: center; gap: 6px; }
.qd-dinger-legend i { width: 50px; height: 4px; border-radius: 2px; background: var(--dg-heatmap); }
.qd-dinger-direction-legend { margin-left: auto; display: flex; gap: 10px; white-space: nowrap; cursor: help; }
.qd-dinger-direction-legend .up { color: var(--dg-up); }
.qd-dinger-direction-legend .down { color: var(--dg-down); }
.qd-dinger-direction-legend .neutral { color: var(--dg-muted); }
.qd-dinger-viewport { flex: 1; min-height: 0; position: relative; overflow: hidden; }
.qd-dinger-scene { position: absolute; inset: 0; overflow: hidden; }
.qd-dinger-scene--empty { visibility: hidden; opacity: 0; pointer-events: none; }
.qd-dinger-scene canvas { display: block; touch-action: none; outline-offset: -2px; }
.qd-dinger-scene .axis-label { position: absolute; transform: translate(-50%, -50%); pointer-events: none; white-space: nowrap; font: 10px ui-monospace, SFMono-Regular, Consolas, monospace; color: var(--dg-muted); }
.qd-dinger-scene .axis-title { color: var(--dg-fg); font-size: 11px; font-family: inherit; }
.qd-dinger-scene .selected-sample-tag, .qd-dinger-scene .live-price-label { padding: 3px 6px; color: var(--dg-path); background: var(--dg-bg); border: 1px solid var(--dg-path-border); border-radius: 3px; }
.qd-dinger-scene .axis-leaders { pointer-events: none; position: absolute; inset: 0; width: 100%; height: 100%; fill: none; stroke: var(--dg-muted); stroke-width: .6; opacity: .5; }
.qd-dinger-empty { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; gap: 10px; padding: 16px; color: var(--dg-muted); font-size: 12px; }
.qd-dinger-empty button { border-color: var(--dg-border); }
.qd-dinger-footer { flex-shrink: 0; display: flex; gap: 12px; justify-content: space-between; padding: 4px 12px; border-top: 1px solid var(--dg-border); font-size: 10px; color: var(--dg-muted); white-space: nowrap; overflow: hidden; }
.qd-dinger-readout { font-variant-numeric: tabular-nums; overflow: hidden; text-overflow: ellipsis; }
.qd-dinger-readout b { color: var(--dg-fg); margin: 0 6px; font-weight: 500; }
@media (max-width: 1000px) { .qd-dinger-hint { display: none; } }
@media (max-width: 600px) { .qd-dinger-brand { display: none; } .qd-dinger-toolbar { gap: 4px; padding: 4px; } .qd-dinger-tools select { max-width: 96px; } .qd-dinger-modes button { padding: 5px 4px; } .qd-dinger-context, .qd-dinger-legend { display: none; } }
</style>
