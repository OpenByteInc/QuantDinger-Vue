<template>
  <a-modal
    :visible="visible"
    :footer="null"
    width="520px"
    centered
    wrap-class-name="research-object-modal copilot-modal"
    @cancel="$emit('close')">
    <div slot="title" class="object-picker-title"><a-icon type="folder-open" /><span>{{ $t('researchComposer.add') }}</span></div>
    <div class="research-object-picker">
      <a-input
        ref="search"
        v-model="query"
        :placeholder="$t('researchComposer.search')"
        :aria-label="$t('researchComposer.search')"
        allow-clear
        @change="scheduleSearch">
        <a-icon slot="prefix" type="search" />
      </a-input>
      <a-tabs v-model="kind" @change="load">
        <a-tab-pane v-for="type in ['symbol', 'strategy', 'backtest']" :key="type" :tab="$t('researchComposer.' + type)" />
      </a-tabs>
      <a-spin :spinning="loading">
        <div v-if="error" class="picker-state" role="alert">{{ $t('researchComposer.failed') }} <a-button size="small" @click="load">{{ $t('researchComposer.retry') }}</a-button></div>
        <div v-else-if="!results.length && !loading" class="picker-state">{{ $t('researchComposer.empty') }}</div>
        <div v-else class="object-results">
          <button
            v-for="item in results"
            :key="item.key"
            type="button"
            :class="{ 'is-selected': isSelected(item) }"
            :aria-pressed="isSelected(item)"
            :disabled="isSelected(item)"
            @click="$emit('select', item)">
            <AssetLogo v-if="item.kind === 'symbol'" :asset="item" />
            <span v-else class="object-icon"><a-icon :type="item.kind === 'strategy' ? 'code' : 'experiment'" /></span>
            <span class="object-copy"><strong>{{ item.label }}</strong><small>{{ item.detail }}</small></span>
            <span class="object-action"><a-icon :type="isSelected(item) ? 'check' : 'plus'" /><small v-if="isSelected(item)">{{ $t('researchComposer.selected') }}</small></span>
          </button>
        </div>
      </a-spin>
      <div v-if="!loading && !error" class="object-picker-count">{{ $t('researchComposer.resultCount', { count: results.length }) }}</div>
    </div>
  </a-modal>
</template>

<script>
import { searchAssets } from '@/api/market'
import { getScriptSourceList, getStrategyBacktestHistory } from '@/api/strategy'
import { formatBacktestTime } from '@/utils/userTime'
import AssetLogo from '@/components/AssetLogo.vue'
export default {
  components: { AssetLogo },
  props: {
    visible: Boolean,
    watchlist: { type: Array, default: () => [] },
    markets: { type: Array, default: () => [] },
    selected: { type: Array, default: () => [] },
    selectedSymbol: { type: Object, default: () => ({}) }
  },
  data: () => ({ query: '', kind: 'symbol', results: [], loading: false, error: false, sequence: 0, timer: null }),
  watch: {
    visible (value) {
      if (!value) { this.sequence++; clearTimeout(this.timer); return }
      this.query = ''
      this.load()
      this.$nextTick(() => this.$refs.search && this.$refs.search.focus())
    }
  },
  beforeDestroy () { clearTimeout(this.timer); this.sequence++ },
  methods: {
    isSelected (item) {
      if (item.kind !== 'symbol') return this.selected.some(ref => ref.kind === item.kind && String(ref.id) === String(item.id))
      const selected = this.selectedSymbol
      return selected.symbol === item.symbol && selected.market === item.market &&
        String(selected.asset_id || selected.product_type || '') === String(item.asset_id || item.product_type || '')
    },
    scheduleSearch () {
      clearTimeout(this.timer)
      this.sequence++
      this.results = []
      this.error = false
      this.loading = true
      this.timer = setTimeout(this.load, 250)
    },
    async load () {
      clearTimeout(this.timer)
      const sequence = ++this.sequence
      const kind = this.kind
      const query = this.query.trim()
      this.loading = true
      this.error = false
      this.results = []
      try {
        let items
        if (kind === 'symbol' && !query) items = this.watchlist
        else if (kind === 'symbol') {
          const responses = await Promise.all(this.markets.map(market => searchAssets({ market: market.value, keyword: query, limit: 10 })))
          if (responses.some(response => !response || response.code === 0)) throw new Error('Asset search unavailable')
          items = responses.flatMap(response => Array.isArray(response.data) ? response.data : [])
        } else {
          const response = kind === 'strategy' ? await getScriptSourceList() : await getStrategyBacktestHistory({ limit: 100 })
          if (!response || response.code === 0) throw new Error('Object list unavailable')
          const data = response.data || []
          items = Array.isArray(data) ? data : (data.items || data.results || data.symbols || [])
        }
        if (sequence !== this.sequence) return
        this.results = items.map(item => ({
          ...item,
          kind,
          key: kind === 'symbol' ? `${item.market}:${item.symbol}:${item.asset_id || item.product_type || ''}` : `${kind}:${item.id}`,
          label: kind === 'symbol' ? item.symbol : kind === 'backtest' ? `#${item.id} · ${item.strategy_name || item.name || ''}` : item.name,
          detail: kind === 'symbol'
            ? [this.$t(`dashboard.analysis.market.${item.market}`), item.name, item.product_type && this.$t(`marketContext.product.${item.product_type}`)].filter(Boolean).join(' · ')
            : kind === 'strategy'
            ? [`#${item.id}`, item.strategy_type || item.source_type].filter(Boolean).join(' · ')
              : [item.market, item.timeframe, formatBacktestTime(item.created_at, {
                locale: this.$i18n.locale, fallback: ''
              })].filter(Boolean).join(' · ')
        })).filter(item => kind === 'symbol' || `${item.label} ${item.detail}`.toLowerCase().includes(query.toLowerCase()))
      } catch (_) { if (sequence === this.sequence) this.error = true } finally { if (sequence === this.sequence) this.loading = false }
    }
  }
}
</script>

<style lang="less">
.research-object-modal.copilot-modal {
  .ant-modal-content { border: 1px solid var(--qd-border); border-radius: 16px; overflow: hidden; }
  .ant-modal-header { padding: 20px; background: var(--qd-panel); border-bottom: 0; }
  .ant-modal-close { width: 56px; height: 56px; color: var(--qd-text-muted); }
  .ant-modal-body { padding: 0 16px 12px; }
  .object-picker-title { display: flex; align-items: center; gap: 10px; color: var(--qd-text); font-size: 16px; font-weight: 600; }
  .object-picker-title .anticon { color: var(--qd-text-muted); font-size: 18px; }
  .research-object-picker {
  color: var(--qd-text);
  .ant-input { height: 40px; background: var(--qd-panel-soft); border-radius: 8px; border-color: var(--qd-border-soft); }
  .ant-tabs-bar { margin: 12px 0 8px; border: 0; }
  .ant-tabs-nav-container { font-size: 13px; }
  .ant-tabs-nav { display: flex; width: 100%; background: var(--qd-panel-soft); border-radius: 8px; padding: 4px; }
  .ant-tabs-nav > div:first-child { display: flex; width: 100%; }
  .ant-tabs-nav .ant-tabs-tab { flex: 1; margin: 0; padding: 6px 12px; text-align: center; border-radius: 6px; color: var(--qd-text-muted); }
  .ant-tabs-nav .ant-tabs-tab-active { background: var(--qd-panel); color: var(--qd-accent); box-shadow: 0 1px 3px rgba(0,0,0,0.08); }
  .ant-tabs-ink-bar { display: none !important; }
  .object-results { max-height: ~"min(336px, 48vh)"; min-height: 112px; overflow: auto; padding: 4px; scrollbar-gutter: stable; }
  .object-results button {
    display: flex; align-items: center; gap: 12px; width: 100%; min-height: 56px; padding: 8px; margin: 0 0 4px;
    background: transparent; color: inherit; border: 1px solid transparent; border-radius: 8px; text-align: left; cursor: pointer;
    &:hover:not(:disabled), &:focus-visible { background: var(--qd-panel-soft); border-color: var(--qd-border); outline: none; }
    &:focus-visible { outline: 2px solid var(--qd-accent); outline-offset: -2px; }
    &.is-selected { background: var(--qd-panel-soft); cursor: default; }
    .object-icon { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 32px; height: 32px; border: 1px solid var(--qd-border-soft); border-radius: 8px; color: var(--qd-text-muted); background: var(--qd-panel); font-size: 16px; }
    .object-copy { flex: 1; min-width: 0; }
    strong, small { display: block; }
    strong { font-size: 14px; font-weight: 500; line-height: 20px; overflow-wrap: anywhere; }
    small { color: var(--qd-text-muted); font-size: 12px; line-height: 16px; margin-top: 2px; }
    .object-action { flex: none; display: flex; align-items: center; gap: 4px; min-width: 24px; justify-content: center; color: var(--qd-text-muted); }
    .object-action small { margin: 0; }
    &.is-selected .object-action, &.is-selected .object-action small { color: var(--qd-accent); }
  }
  .object-picker-count { padding: 10px 8px 0; border-top: 1px solid var(--qd-border-soft); color: var(--qd-text-muted); font-size: 12px; }
  .picker-state { padding: 32px 8px; text-align: center; color: var(--qd-text-muted); }
  }
}
</style>
