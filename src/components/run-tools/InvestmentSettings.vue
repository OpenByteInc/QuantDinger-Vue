<template>
  <details class="investment-settings metric-section">
    <summary>
      <span><a-icon type="safety" aria-hidden="true" />{{ $t('runTools.ai') }} · {{ $t('runTools.risk') }}</span>
      <bdi>{{ scope }}</bdi>
    </summary>
    <dl>
      <div v-for="key in limits" :key="key">
        <dt>{{ $t('runTools.' + (key === 'drawdown' ? 'loss' : key)).replace(/\s*[%％]\s*$/, '') }}</dt>
        <dd v-if="key === 'drawdown' && !config.drawdown">
          {{ $t('runTools.managed') }}{{ config.manager_drawdown ? ' · ' + config.manager_drawdown + '%' : '' }}
        </dd>
        <dd v-else>{{ config[key] ? config[key] + '%' : '—' }}</dd>
      </div>
      <div v-if="config.min_trade"><dt>{{ $t('runTools.minTrade') }}</dt><dd>{{ config.min_trade }}</dd></div>
      <div v-if="config.fee_buffer"><dt>{{ $t('runTools.feeBuffer') }}</dt><dd>{{ config.fee_buffer }}</dd></div>
    </dl>
    <div v-if="showPriorities" class="investment-factors">
      <strong>{{ $t('runTools.advanced') }}</strong>
      <span v-for="(weight, factor) in config.weights" :key="factor">
        {{ $t('runTools.' + factor) }} <b>{{ weight }}</b>
      </span>
    </div>
    <p v-if="config.preference">{{ config.preference }}</p>
  </details>
</template>

<script>
export default {
  name: 'InvestmentSettings',
  props: { config: { type: Object, required: true } },
  computed: {
    limits () {
      const keys = ['drawdown', 'profit', 'stop', 'take', 'cap']
      return this.config.frequency === 'adaptive'
        ? keys.filter(k => k === 'drawdown' || (this.config[k] && (k !== 'cap' || this.config.cap < 100)))
        : keys
    },
    showPriorities () {
      return this.config.frequency !== 'adaptive' || new Set(Object.values(this.config.weights || {})).size > 1
    },
    scope () {
      const code = this.config.pool_code
      if (!code) return this.config.instruments.join(' · ')
      const key = 'universe.catalog.' + code.replace(/_([a-z])/g, (_, c) => c.toUpperCase())
      return this.$te(key) ? this.$t(key) : this.config.pool_name || code
    }
  }
}
</script>

<style scoped>
.investment-settings {
  --is-heading: var(--sc-heading, var(--qd-heading));
  --is-muted: var(--sc-muted, var(--qd-text-secondary));
  --is-rule: var(--sc-border-soft, var(--qd-border));
  --is-chip: var(--qd-surface-subtle);
  overflow-wrap: anywhere;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
summary { display: flex; align-items: center; gap: 8px; cursor: pointer; list-style: none; color: var(--is-heading); }
summary::-webkit-details-marker { display: none; }
summary span { display: inline-flex; align-items: center; gap: 6px; font-weight: 600; font-size: 14px; line-height: 22px; }
summary bdi { flex: 1; min-width: 0; text-align: end; color: var(--is-muted); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
details[open] summary bdi { white-space: normal; }
summary::after { content: ''; width: 7px; height: 7px; margin: 0 3px 3px 5px; border: solid currentColor; border-width: 0 1.5px 1.5px 0; transform: rotate(45deg); color: var(--is-muted); }
details[open] summary::after { transform: rotate(225deg); margin-block: 4px 0; }
dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(145px, 100%), 1fr)); gap: 12px 0; margin: 14px -12px 0; }
dl > div { padding: 0 12px; }
dl > div + div { border-inline-start: 1px solid var(--is-rule); }
dt { font-size: 13px; line-height: 18px; font-weight: 500; color: var(--is-muted); }
dd { margin: 6px 0 0; font-size: 18px; font-weight: 600; color: var(--is-heading); line-height: 1.3; }
.investment-factors { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; margin-top: 14px; color: var(--is-muted); font-size: 12px; }
.investment-factors strong { font-weight: 500; margin-inline-end: 4px; }
.investment-factors span { padding: 3px 8px; background: var(--is-chip); border-radius: 5px; }
.investment-factors b { color: var(--is-heading); font-weight: 600; margin-inline-start: 4px; }
.investment-settings p { margin: 10px 0 0; color: var(--is-muted); }
@media (max-width: 640px) {
  summary { display: grid; grid-template-columns: 1fr auto; gap: 3px; }
  summary bdi { grid-row: 2; text-align: start; }
  dl { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  dl > div:nth-child(odd) { border: 0; }
}
</style>
