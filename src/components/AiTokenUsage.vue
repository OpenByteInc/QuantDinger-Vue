<template>
  <section class="ai-token-usage">
    <a-alert v-if="error" type="error" :message="$t('aiToken.failed')" show-icon>
      <a-button slot="description" size="small" @click="load()">{{ $t('aiToken.retryUsage') }}</a-button>
    </a-alert>
    <a-table
      :columns="columns"
      :data-source="items"
      :loading="loading"
      row-key="id"
      size="small"
      :scroll="{ x: admin ? 1450 : 620 }"
      :pagination="pagination"
      :expanded-row-render="admin ? renderUsageDetails : undefined"
      @change="changePage">
      <template slot="state" slot-scope="value">{{ $t('aiToken.state_' + value) }}</template>
      <template slot="credits" slot-scope="value, record">{{ !admin && ['running', 'unknown'].includes(record.state) ? '—' : formatCredits(value) }}</template>
    </a-table>
  </section>
</template>

<script>
import { loadPersonalTokenUsage, loadTokenUsage } from '@/api/aiTokenBilling'
import { formatBrowserLocalDateTime } from '@/utils/userTime'
import { formatAiCredits } from '@/utils/aiUsageDisplay'

export default {
  name: 'AiTokenUsage',
  props: { admin: Boolean },
  data: () => ({ loading: false, error: false, items: [], page: 1, pageSize: 10, total: 0, requestId: 0, rateKeys: ['input', 'output', 'cache_read', 'cache_write'] }),
  computed: {
    pagination () {
      return { class: 'ai-usage-pagination', current: this.page, pageSize: this.pageSize, total: this.total, showSizeChanger: true, showQuickJumper: true, pageSizeOptions: ['10', '20', '50', '100'], showTotal: total => this.$t('aiToken.statementTotal', { total }) }
    },
    columns () {
      const keys = this.admin
        ? ['charged', 'state', 'created_at', 'user_id', 'channel', 'model', 'input', 'output', 'cache_read', 'cache_write', 'reserved']
        : ['created_at', 'model', 'charged', 'state']
      return keys.map(key => ({ key, dataIndex: key, width: ({ charged: 150, state: 120, created_at: 180, model: 200, channel: 150 }[key] || 100), title: this.$t('aiToken.' + ({ charged: 'chargedCredits', user_id: 'user', created_at: 'time', model: this.admin ? 'model' : 'chooseModel' }[key] || key)), ...(['state', 'charged', 'reserved'].includes(key) ? { scopedSlots: { customRender: key === 'state' ? 'state' : 'credits' } } : {}) }))
    }
  },
  watch: {
    admin () {
      this.items = []
      this.total = 0
      this.page = 1
      this.load(1)
    }
  },
  mounted () { this.load() },
  beforeDestroy () { this.requestId += 1 },
  methods: {
    renderUsageDetails (record) {
      const h = this.$createElement
      return h('div', [
        h('p', `${this.$t('aiToken.ratesSnapshot')} (${record.price_snapshot.revision || '—'})`),
        ...this.rateKeys.map(key => h('span', { key, class: 'usage-rate' }, `${this.$t('aiToken.' + key)}: ${this.formatCredits(record.price_snapshot.rates[key])}`))
      ])
    },
    formatCredits (value) { return formatAiCredits(value, this.$i18n && this.$i18n.locale) },
    changePage (pagination) {
      const page = pagination.pageSize === this.pageSize ? pagination.current : 1
      return this.load(page, pagination.pageSize)
    },
    async load (page = this.page, pageSize = this.pageSize) {
      const requestId = ++this.requestId
      this.loading = true
      this.error = false
      try {
        const params = { page, page_size: pageSize }
        const response = await (this.admin ? loadTokenUsage(params) : loadPersonalTokenUsage(params))
        if (requestId !== this.requestId) return
        if (!response || response.code !== 1) throw new Error('usage_failed')
        const data = response.data
        if (!data || !Array.isArray(data.items)) throw new Error('usage_pagination_required')
        this.items = data.items.map(row => ({ ...row, price_snapshot: { ...row.price_snapshot, rates: (row.price_snapshot && row.price_snapshot.rates) || {} }, created_at: formatBrowserLocalDateTime(row.created_at), ...Object.fromEntries(this.rateKeys.map(key => [key, row.usage && row.usage[key] != null ? row.usage[key] : '—'])) }))
        this.page = data.page
        this.pageSize = data.page_size
        this.total = data.total
      } catch (_) {
        if (requestId === this.requestId) this.error = true
      } finally {
        if (requestId === this.requestId) this.loading = false
      }
    }
  }
}
</script>

<style scoped lang="less">
.ai-token-usage {
  min-width: 0;
  color: var(--qd-text, #1f2937);
  ::v-deep .ant-btn { background: var(--qd-surface, #fff); border-color: var(--qd-border, #e2e8f0); color: var(--qd-text, #1f2937); }
  ::v-deep .ant-table-row-expand-icon { background: var(--qd-surface, #fff); border-color: var(--qd-border, #e2e8f0); color: var(--qd-text, #1f2937); }
  ::v-deep .ant-table-expanded-row td { background: var(--qd-surface-subtle, #f7f9fc) !important; color: var(--qd-text, #1f2937); }
  ::v-deep .ant-table td { overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
  ::v-deep .ant-pagination.ai-usage-pagination {
    --usage-page-control-height: 32px;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    flex-wrap: wrap;
    row-gap: 8px;
    max-width: calc(100% - 32px);
    color: var(--qd-text, #1f2937);
    &.mini { --usage-page-control-height: 24px; }
    .ant-pagination-options {
      display: inline-flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      margin-left: 8px;
    }
    .ant-pagination-options-size-changer { margin-right: 0; }
    .ant-pagination-options-quick-jumper {
      display: inline-flex;
      align-items: center;
      height: var(--usage-page-control-height);
      line-height: var(--usage-page-control-height);
    }
    .ant-pagination-options-size-changer .ant-select-selection--single,
    .ant-pagination-options-quick-jumper input {
      height: var(--usage-page-control-height);
      min-height: var(--usage-page-control-height);
    }
    .ant-pagination-options-size-changer .ant-select-selection__rendered {
      line-height: calc(var(--usage-page-control-height) - 2px);
    }
    .ant-pagination-total-text,
    .ant-pagination-options-quick-jumper { color: var(--qd-text-secondary, #64748b); }
    .ant-pagination-options-quick-jumper input,
    .ant-select-selection {
      background: var(--qd-surface, #fff);
      color: var(--qd-text, #1f2937);
      border-color: var(--qd-border, #e2e8f0);
    }
    .ant-pagination-options-quick-jumper input:hover,
    .ant-pagination-options-quick-jumper input:focus,
    .ant-select-selection:hover,
    .ant-select-focused .ant-select-selection { border-color: var(--primary-color, #1890ff); }
    .ant-select-arrow,
    .ant-pagination-item-ellipsis { color: var(--qd-text-secondary, #64748b); }
  }
}
p { margin: 12px 0; }
.usage-rate { display: inline-block; margin-right: 20px; }
</style>
