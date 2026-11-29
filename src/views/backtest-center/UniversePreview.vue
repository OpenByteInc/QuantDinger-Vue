<template>
  <div class="backtest-universe-preview">
    <button type="button" class="backtest-universe-link" :title="$t('universeManager.viewMembers')" @click="visible = true">
      {{ name }}<template v-if="members !== null"> · {{ $t('strategyV2.symbolCount', { count: members.length }) }}</template>
      <a-icon :type="loading || catalogLoading ? 'loading' : 'unordered-list'" />
    </button>
    <a-modal
      :visible="visible"
      :title="name"
      :width="720"
      :footer="null"
      :wrap-class-name="isDark ? 'backtest-universe-modal backtest-universe-modal--dark' : 'backtest-universe-modal'"
      @cancel="visible = false"
    >
      <p>{{ $t(currentMembers ? 'backtestWorkbench.universeCurrent' : 'backtestWorkbench.universeAsOf', { date: asOf }) }}</p>
      <a-spin :spinning="loading || catalogLoading">
        <div v-if="error || (!universe && !catalogLoading)" role="alert">
          <a-alert type="warning" show-icon :message="$t('backtestWorkbench.universeUnavailable')" />
          <a-button icon="reload" class="backtest-universe-retry" @click="retry">{{ $t('universeManager.reload') }}</a-button>
        </div>
        <template v-else>
          <a-input v-model="search" allow-clear :placeholder="$t('universeManager.searchMembers')" :aria-label="$t('universeManager.searchMembers')" @change="page = 1" />
          <a-table
            size="small"
            :columns="columns"
            :data-source="filteredMembers"
            :row-key="memberKey"
            :pagination="{ current: page, pageSize: 20, hideOnSinglePage: true }"
            :scroll="{ x: 480 }"
            @change="page = $event.current"
          />
        </template>
      </a-spin>
    </a-modal>
  </div>
</template>

<script>
import { findBacktestUniverse, hasCurrentUniverseMembers } from '@/utils/backtestUniverse'

export default {
  name: 'UniversePreview',
  props: {
    reference: { type: String, required: true },
    asOf: { type: String, default: '' },
    universes: { type: Array, default: () => [] },
    catalogLoading: Boolean,
    loadMembers: { type: Function, required: true },
    isDark: Boolean
  },
  data () {
    return { visible: false, members: null, loading: false, error: false, requestId: 0, search: '', page: 1 }
  },
  computed: {
    universe () { return findBacktestUniverse(this.universes, this.reference) },
    currentMembers () { return hasCurrentUniverseMembers(this.universe) },
    name () {
      const item = this.universe
      if (!item) return this.reference
      if (item.name_i18n_key && this.$te(item.name_i18n_key)) return this.$t(item.name_i18n_key)
      return item.name || item.code || this.reference
    },
    requestKey () { return JSON.stringify([this.reference, this.universe && this.universe.id, this.asOf, this.currentMembers]) },
    filteredMembers () {
      const query = this.search.trim().toLowerCase()
      return (this.members || []).filter(item => `${item.symbol || ''} ${item.name || ''}`.toLowerCase().includes(query))
    },
    columns () {
      return [
        { title: this.$t('universeManager.symbol'), dataIndex: 'symbol', key: 'symbol' },
        { title: this.$t('universeManager.memberName'), dataIndex: 'name', key: 'name' },
        { title: this.$t('strategyV2.markets'), dataIndex: 'market', key: 'market' }
      ]
    }
  },
  watch: {
    requestKey: { immediate: true, handler () { return this.refresh() } }
  },
  beforeDestroy () { this.requestId++ },
  methods: {
    memberKey (item) { return JSON.stringify([item.market, item.symbol, item.exchange_id, item.market_type, item.instrument_id]) },
    retry () {
      if (!this.universe) this.$emit('reload')
      else return this.refresh()
    },
    async refresh () {
      const id = ++this.requestId
      this.members = null
      this.error = false
      this.loading = false
      this.search = ''
      this.page = 1
      if (!this.universe) return
      if (!this.currentMembers && !this.asOf) { this.error = true; return }
      this.loading = true
      try {
        const members = await this.loadMembers(this.universe.id, this.currentMembers ? '' : this.asOf)
        if (id === this.requestId) this.members = members
      } catch (error) {
        if (id === this.requestId) this.error = true
      } finally {
        if (id === this.requestId) this.loading = false
      }
    }
  }
}
</script>

<style lang="less">
.backtest-universe-preview { min-width: 0; grid-column: 2; }
.backtest-universe-link {
  padding: 0;
  border: 0;
  color: var(--primary-color, #52c41a);
  background: transparent;
  font: inherit;
  font-weight: 600;
  text-align: start;
  overflow-wrap: anywhere;
  cursor: pointer;
}
.backtest-universe-link:hover { text-decoration: underline; }
.backtest-universe-link:focus-visible { outline: 2px solid var(--primary-color, #52c41a); outline-offset: 3px; }
.backtest-universe-link .anticon { margin-inline-start: 4px; }
.backtest-universe-retry { margin: 12px 0; }
.backtest-universe-modal .ant-modal-title { padding-inline-end: 24px; overflow-wrap: anywhere; white-space: normal; }
.backtest-universe-modal .ant-modal-body { max-height: 75vh; overflow: auto; }
.backtest-universe-modal .ant-table-wrapper { margin-top: 12px; }
.backtest-universe-modal--dark {
  color-scheme: dark;
  .ant-modal-content, .ant-modal-header, .ant-input, .ant-table-thead > tr > th { color: #e2e8f0; background: #171b22; border-color: #303846; }
  .ant-modal-title, .ant-modal-close, .ant-table, .ant-empty-description { color: #e2e8f0; }
  .ant-table-tbody > tr > td { border-color: #303846; }
  .ant-table-tbody > tr:hover > td,
  .ant-table-tbody > tr.ant-table-row-hover:not(.ant-table-expanded-row):not(.ant-table-row-selected) > td { background: #252c37; }
  .ant-table-small { border-color: #303846; }
  .ant-pagination-item, .ant-pagination-item-link, .ant-btn { color: #e2e8f0; background: #171b22; border-color: #303846; }
  .ant-pagination-item a { color: #e2e8f0; }
  .ant-pagination-item-active { border-color: var(--primary-color, #52c41a); }
  .ant-pagination-item-active a { color: var(--primary-color, #52c41a); }
}
</style>
