<template>
  <section class="investment-history" :aria-busy="busy">
    <header class="history-top">
      <div v-if="receipts" class="history-totals">
        <div><small>{{ $t('runTools.spentCredits') }}</small><strong>{{ result ? number(result.credits) : '—' }}</strong></div>
        <div><small>{{ $t('runTools.modelCalls') }}</small><strong>{{ result ? number(result.calls) : '—' }}</strong></div>
        <div v-if="result && Number(result.failedCredits) > 0"><small>{{ $t('runTools.failedCredits') }}</small><strong>{{ number(result.failedCredits) }}</strong></div>
        <div v-if="result && result.pending"><small>{{ $t('runTools.unsettled') }}</small><strong>{{ result.pending }}</strong></div>
      </div>
      <strong v-else>{{ $t('runTools.planHistory') }} <small v-if="result">· {{ result.count }}</small></strong>
      <button type="button" :disabled="busy" @click="load(requestedPage)">{{ t(error ? 'retry' : 'reloadHistory') }}</button>
    </header>
    <p class="history-note">{{ t(receipts ? 'chargeNote' : 'decisionHint') }}</p>
    <HistoryList
      :key="strategyId + ':' + view"
      :rows="result ? result.items : []"
      :credits="receipts"
      :total="result ? (receipts ? result.calls : result.count) : 0"
      :page="result ? result.page : 1"
      :busy="busy"
      :error="error"
      @request="requestHistory"
    >
      <template #charges>
        <article v-for="item in result ? result.items : []" :key="item.seq" class="history-charge">
          <div>
            <strong>{{ stage(item.stage) }}</strong>
            <small><time>{{ date(item.at) }}</time> · {{ $t('runTools.reviewId') }} <bdi>#{{ item.ref }}</bdi></small>
          </div>
          <div><bdi>{{ item.model }}</bdi><small v-if="item.tokens != null">{{ $t('runTools.tokenCount') }} · {{ number(item.tokens) }}</small></div>
          <strong class="charge-value">{{ charge(item) }}<small v-if="item.state === 'settled'">{{ $t('runTools.callCost') }}</small></strong>
        </article>
      </template>
      <template #summary="{ entry: item }">
        <span class="history-top plan-title">
          <strong>{{ action(item) }} · {{ trigger(item.trigger) }}</strong>
          <small><time>{{ date(item.at) }}</time> · {{ $t('runTools.reviewId') }} <bdi>#{{ item.ref }}</bdi></small>
        </span>
      </template>
      <template #details="{ entry: item }">
        <div class="history-plan">
          <p v-if="issueText(item)" class="history-reason">{{ issueText(item) }}</p>
          <p v-else-if="item.state === 'failed' && !item.outlook" class="history-reason">{{ $t('runTools.historyNoReason') }}</p>
          <p v-if="item.outlook">{{ item.outlook }}</p>
          <div v-if="item.assessment && item.assessment.lesson" class="history-reason">
            <strong>{{ $t('runTools.selfReview') }}</strong> · <bdi v-if="item.assessment.verdict">{{ t('assessment_' + item.assessment.verdict) }}</bdi> · {{ item.assessment.test }} → {{ item.assessment.lesson }}
          </div>
          <InvestmentLearning :item="item" />
          <InvestmentAudit :item="item" />
          <div v-if="item.targets.length" class="history-targets">
            <small>{{ $t('runTools.proposalLabel') }}</small>
            <bdi v-for="target in item.targets" :key="target[0]">{{ target[0] }} → {{ number(target[1]) }}%</bdi>
          </div>
          <div v-for="(order, n) in item.execution" :key="'order-' + n" class="history-reason">
            <bdi>{{ order.symbol }}</bdi> · <strong>{{ executionText(order) }}</strong>
            <bdi v-if="order.filled > 0"> · {{ number(order.filled) }} × {{ number(order.price) }}</bdi>
            <span v-if="order.delay_seconds"> · {{ t('orderDelayed') }} {{ Math.floor(order.delay_seconds / 60) }} {{ t('min') }}</span>
          </div>
          <details v-if="item.rationale && item.rationale.length" class="history-reasons" :open="item.rationale.length <= 5">
            <summary>{{ $t('runTools.assetReasons') }} · {{ item.rationale.length }}</summary>
            <div v-for="(row, i) in item.rationale" :key="i" class="history-reason"><bdi>{{ row[0] }}</bdi> · {{ row[1] }}</div>
          </details>
          <div v-if="item.lotSkipped && item.lotSkipped.length" class="history-reason">
            {{ t('review_lotDeferred') }} · <bdi>{{ item.lotSkipped.join(', ') }}</bdi>
          </div>
          <div v-if="priceAlerts(item).length" class="history-targets">
            <small>{{ t('review_wakeLevels') }} · {{ $t('runTools.reviewAlertsOnly') }}</small>
            <bdi v-for="alert in priceAlerts(item)" :key="alert" dir="ltr">{{ alert }}</bdi>
          </div>
          <small v-if="item.minutes">{{ t('manager_review') }} · {{ item.minutes }} {{ $t('runTools.min') }}</small>
        </div>
      </template>
    </HistoryList>
  </section>
</template>

<script>
import InvestmentAudit from './InvestmentAudit.vue'
import InvestmentLearning from './InvestmentLearning.vue'
import HistoryList from './HistoryList.vue'
import { callRun } from './client'

export default {
  name: 'InvestmentHistory',
  components: { HistoryList, InvestmentAudit, InvestmentLearning },
  props: {
    strategyId: { type: [Number, String], required: true },
    view: { type: String, required: true }
  },
  data () {
    return { result: null, error: false, busy: false, requestNo: 0, timer: null, requestedPage: 1, query: '', filterAction: '' }
  },
  computed: {
    receipts () { return this.view === 'credits' },
    locale () { return this.$i18n && this.$i18n.locale }
  },
  watch: {
    strategyId: 'reset',
    view: 'reset'
  },
  mounted () { this.load(1) },
  beforeDestroy () { this.requestNo++; clearTimeout(this.timer) },
  methods: {
    t (key) { return this.$t('runTools.' + key) },
    number (n) { return Number(n).toLocaleString(this.locale, { maximumFractionDigits: 6 }) },
    date (at) { return new Date(at).toLocaleString(this.locale, { hourCycle: 'h23' }) },
    charge (row) {
      if (['unknown', 'running'].includes(row.state)) return this.$t('runTools.unsettled')
      return row.state === 'settled' ? this.number(row.credits) : this.$t('runTools.noCharge')
    },
    stage (stage) {
      if (stage === 'screen') return this.$t('runTools.screenStage')
      if (stage === 'screen2') return this.$t('runTools.screenStage') + ' · 2'
      return this.$t('runTools.allocationStage') + (/^allocate[23]$/.test(stage) ? ' · ' + stage.slice(-1) : '')
    },
    trigger (key) {
      if (['market_event', 'order_update', 'research_ready'].includes(key)) return this.t(key)
      if (key === 'retry') return this.$t('runTools.retryReview')
      return this.t(['initial', 'positions_changed', 'price_move', 'equity_move', 'universe_changed', 'manager_review'].includes(key) ? key : 'review')
    },
    executionText (order) {
      if (order.status === 'deferred') {
        if (order.reason === 'below_board_lot') return this.t('review_lotDeferred')
        const reasons = ['no_live_quote', 'removed_from_pool', 'direction_changed', 'review_price_changed', 'insufficient_cash', 'position_cap', 'lotUnavailable', 'identityConflict', 'tradeFloor', 'feeReserve', 'insufficient_history']
        return this.t(reasons.includes(order.reason) ? 'deferred_' + order.reason : 'notSubmitted')
      }
      if (order.reason === 'authorization') return this.t('review_authorization')
      if (order.status === 'notSubmitted') {
        const causes = [
          'localCheck', 'invalidated', 'noIntent', 'minNotional', 'reductionsOnly', 'inactive',
          'marketClosed', 'direction', 'lotUnavailable', 'lotChanged', 'budget', 'inflight',
          'circuit', 'exitCooldown', 'entryBlocked', 'queueUnavailable', 'lotSize'
        ]
        if (causes.includes(order.reason)) return this.t('notSubmitted') + ' · ' + this.t('reject_' + order.reason)
      }
      if (order.reason === 'lotSize') return this.t('review_lotSize')
      if (['rateLimit', 'ownership'].includes(order.reason)) return this.t(order.reason)
      if (order.status === 'notSubmitted') return this.t('notSubmitted')
      if (['cancelled', 'canceled', 'expired'].includes(order.status)) return this.t('orderCancelled')
      if (order.reason === 'rejected') return this.t('rejected')
      return this.t(order.status === 'filled' ? 'orderFilled' : 'awaitingFill')
    },
    issueText (item) {
      if (item.issue === 'authorization') return this.t('review_authorization')
      const issues = ['outputLimit', 'lotSize', 'scope', 'budget', 'inputLimit', 'meter', 'provider', 'modelRateLimit', 'timeout', 'invalidPlan']
      return item.state === 'failed' && issues.includes(item.issue) ? this.t('review_' + item.issue) : ''
    },
    priceAlerts (item) {
      if (item.state === 'discarded' || item.state === 'failed') return []
      const system = (item.audit && item.audit.systemWatch) || []
      const alerts = Object.entries(item.watch || {}).map(([key, value]) => {
        const source = system.includes(key) ? this.$t('runTools.systemAlert') + ' · ' : ''
        return source + key + ' ±' + this.number(value) + '%'
      })
      for (const [key, levels] of Object.entries(item.levels || {})) {
        if (levels.above) alerts.push(key + ' ≥ ' + this.number(levels.above))
        if (levels.below) alerts.push(key + ' ≤ ' + this.number(levels.below))
      }
      return alerts
    },
    action (item) {
      if (item.insufficient) return this.$t('runTools.noCredits')
      if (item.state === 'discarded') return this.$t('runTools.expiredPlan')
      if (item.action === 'hold' && ((item.lotSkipped && item.lotSkipped.length) ||
        (item.execution || []).some(order => order.status === 'deferred'))) return this.$t('runTools.notSubmitted')
      return this.t(['hold', 'rebalance', 'exit'].includes(item.action) ? item.action : 'planFailed')
    },
    schedule () {
      this.timer = setTimeout(() => {
        if (document.hidden) return this.schedule()
        return this.load(1, true)
      }, 60000)
    },
    requestHistory ({ page, query, action, typing }) {
      this.query = query
      this.filterAction = action
      if (!typing) return this.load(page)
      clearTimeout(this.timer)
      this.requestNo++
      this.busy = true
      this.error = false
      this.timer = setTimeout(() => this.load(page), 300)
    },
    reset () {
      this.query = ''
      this.filterAction = ''
      this.result = null
      return this.load(1)
    },
    async load (page, background = false) {
      clearTimeout(this.timer)
      this.requestedPage = page
      const id = ++this.requestNo
      this.busy = true
      this.error = false
      try {
        let url = 'strategies/' + Number(this.strategyId) + '/ai-usage?view=' + this.view + '&page=' + page
        if (!this.receipts && this.query) url += '&q=' + encodeURIComponent(this.query)
        if (!this.receipts && this.filterAction) url += '&action=' + encodeURIComponent(this.filterAction)
        const data = await callRun(url)
        if (id === this.requestNo) this.result = data
      } catch {
        if (id === this.requestNo) {
          this.error = true
          if (!background) this.result = null
        }
      } finally {
        if (id === this.requestNo) {
          this.busy = false
          if (page === 1) this.schedule()
        }
      }
    }
  }
}
</script>

<style scoped>
.investment-history {
  --heading: var(--qd-heading);
  --muted: var(--qd-text-secondary);
  --rule: var(--qd-border);
  --chip: var(--qd-surface-subtle);
  color: var(--qd-text);
  background: var(--qd-surface);
  padding: 20px;
  border: 1px solid var(--rule);
  border-radius: 14px;
  font-size: 14px;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.investment-history strong { font-weight: 600; color: var(--heading); }
.investment-history small, .history-note, .history-reason { color: var(--muted); font-size: 13px; }
.history-top, .history-totals, .history-targets { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; }
.history-top { justify-content: space-between; }
.history-totals { column-gap: 32px; }
.history-totals strong { display: block; font-size: 22px; }
.history-note { margin: 10px 0 16px; }
.plan-title { flex: 1; min-width: 0; gap: 4px 12px; }
.history-charge { padding: 16px 0; border-top: 1px solid var(--rule); line-height: 1.65; }
.history-charge { display: grid; gap: 8px; grid-template-columns: 1.2fr 1fr minmax(96px, auto); align-items: center; }
.history-charge small { display: block; }
.charge-value { text-align: end; font-size: 16px; }
.history-plan p, .history-reason, .history-plan > small { display: block; margin: 8px 0 0; }
.history-reasons summary { cursor: pointer; padding: 10px 0; color: var(--heading); font-weight: 600; }
.history-reasons .history-reason { white-space: pre-wrap; overflow-wrap: anywhere; }
.history-targets { margin-top: 8px; gap: 6px; }
.history-targets bdi { font-size: 13px; font-weight: 600; padding: 3px 8px; background: var(--chip); border-radius: 6px; }
.investment-history button { font: inherit; font-size: 13px; padding: 6px 12px; cursor: pointer; background: transparent; border: 1px solid var(--rule); color: var(--heading); border-radius: 8px; }
.investment-history button:hover { background: var(--chip); }
.investment-history button:disabled { opacity: .5; cursor: default; }
@media (max-width: 640px) {
  .investment-history { padding: 14px; }
  .history-totals { column-gap: 16px; }
  .history-totals strong { font-size: 18px; }
  .history-charge { grid-template-columns: 1fr auto; gap: 4px; }
  .history-charge > div:nth-child(2) { grid-column: 1 / -1; font-size: 13px; }
  .history-charge > div:nth-child(2) small { display: inline; margin-inline-start: 8px; }
  .charge-value { grid-area: 1 / 2; }
}
</style>
