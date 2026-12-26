<template>
  <div class="crypto-card" :class="{ 'theme-dark': isDarkTheme }">
    <div class="crypto-card-header">
      <div class="crypto-card-title-block">
        <div class="crypto-card-title">
          <a-icon type="api" class="crypto-card-title-icon" />
          {{ $t('brokerAccounts.cryptoSection.title') }}
        </div>
        <div class="crypto-card-subtitle">
          {{ $t('brokerAccounts.cryptoSection.subtitle') }}
        </div>
      </div>
      <div class="crypto-card-actions">
        <a-button :loading="loading" @click="loadCredentials">
          <a-icon type="reload" /> {{ $t('brokerAccounts.refresh') }}
        </a-button>
      </div>
    </div>

    <a-spin :spinning="loading">
      <div v-if="!loading && filteredItems.length === 0" class="crypto-empty">
        <a-icon type="inbox" />
        <div class="crypto-empty-text">{{ $t('brokerAccounts.cryptoSection.empty') }}</div>
        <div class="crypto-empty-hint">{{ $t('brokerAccounts.cryptoSection.emptyHint') }}</div>
      </div>

      <div v-else class="crypto-grid">
        <div
          v-for="item in filteredItems"
          :key="item.id"
          class="crypto-item"
          :class="{ 'is-requested': Number(item.id) === preferredCredentialId }"
        >
          <div class="crypto-item-top">
            <div class="crypto-item-icon" :style="{ background: iconBg(item.exchange_id) }">
              {{ exchangeInitial(item.exchange_id) }}
            </div>
            <div class="crypto-item-meta">
              <div class="crypto-item-name">
                {{ exchangeDisplayName(item.exchange_id) }}
                <span class="crypto-item-sep">·</span>
                <span class="crypto-item-alias">{{ credentialAlias(item) }}</span>
              </div>
              <div class="crypto-item-line">
                <span v-if="item.api_key_hint" class="crypto-item-hint">{{ item.api_key_hint }}</span>
                <span v-if="item.created_at" class="crypto-item-time">{{ formatTime(item.created_at) }}</span>
              </div>
              <div class="crypto-item-attributes">
                <div class="crypto-item-attribute">
                  <span class="crypto-item-attribute-label">{{ $t('brokerAccounts.cryptoSection.environmentLabel') }}</span>
                  <a-tag :class="['credential-tag', 'credential-tag--' + credentialEnvironment(item)]">
                    {{ $t(credentialEnvironmentKey(item)) }}
                  </a-tag>
                </div>
                <div class="crypto-item-attribute">
                  <span class="crypto-item-attribute-label">{{ $t('brokerAccounts.cryptoSection.scopeLabel') }}</span>
                  <a-tag class="credential-tag credential-tag--scope">
                    {{ $t(credentialScopeKey(item)) }}
                  </a-tag>
                </div>
              </div>
            </div>
          </div>
          <div class="crypto-item-footer">
            <a-button size="small" class="crypto-view-account-btn" @click="openSnapshotModal(item)">
              <a-icon type="fund" /> {{ $t('trading-assistant.positions.viewAccountPositions') }}
            </a-button>
            <a-button size="small" @click="openRenameModal(item)">
              <a-icon type="edit" /> {{ $t('brokerAccounts.cryptoSection.editName') }}
            </a-button>
            <a-popconfirm
              :title="$t('brokerAccounts.cryptoSection.confirmDelete', { name: item.name || exchangeDisplayName(item.exchange_id) })"
              :ok-text="$t('brokerAccounts.confirm')"
              :cancel-text="$t('brokerAccounts.cancel')"
              ok-type="danger"
              @confirm="deleteItem(item)"
            >
              <a-button size="small" type="danger" ghost>
                <a-icon type="delete" /> {{ $t('brokerAccounts.cryptoSection.delete') }}
              </a-button>
            </a-popconfirm>
          </div>
        </div>
      </div>
    </a-spin>

    <exchange-account-modal
      :visible.sync="addModalVisible"
      @success="onCredentialSaved"
    />
    <rename-credential-modal
      :visible.sync="renameModalVisible"
      :credential="renameTarget"
      @success="onCredentialRenamed"
    />
    <a-modal
      :visible="snapshotModalVisible"
      :title="snapshotModalTitle"
      :footer="null"
      width="820px"
      :wrap-class-name="snapshotModalWrapClass"
      :body-style="{ paddingTop: '8px' }"
      @cancel="closeSnapshotModal"
    >
      <div v-if="snapshotLoading" class="snapshot-loading" role="status">
        <a-spin /> {{ $t('common.loading') }}
      </div>
      <div v-else>
        <a-alert
          v-if="snapshotErrors.length"
          :type="snapshotPartial ? 'warning' : 'error'"
          show-icon
          class="snapshot-error-alert"
          :message="snapshotPartial ? $t('trading-assistant.positions.snapshotPartial') : $t('trading-assistant.positions.snapshotFetchErrors')"
        >
          <template slot="description">
            <ul class="snapshot-error-list">
              <li v-for="(err, idx) in snapshotErrors" :key="idx">{{ err }}</li>
            </ul>
          </template>
        </a-alert>
        <a-alert
          v-else-if="snapshotPartial"
          type="warning"
          show-icon
          class="snapshot-error-alert"
          :message="$t('trading-assistant.positions.snapshotPartial')"
        />
        <a-alert
          v-if="!snapshotErrors.length"
          type="info"
          show-icon
          class="snapshot-modal-hint"
          :message="$t('trading-assistant.positions.sharedCredentialHint')"
        />
        <div v-if="snapshotFetchedAt" class="snapshot-fetched-at">
          {{ $t('trading-assistant.positions.liveFetchedAt') }}: {{ formatTime(snapshotFetchedAt) }}
        </div>
        <a-tabs v-model="snapshotActiveTab" class="snapshot-tabs">
          <a-tab-pane key="swap" :tab="swapTabLabel">
            <a-table
              v-if="swapRows.length"
              :columns="positionColumns"
              :data-source="swapRows"
              :pagination="false"
              size="small"
              row-key="rowKey"
              :scroll="{ x: 560 }"
            />
            <a-empty
              v-else
              :description="snapshotScopeFailed('swapPositions') ? $t('trading-assistant.positions.fetchFailedShort') : $t('trading-assistant.positions.noSwapPositions')"
            />
          </a-tab-pane>
          <a-tab-pane key="spot" :tab="spotTabLabel">
            <a-table
              v-if="spotRows.length"
              :columns="positionColumns"
              :data-source="spotRows"
              :pagination="false"
              size="small"
              row-key="rowKey"
              :scroll="{ x: 560 }"
            />
            <a-empty
              v-else
              :description="snapshotScopeFailed('spotPositions') ? $t('trading-assistant.positions.fetchFailedShort') : $t('trading-assistant.positions.noSpotPositions')"
            />
          </a-tab-pane>
          <a-tab-pane key="orders" :tab="ordersTabLabel">
            <a-tabs v-model="snapshotOrderActiveTab" class="snapshot-order-tabs" type="card" size="small">
              <a-tab-pane key="spot" :tab="spotOrdersTabLabel">
                <a-table
                  v-if="spotOrderRows.length"
                  :columns="orderColumns"
                  :data-source="spotOrderRows"
                  :pagination="spotOrderPagination"
                  size="small"
                  row-key="rowKey"
                  :scroll="{ x: 720, y: 420 }"
                />
                <a-empty
                  v-else
                  :description="snapshotScopeFailed('spotOrders') ? $t('trading-assistant.positions.fetchFailedShort') : $t('trading-assistant.positions.noOpenOrders')"
                />
              </a-tab-pane>
              <a-tab-pane key="swap" :tab="swapOrdersTabLabel">
                <a-table
                  v-if="swapOrderRows.length"
                  :columns="orderColumns"
                  :data-source="swapOrderRows"
                  :pagination="swapOrderPagination"
                  size="small"
                  row-key="rowKey"
                  :scroll="{ x: 720, y: 420 }"
                />
                <a-empty
                  v-else
                  :description="snapshotScopeFailed('swapOrders') ? $t('trading-assistant.positions.fetchFailedShort') : $t('trading-assistant.positions.noOpenOrders')"
                />
              </a-tab-pane>
            </a-tabs>
          </a-tab-pane>
        </a-tabs>
      </div>
    </a-modal>
  </div>
</template>

<script>
import { listExchangeCredentials, deleteExchangeCredential } from '@/api/credentials'
import { getAccountSnapshot } from '@/api/strategy'
import ExchangeAccountModal from '@/components/ExchangeAccountModal/ExchangeAccountModal.vue'
import RenameCredentialModal from '@/components/RenameCredentialModal/RenameCredentialModal.vue'
import { filterCryptoExchangeCredentials, getExchangeDisplayName } from '@/utils/exchangeCredential'
import {
  credentialEnvironmentKey as getCredentialEnvironmentKey,
  credentialScopeKey as getCredentialScopeKey,
  normalizeCredentialEnvironment
} from '@/utils/exchangeCredentialPresentation'
import moment from 'moment'

const snapshotNumber = new Intl.NumberFormat('en-US', {
  useGrouping: false, minimumFractionDigits: 4, maximumFractionDigits: 18
})

function formatSnapshotValue (value, price = false) {
  if (value == null || String(value).trim() === '') return '--'
  const n = Number(value)
  if (!Number.isFinite(n) || (price && n <= 0)) return '--'
  const label = n !== 0 && Math.abs(n) < 1e-18 ? String(n) : snapshotNumber.format(n)
  return price ? '$' + label : label
}

const DISPLAY_NAMES = {
  binance: 'Binance',
  okx: 'OKX',
  bitget: 'Bitget',
  bybit: 'Bybit',
  gate: 'Gate.io',
  htx: 'HTX'
}

const ICON_COLORS = {
  binance: '#F0B90B',
  okx: '#000',
  bitget: '#00D1FF',
  bybit: '#F7A600',
  gate: '#17E1A4',
  htx: '#1B2C3B'
}

export default {
  name: 'CryptoExchangeAccountsCard',
  components: { ExchangeAccountModal, RenameCredentialModal },
  props: {
    preferredCredentialId: { type: Number, default: 0 },
    isDarkTheme: { type: Boolean, default: false },
    exchangeId: { type: String, default: '' }
  },
  data () {
    return {
      items: [],
      loading: false,
      addModalVisible: false,
      renameModalVisible: false,
      renameTarget: null,
      snapshotModalVisible: false,
      snapshotRequest: 0,
      snapshotLoading: false,
      snapshotTarget: null,
      snapshotActiveTab: 'swap',
      snapshotOrderActiveTab: 'spot',
      swapRows: [],
      spotRows: [],
      orderRows: [],
      snapshotFetchedAt: null,
      snapshotErrors: [],
      snapshotWarningCodes: [],
      snapshotPartial: false
    }
  },
  computed: {
    filteredItems () {
      const items = filterCryptoExchangeCredentials(this.items, this.exchangeId)
      const requested = items.find(item => Number(item.id) === this.preferredCredentialId)
      return requested ? [requested, ...items.filter(item => item !== requested)] : items
    },
    snapshotModalTitle () {
      const item = this.snapshotTarget
      if (!item) return this.$t('trading-assistant.positions.accountPositionsTitle')
      const name = this.credentialAlias(item)
      const ex = this.exchangeDisplayName(item.exchange_id)
      return `${this.$t('trading-assistant.positions.accountPositionsTitle')} · ${ex} (${name})`
    },
    swapTabLabel () {
      const n = this.swapRows.length
      return n > 0
        ? `${this.$t('trading-assistant.positions.tabSwap')} (${n})`
        : this.$t('trading-assistant.positions.tabSwap')
    },
    spotTabLabel () {
      const n = this.spotRows.length
      return n > 0
        ? `${this.$t('trading-assistant.positions.tabSpot')} (${n})`
        : this.$t('trading-assistant.positions.tabSpot')
    },
    ordersTabLabel () {
      const n = this.orderRows.length
      return n > 0
        ? `${this.$t('trading-assistant.positions.tabOpenOrders')} (${n})`
        : this.$t('trading-assistant.positions.tabOpenOrders')
    },
    spotOrderRows () {
      return this.orderRows.filter(row => row.marketType === 'spot')
    },
    swapOrderRows () {
      return this.orderRows.filter(row => row.marketType !== 'spot')
    },
    spotOrdersTabLabel () {
      return this.orderTypeTabLabel('executorStrategies.spot', this.spotOrderRows.length)
    },
    swapOrdersTabLabel () {
      return this.orderTypeTabLabel('executorStrategies.swap', this.swapOrderRows.length)
    },
    spotOrderPagination () {
      return this.orderPagination(this.spotOrderRows.length)
    },
    swapOrderPagination () {
      return this.orderPagination(this.swapOrderRows.length)
    },
    snapshotModalWrapClass () {
      const base = 'exchange-account-snapshot-modal'
      return this.isDarkTheme ? `${base} ${base}--dark` : base
    },
    positionColumns () {
      return [
        { title: this.$t('trading-assistant.table.symbol'), dataIndex: 'symbol', width: 120 },
        { title: this.$t('trading-assistant.table.side'), dataIndex: 'sideLabel', width: 80 },
        { title: this.$t('trading-assistant.table.size'), dataIndex: 'sizeLabel', width: 120 },
        { title: this.$t('trading-assistant.table.entryPrice'), dataIndex: 'entryLabel', width: 120 }
      ]
    },
    orderColumns () {
      return [
        { title: this.$t('trading-assistant.table.symbol'), dataIndex: 'symbol', width: 110 },
        { title: this.$t('trading-assistant.table.side'), dataIndex: 'sideLabel', width: 72 },
        { title: this.$t('trading-assistant.positions.orderType'), dataIndex: 'orderTypeLabel', width: 90 },
        { title: this.$t('trading-assistant.table.price'), dataIndex: 'priceLabel', width: 100 },
        { title: this.$t('trading-assistant.table.amount'), dataIndex: 'amountLabel', width: 100 },
        { title: this.$t('trading-assistant.positions.filled'), dataIndex: 'filledLabel', width: 90 },
        { title: this.$t('trading-assistant.positions.orderStatus'), dataIndex: 'statusLabel', width: 90 }
      ]
    }
  },
  mounted () {
    this.loadCredentials()
  },
  watch: {
    exchangeId: 'closeSnapshotModal'
  },
  deactivated () {
    this.closeSnapshotModal()
  },
  beforeDestroy () {
    this.closeSnapshotModal()
  },
  methods: {
    snapshotScopeFailed (scope) {
      const spotCode = 'brokerAccounts.snapshotSpotOrdersFailed'
      const swapCode = 'brokerAccounts.snapshotSwapOrdersFailed'
      const specificCodes = new Set([spotCode, swapCode])
      const codes = this.snapshotWarningCodes || []
      if (codes.some(code => !specificCodes.has(code))) return codes.length > 0
      if (scope === 'spotOrders') return codes.includes(spotCode)
      if (scope === 'swapOrders') return codes.includes(swapCode)
      return false
    },
    emitSummary () {
      this.$emit('summary-change', {
        items: this.items.map(item => ({
          id: item.id,
          exchange_id: item.exchange_id,
          name: item.name || ''
        }))
      })
    },
    exchangeDisplayName (id) {
      return getExchangeDisplayName(id) || DISPLAY_NAMES[id] || (id ? id.toUpperCase() : '--')
    },
    credentialAlias (item) {
      const alias = (item && item.name && String(item.name).trim()) || ''
      if (alias) return alias
      const hint = item && item.api_key_hint
      if (hint) return hint
      return this.$t('brokerAccounts.cryptoSection.unnamed')
    },
    credentialEnvironment (item) {
      return normalizeCredentialEnvironment(item)
    },
    credentialEnvironmentKey (item) {
      return getCredentialEnvironmentKey(item)
    },
    credentialScopeKey (item) {
      return getCredentialScopeKey(item)
    },
    exchangeInitial (id) {
      const name = this.exchangeDisplayName(id)
      return name.charAt(0).toUpperCase()
    },
    iconBg (id) {
      return ICON_COLORS[id] || 'var(--primary-color, #1890ff)'
    },
    formatTime (raw) {
      if (raw === null || raw === undefined || raw === '') return ''
      const ts = Number(raw)
      if (Number.isFinite(ts) && ts > 0) {
        // Backend fetched_at is Unix seconds; moment(number) treats numbers as ms → 1970 bug.
        const m = ts < 1e12 ? moment.unix(Math.floor(ts)) : moment(Math.floor(ts))
        return m.isValid() ? m.format('YYYY-MM-DD HH:mm:ss') : ''
      }
      const m = moment(raw)
      return m.isValid() ? m.format('YYYY-MM-DD HH:mm:ss') : ''
    },
    mapPositionRows (rows) {
      return (rows || []).map((r, idx) => {
        const side = String(r.side || '').toLowerCase()
        return {
          rowKey: `${r.inst_id || r.symbol}:${side}:${idx}`,
          symbol: r.symbol || '',
          sideLabel: side === 'long'
            ? this.$t('trading-assistant.table.long')
            : side === 'short'
              ? this.$t('trading-assistant.table.short')
              : side,
          sizeLabel: formatSnapshotValue(r.size),
          entryLabel: formatSnapshotValue(r.entry_price, true)
        }
      })
    },
    mapOrderRows (rows) {
      return (rows || []).map((r, idx) => {
        const side = String(r.side || '').toLowerCase()
        const rawMarketType = String(r.market_type || r.marketType || '').trim().toLowerCase()
        const marketType = rawMarketType === 'spot' || rawMarketType === 'cash' ? 'spot' : 'swap'
        return {
          rowKey: `${marketType}:${r.inst_id || r.symbol}:${r.exchange_order_id || ''}:${idx}`,
          marketType,
          symbol: r.symbol || '',
          sideLabel: side === 'buy' || side === 'long'
            ? this.$t('trading-assistant.table.buy')
            : side === 'sell' || side === 'short'
              ? this.$t('trading-assistant.table.sell')
              : side,
          orderTypeLabel: String(r.order_type || '--'),
          priceLabel: formatSnapshotValue(r.price, true),
          amountLabel: formatSnapshotValue(r.amount),
          filledLabel: formatSnapshotValue(r.filled),
          statusLabel: String(r.status || '--')
        }
      })
    },
    orderTypeTabLabel (translationKey, count) {
      const label = this.$t(translationKey)
      return count > 0 ? `${label} (${count})` : label
    },
    orderPagination (total) {
      return {
        pageSize: 20,
        total,
        showSizeChanger: true,
        pageSizeOptions: ['10', '20', '50', '100'],
        hideOnSinglePage: total <= 20
      }
    },
    async loadCredentials () {
      this.loading = true
      try {
        const res = await listExchangeCredentials()
        if (res && res.code === 1 && res.data && Array.isArray(res.data.items)) {
          this.items = res.data.items
        } else {
          this.items = []
        }
      } catch (_) {
        this.items = []
      } finally {
        this.loading = false
        this.emitSummary()
      }
    },
    openAddModal () {
      this.addModalVisible = true
    },
    onCredentialSaved () {
      this.loadCredentials()
    },
    openRenameModal (item) {
      this.renameTarget = item ? { ...item } : null
      this.renameModalVisible = true
    },
    onCredentialRenamed () {
      this.loadCredentials()
    },
    closeSnapshotModal () {
      this.snapshotRequest++
      this.snapshotModalVisible = false
      this.snapshotLoading = false
    },
    async openSnapshotModal (item) {
      const request = ++this.snapshotRequest
      this.snapshotTarget = item
      this.snapshotModalVisible = true
      this.snapshotActiveTab = 'swap'
      this.snapshotOrderActiveTab = 'spot'
      this.snapshotLoading = true
      this.swapRows = []
      this.spotRows = []
      this.orderRows = []
      this.snapshotFetchedAt = null
      this.snapshotErrors = []
      this.snapshotWarningCodes = []
      this.snapshotPartial = false
      try {
        const res = await getAccountSnapshot({ credential_id: item.id })
        if (request !== this.snapshotRequest) return
        const data = res && res.data
        if (!data || res.code !== 1 || ![data.swap_positions, data.spot_positions, data.open_orders].every(Array.isArray)) {
          throw new Error('Invalid account snapshot')
        }
        const swaps = this.mapPositionRows(data.swap_positions)
        const spots = this.mapPositionRows(data.spot_positions)
        this.orderRows = this.mapOrderRows(data.open_orders)
        this.swapRows = swaps
        this.spotRows = spots
        this.snapshotOrderActiveTab = this.spotOrderRows.length ? 'spot' : 'swap'
        this.snapshotFetchedAt = data.fetched_at || null
        const warnings = Array.isArray(data.warnings) ? data.warnings.filter(Boolean) : []
        this.snapshotWarningCodes = data.error
          ? [data.error, ...warnings.filter(w => w !== data.error)]
          : warnings
        this.snapshotPartial = !!data.partial || this.snapshotWarningCodes.some(code => [
          'brokerAccounts.snapshotSpotOrdersFailed',
          'brokerAccounts.snapshotSwapOrdersFailed'
        ].includes(code))
        this.snapshotErrors = [...this.snapshotWarningCodes]
        this.snapshotErrors = this.snapshotErrors.map(message => this.$te(message) ? this.$t(message) : message)
        if (this.snapshotErrors.length) {
          if (this.snapshotPartial) {
            this.$message.warning(this.snapshotErrors[0])
          } else {
            this.$message.error(this.snapshotErrors[0])
          }
        }
      } catch (e) {
        if (request !== this.snapshotRequest) return
        this.snapshotWarningCodes = ['trading-assistant.positions.snapshotFailed']
        this.snapshotErrors = [this.$t('trading-assistant.positions.snapshotFailed')]
        this.$message.error(this.$t('trading-assistant.positions.snapshotFailed'))
      } finally {
        if (request === this.snapshotRequest) this.snapshotLoading = false
      }
    },
    async deleteItem (item) {
      try {
        const res = await deleteExchangeCredential(item.id)
        if (res && res.code === 1) {
          this.$message.success(this.$t('brokerAccounts.cryptoSection.deleteSuccess'))
          this.loadCredentials()
        } else {
          this.$message.error((res && res.msg) || this.$t('brokerAccounts.cryptoSection.deleteFailed'))
        }
      } catch (e) {
        const key = e && e.response && e.response.data && e.response.data.msg
        this.$message.error(this.$t(key === 'runTools.accountInUse' ? key : 'brokerAccounts.cryptoSection.deleteFailed'))
      }
    }
  }
}
</script>

<style lang="less" scoped>
.crypto-card {
  background: #fff;
  border-radius: 12px;
  padding: 18px 20px;
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.04);
  margin-bottom: 16px;
}
.crypto-card.theme-dark {
  background: #111;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.4);

  ::v-deep .ant-btn:not(.ant-btn-primary):not(.ant-btn-danger):not(.ant-btn-link) {
    background: #181818;
    border-color: #3a3a3a;
    color: rgba(255, 255, 255, 0.76);
  }

  ::v-deep .ant-btn:not(.ant-btn-primary):not(.ant-btn-danger):not(.ant-btn-link):hover,
  ::v-deep .ant-btn:not(.ant-btn-primary):not(.ant-btn-danger):not(.ant-btn-link):focus {
    border-color: var(--primary-color, #1890ff);
    color: var(--primary-color, #1890ff);
    background: color-mix(in srgb, var(--primary-color, #1890ff) 10%, #181818);
  }
}
.crypto-card-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 16px;
}
.crypto-card-title {
  font-size: 16px;
  font-weight: 700;
  color: #1f1f1f;
  display: flex;
  align-items: center;
  gap: 8px;
}
.crypto-card-title-icon { color: var(--primary-color, #1890ff); font-size: 18px; }
.crypto-card-subtitle {
  margin-top: 4px;
  font-size: 12px;
  color: #8c8c8c;
  max-width: 600px;
  line-height: 1.55;
}
.crypto-card.theme-dark {
  .crypto-card-title { color: rgba(255, 255, 255, 0.92); }
  .crypto-card-subtitle { color: rgba(255, 255, 255, 0.55); }
}
.crypto-card-actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
  flex-wrap: wrap;
  justify-content: flex-end;
}
.crypto-empty {
  text-align: center;
  padding: 32px 16px;
  color: #8c8c8c;
  i { font-size: 28px; color: #d9d9d9; display: block; margin-bottom: 10px; }
}
.crypto-card.theme-dark .crypto-empty {
  color: rgba(255, 255, 255, 0.5);
  i { color: rgba(255, 255, 255, 0.25); }
}
.crypto-empty-text { font-size: 13px; margin-bottom: 6px; }
.crypto-empty-hint { font-size: 12px; color: #a0a8b5; }
.crypto-card.theme-dark .crypto-empty-hint { color: rgba(255, 255, 255, 0.38); }
.crypto-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 12px;
}
.crypto-item.is-requested { box-shadow: inset 3px 0 var(--primary-color, #1890ff); }
.crypto-item {
  display: flex;
  flex-direction: column;
  gap: 0;
  padding: 14px 16px;
  border: 1px solid #eef0f3;
  border-radius: 10px;
  background: linear-gradient(135deg, #ffffff 0%, #fafbfd 100%);
  transition: border-color 0.2s, box-shadow 0.2s;
  min-width: 0;
}
.crypto-item:hover {
  border-color: rgba(24, 144, 255, 0.35);
  box-shadow: 0 4px 12px rgba(24, 144, 255, 0.08);
}
.crypto-card.theme-dark .crypto-item {
  background: #181818;
  border-color: #303030;
}
.crypto-item-top {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  min-width: 0;
}
.crypto-item-icon {
  flex: 0 0 38px;
  width: 38px;
  height: 38px;
  border-radius: 10px;
  color: #fff;
  font-weight: 700;
  font-size: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.crypto-item-meta {
  flex: 1;
  min-width: 0;
}
.crypto-item-name {
  font-size: 13px;
  font-weight: 600;
  color: #1f1f1f;
  line-height: 1.45;
  word-break: break-word;
}
.crypto-card.theme-dark .crypto-item-name { color: rgba(255, 255, 255, 0.92); }
.crypto-item-sep { color: #bfbfbf; margin: 0 2px; }
.crypto-item-alias { color: #595959; font-weight: 500; }
.crypto-card.theme-dark .crypto-item-alias { color: rgba(255, 255, 255, 0.7); }
.crypto-item-line {
  margin-top: 6px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 11px;
  color: #8c8c8c;
}
.crypto-item-hint {
  font-variant-numeric: tabular-nums;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  word-break: break-all;
}
.crypto-item-time { color: #bfbfbf; font-size: 11px; }
.crypto-card.theme-dark .crypto-item-time { color: rgba(255, 255, 255, 0.4); }
.crypto-item-attributes {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 12px;
  margin-top: 10px;
}
.crypto-item-attribute {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}
.crypto-item-attribute-label {
  color: #8c8c8c;
  font-size: 11px;
  white-space: nowrap;
}
.credential-tag {
  margin: 0;
  padding: 0 7px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  line-height: 20px;
}
.credential-tag--live {
  border-color: #b7eb8f;
  background: #f6ffed;
  color: #389e0d;
}
.credential-tag--demo {
  border-color: #ffd591;
  background: #fff7e6;
  color: #d46b08;
}
.credential-tag--testnet {
  border-color: #91d5ff;
  background: #e6f7ff;
  color: #096dd9;
}
.credential-tag--scope {
  border-color: #d9d9d9;
  background: #fafafa;
  color: #434343;
}
.crypto-card.theme-dark {
  .crypto-item-attribute-label { color: rgba(255, 255, 255, 0.48); }
  .credential-tag--live {
    border-color: rgba(82, 196, 26, 0.45);
    background: rgba(82, 196, 26, 0.13);
    color: #95de64;
  }
  .credential-tag--demo {
    border-color: rgba(250, 173, 20, 0.45);
    background: rgba(250, 173, 20, 0.13);
    color: #ffc53d;
  }
  .credential-tag--testnet {
    border-color: rgba(24, 144, 255, 0.45);
    background: rgba(24, 144, 255, 0.14);
    color: #69c0ff;
  }
  .credential-tag--scope {
    border-color: #434343;
    background: #242424;
    color: rgba(255, 255, 255, 0.78);
  }
}
.crypto-item-footer {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid #eef0f3;
}
.crypto-card.theme-dark .crypto-item-footer {
  border-top-color: #303030;
}
.crypto-view-account-btn {
  border-color: var(--primary-color, #1677ff);
  background: color-mix(in srgb, var(--primary-color, #1677ff) 10%, #ffffff);
  color: var(--primary-color-active, #0958d9);
  font-weight: 600;
}
.crypto-view-account-btn:hover,
.crypto-view-account-btn:focus {
  border-color: var(--primary-color-active, #0958d9);
  background: var(--primary-fill);
  color: var(--primary-foreground);
}
.crypto-card.theme-dark {
  .crypto-view-account-btn {
    border-color: color-mix(in srgb, var(--primary-color, #1890ff) 55%, transparent);
    background: color-mix(in srgb, var(--primary-color, #1890ff) 16%, transparent);
    color: var(--primary-color-hover, #9ecbff);
  }
  .crypto-view-account-btn:hover,
  .crypto-view-account-btn:focus {
    border-color: var(--primary-fill);
    background: var(--primary-color-active, #1f6feb);
    color: var(--primary-foreground);
  }
}
.snapshot-loading { display: flex; align-items: center; justify-content: center; gap: 10px; min-height: 150px; }
.snapshot-modal-hint { margin-bottom: 10px; }
.snapshot-error-alert { margin-bottom: 10px; }
.snapshot-error-list {
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
}
.snapshot-fetched-at {
  font-size: 12px;
  color: #8c8c8c;
  margin-bottom: 8px;
}
.snapshot-tabs {
  margin-top: 4px;
}
.snapshot-order-tabs {
  margin-top: 2px;

  ::v-deep .ant-tabs-content {
    min-height: 250px;
  }

  ::v-deep .ant-pagination {
    margin-bottom: 0;
  }
}
</style>

<style lang="less">
.exchange-account-snapshot-modal {
  .ant-modal {
    top: 24px;
    padding-bottom: 24px;
  }

  .ant-modal-body {
    max-height: calc(100vh - 112px);
    overflow-y: auto;
    overscroll-behavior: contain;
  }
}

.exchange-account-snapshot-modal--dark {
  .ant-modal-content,
  .ant-modal-header,
  .ant-modal-body {
    background: #1f1f1f;
    color: rgba(255, 255, 255, 0.86);
  }

  .ant-modal-header {
    border-bottom-color: #303030;
  }

  .ant-modal-title {
    color: rgba(255, 255, 255, 0.92);
  }

  .ant-modal-close {
    color: rgba(255, 255, 255, 0.56);

    &:hover {
      color: rgba(255, 255, 255, 0.86);
    }
  }

  .snapshot-fetched-at {
    color: rgba(255, 255, 255, 0.56);
  }

  .ant-alert-info {
    background: #102437;
    border-color: #164a72;
  }

  .ant-alert-warning {
    background: rgba(250, 173, 20, 0.12);
    border-color: rgba(250, 173, 20, 0.38);
  }

  .ant-alert-error {
    background: rgba(255, 77, 79, 0.12);
    border-color: rgba(255, 77, 79, 0.38);
  }

  .ant-alert-message,
  .ant-alert-description {
    color: rgba(255, 255, 255, 0.86);
  }

  .ant-tabs-bar {
    border-bottom-color: #3a3a3a;
  }

  .ant-tabs-nav .ant-tabs-tab {
    color: rgba(255, 255, 255, 0.58);

    &:hover {
      color: #69c0ff;
    }
  }

  .ant-tabs-nav .ant-tabs-tab-active {
    color: var(--primary-color-hover, #40a9ff);
  }

  .ant-tabs-ink-bar {
    background: var(--primary-color, #1890ff);
  }

  .ant-table,
  .ant-table-content,
  .ant-table-body,
  .ant-table-placeholder {
    background: #1f1f1f;
    color: rgba(255, 255, 255, 0.82);
  }

  .ant-table-thead > tr > th {
    background: #141414;
    color: rgba(255, 255, 255, 0.78);
    border-bottom-color: #3a3a3a;
  }

  .ant-table-tbody > tr > td {
    background: #1f1f1f;
    color: rgba(255, 255, 255, 0.84);
    border-bottom-color: #3a3a3a;
  }

  .ant-table-tbody > tr:hover:not(.ant-table-expanded-row) > td,
  .ant-table-tbody > tr.ant-table-row-hover > td,
  .ant-table-tbody > tr.ant-table-row-selected > td {
    background: #262626 !important;
    color: rgba(255, 255, 255, 0.92);
  }

  .ant-table-placeholder {
    border-top-color: #3a3a3a;
    border-bottom-color: #3a3a3a;
  }

  .ant-empty-description {
    color: rgba(255, 255, 255, 0.56);
  }

  .ant-pagination,
  .ant-pagination-item a,
  .ant-pagination-jump-prev,
  .ant-pagination-jump-next {
    color: rgba(255, 255, 255, 0.68);
  }

  .ant-pagination-item,
  .ant-pagination-prev .ant-pagination-item-link,
  .ant-pagination-next .ant-pagination-item-link,
  .ant-pagination-options .ant-select-selection {
    border-color: #3a3a3a;
    background: #1f1f1f;
    color: rgba(255, 255, 255, 0.78);
  }

  .ant-pagination-item-active {
    border-color: var(--primary-color, #1890ff);
  }
}
</style>
