<template>
  <section class="qd-dinger-judgement" :class="{ 'qd-dinger-judgement--expanded': expanded }" :aria-label="$t('dinger.judgement')" @keydown.esc.stop="close">
    <div v-if="!observation || observation.reason" class="qd-dinger-observation-empty">
      <a-icon type="info-circle" /> {{ $t('dinger.observation.' + (observation?.reason || 'short')) }}
    </div>
    <template v-else>
      <div class="qd-dinger-observation-summary">
        <button
          type="button"
          class="qd-dinger-verdict"
          :class="'qd-dinger-verdict--' + tone"
          :aria-label="$t('dinger.overview') + ' · ' + $t('dinger.state.' + observation.state)"
          :aria-expanded="expanded ? 'true' : 'false'"
          @click="expanded = !expanded">
          <span class="qd-dinger-context-tag">{{ $t(focused ? 'dinger.eventContext' : 'dinger.latestContext') }}</span>
          <strong>{{ $t('dinger.state.' + observation.state) }}</strong>
          <a-icon :type="expanded ? 'up' : 'down'" />
        </button>
        <button
          v-if="focused"
          type="button"
          class="qd-dinger-clear"
          :title="$t('dinger.returnOverview')"
          :aria-label="$t('dinger.returnOverview')"
          @click="close"><a-icon type="close" /></button>
      </div>
      <template v-if="expanded">
        <div class="qd-dinger-observation-time">{{ $t('dinger.window') }} · {{ formatTime(observation.timestamp) }} UTC</div>
        <div class="qd-dinger-metrics">
          <a-tooltip :title="$t('dinger.totalHelp')"><div class="qd-dinger-metric" tabindex="0"><span>{{ $t('dinger.total') }}</span><strong>{{ formatQuantity(observation.volume) }}</strong></div></a-tooltip>
          <a-tooltip :title="$t('dinger.activityHelp')"><div class="qd-dinger-metric" tabindex="0"><span>{{ $t('dinger.activity') }}</span><strong>{{ ratio(observation.activity) }}</strong></div></a-tooltip>
          <a-tooltip :title="$t('dinger.changeHelp')"><div class="qd-dinger-metric" tabindex="0"><span>{{ $t('dinger.change') }}</span><strong :class="observation.move > 0 ? 'qd-dinger-positive' : observation.move < 0 ? 'qd-dinger-negative' : ''">{{ change }}</strong></div></a-tooltip>
        </div>
        <div v-if="observation.retrace !== null" class="qd-dinger-retrace">
          <span>{{ $t(observation.state === 'upStall' ? 'dinger.giveback' : 'dinger.recovery') }}</span>
          <i aria-hidden="true"><b :style="{ width: (observation.retrace * 100) + '%' }" /></i>
          <strong>{{ percent(observation.retrace) }}</strong>
        </div>
        <div class="qd-dinger-evidence">
          <p>{{ $t('dinger.reason.' + observation.state) }}</p>
        </div>
        <span v-if="historical && !focused" class="qd-dinger-history-note">{{ $t('dinger.historyNote') }}</span>
      </template>
    </template>
  </section>
</template>

<script>
export default {
  name: 'DingerJudgement',
  props: {
    observation: { type: Object, default: null },
    historical: Boolean,
    focused: Boolean,
    formatPrice: { type: Function, required: true },
    formatQuantity: { type: Function, required: true },
    formatTime: { type: Function, required: true }
  },
  data: () => ({ expanded: false }),
  watch: {
    focused (value) { this.expanded = value }
  },
  computed: {
    tone () {
      if (['buyer', 'upThin'].includes(this.observation?.state)) return 'up'
      if (['seller', 'downThin'].includes(this.observation?.state)) return 'down'
      return ['upStall', 'downStall', 'contested'].includes(this.observation?.state) ? 'stall' : 'neutral'
    },
    change () {
      return this.observation.change === null ? this.formatPrice(this.observation.move) : new Intl.NumberFormat(this.$i18n.locale, { style: 'percent', maximumFractionDigits: 2, signDisplay: 'exceptZero' }).format(this.observation.change)
    }
  },
  methods: {
    ratio (value) { return new Intl.NumberFormat(this.$i18n.locale, { maximumFractionDigits: 2 }).format(value) + '×' },
    percent (value) { return new Intl.NumberFormat(this.$i18n.locale, { style: 'percent', maximumFractionDigits: 0 }).format(value) },
    open () { this.expanded = true },
    close () { this.expanded = false; this.$emit('clear') }
  }
}
</script>

<style scoped>
.qd-dinger-judgement { position: absolute; z-index: 4; top: 8px; right: 12px; width: max-content; max-width: calc(100% - 24px); max-height: calc(100% - 16px); font-size: 11px; pointer-events: none; overflow: auto; }
.qd-dinger-observation-summary { display: flex; align-items: center; gap: 14px; border-radius: 4px; background: color-mix(in srgb, var(--dg-bg) 90%, transparent); padding: 2px 5px; }
.qd-dinger-verdict { display: flex; align-items: center; gap: 8px; pointer-events: auto; min-height: 30px; }
.qd-dinger-verdict strong { font-size: 12px; font-weight: 600; }
.qd-dinger-context-tag { font-size: 10px; color: var(--dg-muted); border-right: 1px solid var(--dg-border); padding-right: 8px; }
.qd-dinger-clear { pointer-events: auto; min-width: 30px; min-height: 30px; }
.qd-dinger-verdict--up strong, .qd-dinger-verdict--up > .anticon { color: var(--dg-up); }
.qd-dinger-verdict--down strong, .qd-dinger-verdict--down > .anticon { color: var(--dg-down); }
.qd-dinger-verdict--stall strong { color: var(--dg-center); }
.qd-dinger-judgement--expanded { width: 330px; padding: 8px; border: 1px solid var(--dg-border); border-radius: 6px; background: var(--dg-bg); box-shadow: 0 6px 20px #00000018; pointer-events: auto; }
.qd-dinger-judgement--expanded .qd-dinger-observation-summary { position: sticky; top: -8px; background: var(--dg-bg); justify-content: space-between; flex-wrap: wrap; z-index: 1; }
.qd-dinger-metrics { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 12px 5px 8px; }
.qd-dinger-metric + .qd-dinger-metric { border-left: 1px solid var(--dg-border); padding-left: 8px; }
.qd-dinger-metric > span { display: block; color: var(--dg-muted); font-size: 10px; }
.qd-dinger-metric > strong { display: block; font-size: 16px; font-weight: 500; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.qd-dinger-positive { color: var(--dg-up); }
.qd-dinger-negative { color: var(--dg-down); }
.qd-dinger-retrace { display: flex; align-items: center; gap: 10px; margin: 10px 5px; color: var(--dg-center); }
.qd-dinger-retrace i { flex: 1; height: 3px; background: var(--dg-border); border-radius: 3px; overflow: hidden; }
.qd-dinger-retrace b { display: block; height: 100%; background: currentColor; }
.qd-dinger-observation-time { display: flex; flex-direction: column; gap: 3px; color: var(--dg-muted); font-size: 10px; padding: 2px 5px; background: color-mix(in srgb, var(--dg-bg) 90%, transparent); border-radius: 4px; }
.qd-dinger-history-note { display: block; color: var(--dg-muted); font-size: 10px; margin: 8px 4px 2px; }
.qd-dinger-evidence { border-top: 1px solid var(--dg-border); margin-top: 8px; padding: 8px 4px 0; line-height: 1.65; }
.qd-dinger-evidence p { margin: 0; }
.qd-dinger-observation-empty { color: var(--dg-muted); }
.qd-dinger-observation-empty { padding: 5px; background: var(--dg-bg); border-radius: 4px; }
@media (max-width: 600px) {
  .qd-dinger-judgement { top: 4px; right: 6px; max-width: calc(100% - 12px); max-height: calc(100% - 8px); }
  .qd-dinger-verdict strong { font-size: 12px; }
  .qd-dinger-observation-summary { gap: 8px; }
  .qd-dinger-metric > strong { font-size: 14px; }
  .qd-dinger-judgement--expanded { padding: 4px; }
  .qd-dinger-judgement--expanded .qd-dinger-observation-summary { top: -4px; }
  .qd-dinger-metrics { margin: 4px 5px; }
  .qd-dinger-retrace { margin: 4px 5px; }
}
</style>
