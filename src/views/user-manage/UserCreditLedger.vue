<template>
  <a-modal
    visible
    centered
    :width="800"
    :footer="null"
    :wrap-class-name="wrapClass + ' user-credits-modal user-ledger-modal'"
    @cancel="$emit('close')">
    <div slot="title" class="credits-modal-title">
      <span>{{ $t('adminLedger.title') }}</span>
      <small>{{ user.username }} · #{{ user.id }}</small>
    </div>
    <div class="ledger-toolbar">
      <div class="ledger-views">
        <button
          v-for="key in views"
          :key="key"
          type="button"
          :aria-pressed="view === key"
          @click="view !== key && load(key, 1)">
          {{ $t('adminLedger.' + key) }}
        </button>
      </div>
      <div class="ledger-balance">{{ $t('userManage.currentCredits') }} <strong>{{ amount(user.credits) }}</strong></div>
    </div>
    <p v-if="view === 'raw'" class="ledger-hint">{{ $t('adminLedger.rawHint') }}</p>
    <div :key="view + page" class="ledger-entries" :aria-busy="loading">
      <div v-if="loading" class="ledger-state"><a-spin /></div>
      <div v-else-if="failed" class="ledger-state" role="alert">
        {{ $t('adminLedger.failed') }}
        <a-button icon="reload" type="link" @click="load(view, page)">{{ $t('aiToken.retryUsage') }}</a-button>
      </div>
      <a-empty v-else-if="!items.length" class="ledger-state" :description="$t('common.noData')" />
      <table v-else :aria-label="$t('adminLedger.' + view)">
        <thead>
          <tr>
            <th>{{ $t('profile.creditsLog.time') }}</th>
            <th>{{ $t('profile.creditsLog.action') }} / {{ $t('profile.creditsLog.remark') }}</th>
            <th class="ledger-number">{{ $t('profile.creditsLog.amount') }}</th>
            <th v-if="view === 'raw'" class="ledger-number">{{ $t('profile.creditsLog.balance') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in items" :key="row.id">
            <td class="ledger-time">{{ formatTime(row.created_at) }}</td>
            <td>
              <strong>{{ label(row.action) }}</strong>
              <span v-if="row.feature && row.feature !== row.action" class="ledger-feature" :title="row.feature">{{ feature(row.feature) }}</span>
              <div v-if="row.remark" class="ledger-note">{{ row.remark }}</div>
              <details v-if="row.reference_id">
                <summary>{{ $t('adminLedger.reference') }}</summary>
                <code>{{ row.reference_id }}</code>
              </details>
            </td>
            <td class="ledger-number ledger-change" :class="{ debit: row.amount < 0, credit: row.amount > 0 }">
              <bdi>{{ row.amount > 0 ? '+' : '' }}{{ amount(row.amount) }}</bdi>
            </td>
            <td v-if="view === 'raw'" class="ledger-number ledger-after">
              <span>{{ $t('profile.creditsLog.balance') }}</span> {{ amount(row.balance_after) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-if="!failed && !loading && total" class="ledger-footer">
      <span>{{ $t('aiToken.statementTotal', { total }) }}</span>
      <a-pagination
        v-if="total > pageSize"
        size="small"
        :current="page"
        :total="total"
        :page-size="pageSize"
        @change="load(view, $event)" />
    </div>
  </a-modal>
</template>

<script>
import { getUserCreditsLog } from '@/api/user'
import { creditActionLabel, ledgerAmount } from '@/utils/creditLedger'
import { formatBrowserLocalDateTime } from '@/utils/userTime'

export default {
  name: 'UserCreditLedger',
  props: {
    user: { type: Object, required: true },
    wrapClass: { type: String, required: true }
  },
  data () {
    return {
      views: ['spending', 'raw'],
      view: 'spending',
      items: [],
      page: 1,
      pageSize: 10,
      total: 0,
      loading: false,
      failed: false,
      requestId: 0
    }
  },
  created () {
    this.load(this.view, 1)
  },
  beforeDestroy () {
    this.requestId++
  },
  methods: {
    amount (value) {
      return ledgerAmount(value, this.$i18n.locale)
    },
    label (action) {
      return creditActionLabel(action, key => this.$t(key))
    },
    feature (name) {
      const keys = {
        backtest: 'backtest-center.tabs.strategy',
        ai_analysis: 'fastAnalysis.aiAnalysis',
        ai_review: 'trading-bot.tab.aiReview',
        fast_analysis: 'fastAnalysis.aiAnalysis',
        ai_tokens: 'aiToken.title',
        ai_task: 'adminLedger.aiTask',
        ai_code_gen: 'dashboard.indicator.editor.aiGenerateBtn',
        ai_decision_filter: 'aiDecisionFilter.title',
        ai_copilot_chat: 'aiAssetAnalysis.copilot.chatSession',
        copilot_research: 'menu.dashboard.aiAssetAnalysis',
        '/api/portfolio/overview': 'menu.dashboard.portfolio',
        '/api/ai/chat/message': 'aiAssetAnalysis.copilot.chatSession',
        '/api/ai/chat/message/stream': 'aiAssetAnalysis.copilot.chatSession',
        '/api/ai/agent/intent': 'adminLedger.intent'
      }
      if (name === 'asset_paper_daily' || name === 'asset_live_daily') {
        return [this.$t('assetHome.dailyEntry'), this.$t(name === 'asset_paper_daily' ? 'assetHome.paper' : 'assetHome.live')].join(' · ')
      }
      return Object.hasOwn(keys, name) ? this.$t(keys[name]) : name
    },
    formatTime (value) {
      return formatBrowserLocalDateTime(value, { fallback: '—', withSeconds: true, locale: this.$i18n.locale })
    },
    async load (view, page) {
      const id = ++this.requestId
      this.view = view
      this.page = page
      this.items = []
      this.total = 0
      this.loading = true
      this.failed = false
      try {
        const response = await getUserCreditsLog({ user_id: this.user.id, page, page_size: this.pageSize, view })
        if (id !== this.requestId) return
        const data = response.data
        if (response.code !== 1 || !data || !Array.isArray(data.items)) throw new Error('credits_log_unavailable')
        // Older servers ignore view and return raw reservations, never settled charges.
        if (view === 'spending' && data.view !== view) {
          this.view = 'raw'
          this.views = ['raw']
        }
        this.items = data.items
        this.total = Number(data.total)
        this.page = Number(data.page) || page
      } catch (_) {
        if (id === this.requestId) this.failed = true
      } finally {
        if (id === this.requestId) this.loading = false
      }
    }
  }
}
</script>

<style lang="less">
.user-ledger-modal {
  .ant-modal-body { padding-top: 16px; }
  .ledger-toolbar, .ledger-footer, .ledger-views {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
  }
  .ledger-toolbar, .ledger-footer { justify-content: space-between; }
  .ledger-views {
    gap: 4px;
    padding: 3px;
    background: var(--credits-surface);
    border-radius: 8px;
    button {
      padding: 6px 12px;
      border: 0;
      border-radius: 6px;
      color: var(--credits-secondary);
      background: transparent;
      cursor: pointer;
      font-size: 13px;
      &[aria-pressed="true"] {
        background: var(--credits-panel);
        color: var(--primary-color, #1890ff);
        box-shadow: 0 0 0 1px var(--credits-border);
        font-weight: 600;
      }
    }
  }
  .ledger-hint, .ledger-note, .ledger-time, .ledger-footer, .ledger-balance, details {
    color: var(--credits-secondary);
    font-size: 12px;
  }
  .ledger-hint { margin: 12px 0 0; }
  .ledger-balance strong { margin-inline-start: 6px; font-size: 18px; color: var(--credits-text); }
  .ledger-state { display: grid; place-content: center; min-height: 200px; text-align: center; }
  .ledger-entries {
    margin-top: 16px;
    max-height: ~"min(55vh, 560px)";
    overflow: auto;
    overscroll-behavior: contain;
    border-block: 1px solid var(--credits-border);
    font-variant-numeric: tabular-nums;
    table { width: 100%; table-layout: fixed; font-size: 13px; }
    td, th { padding: 12px; text-align: start; overflow-wrap: anywhere; }
    th { position: sticky; top: 0; color: var(--credits-secondary); font-size: 12px; background: var(--credits-surface); z-index: 1; }
    th:first-child { width: 164px; }
    tr + tr td { border-top: 1px solid var(--credits-border); }
    .ledger-number { width: 18%; text-align: end; }
    .ledger-change { font-weight: 600; }
    .ledger-after span { display: none; }
    .credit { color: var(--qd-positive, #00875a); }
    .debit { color: var(--qd-negative, #d43841); }
    .ledger-feature { margin-inline-start: 8px; font-size: 12px; }
    .ledger-note, details { margin-top: 4px; }
    summary { cursor: pointer; width: fit-content; }
    code { color: inherit; }
  }
  &.user-manage-modal-dark {
    .credit { color: #5aca91; }
    .debit { color: #ff8585; }
  }
  .ledger-footer { margin-top: 16px; }
  @media (max-width: 660px) {
    .ledger-entries {
      table, tbody { display: block; }
      thead { display: none; }
      tr { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px; padding: 12px 0; }
      tr + tr { border-top: 1px solid var(--credits-border); }
      td, tr + tr td { border: none; padding: 0; }
      .ledger-time, .ledger-after { grid-column: span 2; }
      .ledger-number { width: auto; }
      .ledger-after { font-size: 12px; color: var(--credits-secondary); }
      .ledger-after span { display: inline; }
    }
  }
}
</style>
