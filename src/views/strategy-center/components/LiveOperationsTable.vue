<template>
  <section
    class="operations-workspace"
    :class="{ 'theme-dark': dark, 'is-empty': !loading && strategies.length === 0 }"
  >
    <a-alert v-if="loadError" type="warning" show-icon :message="$t('globalMarket.refreshError')" />

    <div v-if="!loading && strategies.length === 0" class="workspace-empty">
      <div class="workspace-empty__content">
        <span class="workspace-empty__icon" aria-hidden="true"><a-icon type="fund" /></span>
        <h2>{{ $t('strategyCenter.console.emptyTitle') }}</h2>
        <p>{{ $t('strategyCenter.console.emptyDescription') }}</p>
        <div class="workspace-empty__choices" :class="{ 'workspace-empty__choices--single': !marketplaceEnabled }">
          <button class="run-start-card run-start-card--primary" type="button" @click="$emit('open-workspace')">
            <span class="run-start-card__icon"><a-icon type="play-circle" /></span>
            <span class="run-start-card__copy">
              <strong>{{ $t('strategyOnboarding.useExisting') }}</strong>
              <small>{{ $t('strategyOnboarding.useExistingDescription') }}</small>
            </span>
            <a-icon type="arrow-right" class="run-start-card__arrow" />
          </button>
          <router-link v-if="marketplaceEnabled" class="run-start-card" :to="{ path: '/indicator-community', query: { asset_type: 'script_template' } }">
            <span class="run-start-card__icon"><a-icon type="shop" /></span>
            <span class="run-start-card__copy">
              <strong>{{ $t('strategyOnboarding.marketTitle') }}</strong>
              <small>{{ $t('strategyOnboarding.marketDescription') }}</small>
            </span>
            <a-icon type="arrow-right" class="run-start-card__arrow" />
          </router-link>
        </div>
        <ol class="workspace-empty__steps">
          <li><span class="workspace-empty__number" aria-hidden="true">1</span>{{ $t('trading-assistant.form.scriptSource') }}</li>
          <li><span class="workspace-empty__number" aria-hidden="true">2</span>{{ $t('trading-assistant.form.executionMode') }}</li>
          <li><span class="workspace-empty__number" aria-hidden="true">3</span>{{ $t('strategyCenter.console.runtimeStatus') }}</li>
        </ol>
      </div>
    </div>

    <template v-else>
      <aside class="strategy-master">
        <div class="master-command-bar">
          <span class="master-health" :class="{ 'is-warning': loadError }">
            <i></i>
            <span>{{ loadError ? $t('strategyCenter.console.systemDegraded') : $t('strategyCenter.console.systemHealthy') }}</span>
            <small v-if="refreshedAt">{{ formatTime(refreshedAt) }}</small>
          </span>
          <div class="master-actions">
            <a-button type="primary" size="small" icon="plus" @click="$emit('open-workspace')">{{ $t('strategyCenter.stats.createLive') }}</a-button>
            <a-button
              size="small"
              icon="reload"
              :aria-label="$t('common.refresh')"
              :title="$t('common.refresh')"
              :loading="loading"
              @click="$emit('refresh')"
            />
          </div>
        </div>
        <nav class="master-tabs" :aria-label="$t('strategyCenter.console.filterLabel')">
          <button
            v-for="tab in statusTabs"
            :key="tab.key"
            type="button"
            :class="{ active: statusTab === tab.key }"
            :aria-pressed="statusTab === tab.key"
            @click="statusTab = tab.key"
          >
            <span class="master-tab__label">{{ tab.label }}</span>
            <b class="master-tab__count">{{ tab.count }}</b>
          </button>
        </nav>
        <a-input-search
          v-model="keyword"
          allow-clear
          class="master-search"
          :placeholder="$t('strategyCenter.console.searchPlaceholder')"
        />

        <div class="master-columns">
          <span>{{ $t('strategyCenter.console.strategyAndSymbol') }}</span>
          <span>{{ $t('systemOverview.colStatus') }}</span>
          <span>{{ $t('strategyCenter.console.strategyTotalPnl') }}</span>
        </div>

        <div class="strategy-list" :class="{ 'is-loading': loading }">
          <button
            v-for="strategy in paginatedStrategies"
            :key="strategy.id"
            type="button"
            class="strategy-row"
            :class="{ selected: selectedId === strategy.id, attention: needsAttention(strategy) }"
            :aria-pressed="selectedId === strategy.id"
            @click="selectStrategy(strategy)"
          >
            <span class="row-main">
              <strong :title="strategy.strategy_name">{{ strategy.strategy_name || '-' }}</strong>
              <small>{{ strategyTargetLabel(strategy) || '-' }}<template v-if="timeframe(strategy)"> · {{ timeframe(strategy) }}</template><template v-if="liveExchangeName(strategy)"> · {{ liveExchangeName(strategy) }}</template></small>
            </span>
            <span class="row-status">
              <i :class="statusClass(strategy)"></i>{{ statusLabel(strategy) }}
              <em :class="executionMode(strategy)">{{ executionLabel(strategy) }}</em>
            </span>
            <span class="row-pnl" :class="pnlClass(strategyTotalPnl(strategy))">
              <strong>{{ formatPnl(strategyTotalPnl(strategy)) }}</strong>
              <small>{{ formatPnlPercent(strategyTotalReturn(strategy)) }}</small>
            </span>
          </button>
          <div v-if="!loading && filteredStrategies.length === 0" class="list-empty">
            <a-icon type="inbox" />
            <span>{{ $t('strategyCenter.console.noMatches') }}</span>
            <a-button v-if="statusTab !== 'all'" type="link" size="small" @click="statusTab = 'all'">
              {{ $t('systemOverview.filterAll') }}
            </a-button>
          </div>
        </div>
        <footer class="master-footer">
          <span>{{ $t('strategyCenter.console.strategyCount', { count: filteredStrategies.length }) }}</span>
          <a-pagination
            v-if="filteredStrategies.length > pageSize"
            simple
            :current="currentPage"
            :page-size="pageSize"
            :total="filteredStrategies.length"
            @change="handlePageChange"
          />
        </footer>
      </aside>

      <main v-if="selectedStrategy" class="strategy-detail">
        <header class="detail-header">
          <div>
            <div class="detail-title-line">
              <h2>{{ selectedStrategy.strategy_name || '-' }}</h2>
              <span v-if="(selectedStrategy.trading_config || {}).ai_investment" class="detail-symbol">{{ $t('runTools.ai') }} · {{ selectedStrategy.trading_config.ai_investment.model }} · {{ $t('runTools.' + selectedStrategy.trading_config.ai_investment.frequency) }}</span>
              <span class="detail-symbol">{{ strategyTargetLabel(selectedStrategy) }}</span>
              <span v-if="isPortfolioStrategy" class="portfolio-pill">
                <a-icon type="pie-chart" />{{ $t('strategyV2.portfolio') }}
              </span>
              <span class="status-pill" :class="statusClass(selectedStrategy)">{{ statusLabel(selectedStrategy) }}</span>
              <span class="execution-pill" :class="executionMode(selectedStrategy)">{{ executionLabel(selectedStrategy) }}</span>
              <span v-if="liveExchangeName(selectedStrategy)" class="exchange-pill">
                <a-icon type="bank" />{{ liveExchangeName(selectedStrategy) }}
              </span>
            </div>
            <p>
              <span>{{ $t('strategyCenter.console.startedAt') }} · {{ formatTime(health(selectedStrategy).started_at || selectedStrategy.started_at || selectedStrategy.created_at) }}</span>
              <span>{{ $t('liveMonitor.heartbeat') }} · {{ formatTime(lastActivity(selectedStrategy)) }}</span>
            </p>
          </div>
          <div :key="selectedStrategy.id" class="detail-actions">
            <run-share :key="selectedStrategy.id" :strategy-id="selectedStrategy.id" :dark="dark" :ai="!!(selectedStrategy.trading_config || {}).ai_investment" />
            <a-button
              v-if="!isRunning(selectedStrategy) && !isStopping(selectedStrategy)"
              type="primary"
              icon="caret-right"
              :loading="controlLoadingId === selectedStrategy.id"
              @click="$emit('start', selectedStrategy)"
            >{{ $t('trading-assistant.startStrategy') }}</a-button>
            <a-popconfirm
              v-if="hasRetainedVirtualPosition"
              :title="$t('strategyCenter.console.settleVirtualPositionsConfirm')"
              :ok-text="$t('strategyCenter.console.settleVirtualPositions')"
              :cancel-text="$t('common.cancel')"
              :overlay-class-name="popconfirmClass"
              ok-type="danger"
              @confirm="$emit('stop', selectedStrategy, { closePositions: true })"
            >
              <a-button icon="stop" type="danger" ghost :loading="controlLoadingId === selectedStrategy.id">
                {{ $t('strategyCenter.console.settleVirtualPositions') }}
              </a-button>
            </a-popconfirm>
            <a-button v-if="isStopping(selectedStrategy)" disabled loading>{{ $t('liveMonitor.stopping') }}</a-button>
            <div v-else-if="isRunning(selectedStrategy)" class="pause-actions">
              <a-popconfirm
                :title="$t('strategyCenter.console.pauseConfirm')"
                :ok-text="$t('strategyCenter.console.pauseOnly')"
                :cancel-text="$t('common.cancel')"
                :overlay-class-name="popconfirmClass"
                @confirm="$emit('stop', selectedStrategy, { closePositions: false })"
              >
                <a-button icon="pause" :loading="controlLoadingId === selectedStrategy.id">
                  {{ $t('strategyCenter.console.pauseOnly') }}
                </a-button>
              </a-popconfirm>
              <a-popconfirm
                :title="isLiveFinancial ? $t('strategyCenter.console.stopAndCloseConfirm') : $t('strategyCenter.console.confirmVirtualSettlement')"
                :ok-text="$t('strategyCenter.console.stopAndClose')"
                :cancel-text="$t('common.cancel')"
                :overlay-class-name="popconfirmClass"
                ok-type="danger"
                @confirm="$emit('stop', selectedStrategy, { closePositions: true })"
              >
                <a-button icon="stop" type="danger" ghost :loading="controlLoadingId === selectedStrategy.id">
                  {{ $t('strategyCenter.console.stopAndClose') }}
                </a-button>
              </a-popconfirm>
            </div>
            <a-button v-if="!(selectedStrategy.trading_config || {}).ai_investment" icon="edit" :disabled="isRunning(selectedStrategy) || isStopping(selectedStrategy)" @click="$emit('edit', selectedStrategy)">{{ $t('trading-assistant.editStrategy') }}</a-button>
            <a-button
              class="delete-strategy-button"
              icon="delete"
              aria-haspopup="dialog"
              :disabled="!canDeleteStrategy"
              :loading="controlLoadingId === selectedStrategy.id"
              @click="deleteTargetId = selectedStrategy.id"
            >{{ $t('trading-assistant.deleteStrategy') }}</a-button>
          </div>
          <div class="runtime-status-bar" :aria-label="$t('strategyCenter.console.runtimeStatus')">
            <span>
              {{ $t('liveMonitor.health') }}
              <strong :class="healthClass(selectedStrategy)">{{ healthLabel(selectedStrategy) }}</strong>
            </span>
            <span>
              {{ $t('strategyCenter.console.latency') }}
              <strong>{{ runtimeLatency(selectedStrategy) }} ms</strong>
            </span>
            <span>
              {{ pendingWorkLabel(selectedStrategy) }}
              <strong>{{ health(selectedStrategy).pending_orders || 0 }}</strong>
            </span>
            <span v-if="needsAttention(selectedStrategy)" class="runtime-attention-reason">
              <a-icon type="info-circle" />
              {{ attentionReasonLabel(selectedStrategy) }}
            </span>
            <span v-else-if="stoppedReasonLabel(selectedStrategy)" class="runtime-stop-reason">
              <a-icon type="stop" />
              {{ stoppedReasonLabel(selectedStrategy) }}
            </span>
          </div>
        </header>

        <investment-health v-if="isAiInvestment" :report="health(selectedStrategy).investment" />
        <investment-settings
          v-if="(selectedStrategy.trading_config || {}).ai_investment"
          :key="selectedStrategy.id"
          :config="selectedStrategy.trading_config.ai_investment" />
        <section class="metric-section financial-metrics">
          <div class="metric-section-head">
            <h3>
              <a-icon type="wallet" aria-hidden="true" />{{ $t('strategyCenter.console.financialOverview') }}
              <span class="metric-unit">{{ financialMetricSuffix }}</span>
            </h3>
            <span>{{ financialMetricContext }}</span>
          </div>
          <div class="financial-strip">
            <div>
              <span>{{ $t('strategyCenter.console.strategyCapital') }}</span>
              <strong>{{ formatLiveMoney(performanceSummary.capital) }}</strong>
            </div>
            <div class="primary-financial-card">
              <span>{{ $t('strategyCenter.console.currentEquity') }}</span>
              <strong>{{ formatLiveMoney(performanceSummary.latestEquity) }}</strong>
            </div>
            <div>
              <span>{{ $t('strategyCenter.console.cumulativeNetPnl') }}</span>
              <strong :class="hasFinancialLedger ? pnlClass(performanceSummary.netPnl) : ''">{{ formatLiveMoney(performanceSummary.netPnl, true) }}</strong>
            </div>
            <div>
              <span :title="$t('strategyCenter.console.currentExposureHint')">{{ $t('strategyCenter.console.currentExposure') }}</span>
              <strong>{{ formatLiveMoney(performanceSummary.grossExposure) }}</strong>
            </div>
            <div v-if="isPortfolioStrategy">
              <span>{{ $t('strategyCenter.console.currentPositions') }}</span>
              <strong>{{ positionSummary.count ?? '—' }}</strong>
              <small>{{ $t('strategyV2.portfolio') }}</small>
            </div>
            <div v-else>
              <span>{{ $t('strategyCenter.console.leverage') }}</span>
              <strong>{{ leverageDisplay }}</strong>
              <small v-if="isLiveFinancial">{{ leverageMarketLabel }}</small>
            </div>
          </div>
        </section>

        <section class="metric-section performance-metrics">
          <div class="metric-section-head">
            <h3><a-icon type="line-chart" aria-hidden="true" />{{ $t('strategyCenter.console.performanceOverview') }}</h3>
            <span>{{ $t('strategyCenter.console.realtimeData') }}</span>
          </div>
          <div class="performance-strip">
            <div>
              <span>{{ $t('strategyCenter.console.todayPnl') }}</span>
              <strong :class="hasFinancialLedger ? pnlClass(strategyPnl(selectedStrategy)) : ''">{{ formatLivePnl(strategyPnl(selectedStrategy)) }}</strong>
              <small
                v-if="hasFinancialLedger && selectedStrategy.today_pnl_estimated"
                :title="$t('strategyCenter.console.todayPnlEstimatedHint')"
              >{{ $t('strategyCenter.console.todayPnlEstimated') }}</small>
            </div>
            <div>
              <span>{{ $t('trading-assistant.performance.totalReturn') }}</span>
              <strong :class="hasFinancialLedger ? pnlClass(performanceSummary.totalReturn) : ''">{{ formatLivePercent(performanceSummary.totalReturn) }}</strong>
            </div>
            <div>
              <span>{{ $t('trading-assistant.performance.maxDrawdown') }}</span>
              <strong class="drawdown-value">{{ performanceSummary.maxDrawdown == null ? '—' : formatLivePercent(Math.abs(performanceSummary.maxDrawdown), false) }}</strong>
            </div>
            <div>
              <span>{{ $t('trading-assistant.performance.winRate') }}</span>
              <strong>{{ performanceSummary.completedTrades > 0 ? formatLivePercent(performanceSummary.winRate, false) : '—' }}</strong>
              <small v-if="hasFinancialLedger && performanceSummary.completedTrades">
                {{ $t('strategyCenter.console.winRateSample', { wins: performanceSummary.wins, total: performanceSummary.completedTrades }) }}
              </small>
            </div>
            <div>
              <span>{{ $t('strategyCenter.console.completedTrades') }}</span>
              <strong>{{ hasFinancialLedger && performanceSummary.completedTrades != null ? performanceSummary.completedTrades : '—' }}</strong>
            </div>
          </div>
        </section>

        <a-tabs v-model="detailTab" class="runtime-tabs" :animated="false">
          <a-tab-pane v-if="isGridStrategy" key="grid-orders" :tab="gridOrdersTabLabel">
            <grid-resting-orders
              v-if="detailTab === 'grid-orders'"
              :strategy-id="Number(selectedStrategy.id)"
              :is-dark="dark"
            />
          </a-tab-pane>
          <a-tab-pane key="overview" :tab="$t('strategyCenter.tabs.overview')">
            <section class="equity-panel panel-section overview-equity-panel">
              <div class="section-head">
                <h3><a-icon type="area-chart" aria-hidden="true" />{{ $t('strategyCenter.console.equityCurve') }}</h3>
                <span v-if="curveFailed" role="alert">{{ $t('globalMarket.refreshError') }}</span>
                <span v-else-if="curveReady && curve.length">{{ $t('strategyCenter.console.realtimeData') }}</span>
              </div>
              <div v-show="hasEquitySeries" ref="equityChart" class="equity-chart"></div>
              <div v-if="!hasEquitySeries" class="section-empty">
                <a-spin v-if="!curveReady" size="small" />
                <template v-else-if="singleEquityPoint">
                  <span>{{ $t('strategyCenter.console.currentEquity') }}</span>
                  <strong>{{ formatLiveMoney(singleEquityPoint.value) }} {{ financialMetricSuffix }}</strong>
                  <time v-if="singleEquityPoint.at">{{ formatTime(singleEquityPoint.at) }}</time>
                </template>
                <template v-else>
                  <a-icon type="line-chart" />
                  <span>{{ $t('strategyCenter.console.noEquityData') }}</span>
                </template>
              </div>
            </section>
            <section class="positions-panel panel-section overview-positions-panel">
              <div class="section-head">
                <h3><a-icon type="container" aria-hidden="true" />{{ $t('strategyCenter.console.currentPositions') }}</h3>
                <span v-if="positionSummary.count != null">{{ $t('strategyCenter.console.realtimeData') }}</span>
              </div>
              <position-records
                v-if="isOverviewActive"
                compact
                :strategy-id="Number(selectedStrategy.id)"
                :execution-mode="executionMode(selectedStrategy)"
                :market-type="tradingConfig(selectedStrategy).market_type || 'swap'"
                :leverage="tradingConfig(selectedStrategy).leverage || 1"
                :portfolio="isPortfolioStrategy"
                :ai-investment="isAiInvestment"
                :strategy-equity="performanceSummary.latestEquity"
                :currency="financialCurrency"
                :is-dark="dark"
                @summary-change="positionSummary = $event"
                @ownership-reconciled="$emit('ownership-reconciled')"
              />
            </section>
          </a-tab-pane>
          <a-tab-pane key="trades" :tab="$t('trading-assistant.tabs.tradingRecords')">
            <trading-records
              v-if="detailTab === 'trades'"
              :strategy-id="Number(selectedStrategy.id)"
              :is-dark="dark"
              :bot-type="selectedStrategy.bot_type || ''"
              :portfolio="isPortfolioStrategy"
            />
          </a-tab-pane>
          <a-tab-pane v-if="aiDecisionFilterEnabled" key="ai-decisions" :tab="$t('aiDecisionFilter.tab')">
            <ai-decision-records
              v-if="detailTab === 'ai-decisions'"
              :strategy-id="Number(selectedStrategy.id)"
              :is-dark="dark"
            />
          </a-tab-pane>
          <a-tab-pane key="logs" :tab="$t('trading-assistant.tabs.logs')">
            <strategy-logs v-if="detailTab === 'logs'" :strategy-id="Number(selectedStrategy.id)" :is-dark="dark" />
          </a-tab-pane>
          <a-tab-pane v-if="isAiInvestment" key="investment-decisions" :tab="$t('runTools.planHistory')">
            <investment-history v-if="detailTab === 'investment-decisions'" :key="selectedStrategy.id" :strategy-id="selectedStrategy.id" view="decisions" />
          </a-tab-pane>
          <a-tab-pane v-if="isAiInvestment" key="investment-credits" :tab="$t('runTools.creditHistory')">
            <investment-history v-if="detailTab === 'investment-credits'" :key="selectedStrategy.id" :strategy-id="selectedStrategy.id" view="credits" />
          </a-tab-pane>
        </a-tabs>
      </main>

      <main v-else class="strategy-detail detail-empty">
        <a-spin v-if="loading && !strategies.length" />
        <span v-else>{{ $t(filteredStrategies.length ? 'trading-assistant.selectStrategy' : 'strategyCenter.console.noMatches') }}</span>
      </main>
    </template>
    <investment-delete-dialog
      v-if="investmentDeleteOpen"
      :key="deleteTargetId"
      :strategy="selectedStrategy"
      :disabled="!canDeleteStrategy"
      :dark="dark"
      :account-label="[executionLabel(selectedStrategy), liveExchangeName(selectedStrategy)].filter(Boolean).join(' · ')"
      @cancel="deleteTargetId = null"
      @refresh="$emit('refresh', { force: true })"
      @delete="confirmDelete"
    />
    <a-modal
      v-else-if="selectedStrategy"
      centered
      :width="424"
      :visible="deleteDialogOpen"
      :wrap-class-name="dark ? 'run-delete-dialog run-delete-dialog--dark' : 'run-delete-dialog'"
      transition-name="fade"
      ok-type="danger"
      :ok-text="$t('trading-assistant.deleteStrategy')"
      :cancel-text="$t('common.cancel')"
      @cancel="deleteTargetId = null"
      @ok="confirmDelete"
    >
      <span slot="title" class="run-delete-heading">
        <span class="run-delete-icon" aria-hidden="true"><a-icon type="delete" /></span>
        {{ $t('trading-assistant.deleteStrategy') }}
      </span>
      <p>{{ $t('trading-assistant.messages.deleteConfirm') }}</p>
      <div class="run-delete-target">
        <strong>{{ selectedStrategy.strategy_name || '-' }}</strong>
        <span>{{ [strategyTargetLabel(selectedStrategy), timeframe(selectedStrategy), executionLabel(selectedStrategy), liveExchangeName(selectedStrategy)].filter(Boolean).join(' · ') }}</span>
      </div>
    </a-modal>
    <strategy-review-assistant
      v-if="selectedStrategy"
      :strategy-id="Number(selectedStrategy.id)"
      :strategies="strategies"
      :is-dark="dark"
      @select-strategy="selectById"
    />
  </section>
</template>

<script>
import * as echarts from 'echarts'
import { getStrategyEquityCurve, getStrategyTrades } from '@/api/strategy'
import PositionRecords from './PositionRecords.vue'
import TradingRecords from './TradingRecords.vue'
import StrategyReviewAssistant from './StrategyReviewAssistant.vue'
import StrategyLogs from './StrategyLogs.vue'
import RunShare from '@/components/run-tools/RunShare.vue'
import { isPaperRun, paperAccounts } from '@/components/run-tools/client'
import InvestmentHealth from '@/components/run-tools/InvestmentHealth.vue'
import InvestmentSettings from '@/components/run-tools/InvestmentSettings.vue'
import InvestmentHistory from '@/components/run-tools/InvestmentHistory.vue'
import { runtimeNotice } from '@/utils/runtimeNotice'
import GridRestingOrders from './GridRestingOrders.vue'
import AiDecisionRecords from './AiDecisionRecords.vue'
import InvestmentDeleteDialog from './InvestmentDeleteDialog.vue'
import { getExchangeDisplayName } from '@/utils/exchangeCredential'
import {
  equityValue,
  normalizeTimestampMilliseconds,
  runtimeNumber,
  strategyCapital,
  strategyExchangeId,
  strategyExecutionMode,
  strategyIsStopping,
  strategyLeverage,
  strategyLastActivity,
  strategyQuoteCurrency,
  strategySymbol,
  strategyTradingConfig,
  summarizeStrategyPerformance
} from '@/utils/strategyRuntime'

export default {
  name: 'LiveOperationsTable',
  components: { RunShare, InvestmentSettings, InvestmentHealth, InvestmentHistory, PositionRecords, TradingRecords, StrategyReviewAssistant, StrategyLogs, GridRestingOrders, AiDecisionRecords, InvestmentDeleteDialog },
  props: {
    strategies: { type: Array, default: () => [] },
    loading: { type: Boolean, default: false },
    loadError: { type: Boolean, default: false },
    refreshedAt: { type: [Date, String, Number], default: '' },
    dark: { type: Boolean, default: false },
    initialStrategyId: { type: Number, default: 0 },
    controlLoadingId: { type: [Number, String], default: null },
    pendingStopIds: { type: Array, default: () => [] }
  },
  data () {
    return {
      selectedId: null,
      brokerAccountModes: null,
      paperAccountsLoading: false,
      nextAccountCheck: 0,
      deleteTargetId: null,
      detailTab: 'overview',
      statusTab: 'all',
      keyword: '',
      currentPage: 1,
      pageSize: 10,
      curve: [],
      curveReady: false,
      curveFailed: false,
      tradeStats: null,
      detailLoading: false,
      chart: null,
      detailRequestId: 0,
      positionSummary: { count: null, cost: 0, marketValue: 0, unrealizedPnl: 0 }
    }
  },
  computed: {
    isOverviewActive () { return this.detailTab === 'overview' },
    marketplaceEnabled () {
      return this.$store.state.features.config.marketplace_enabled !== false
    },
    canDeleteStrategy () {
      const strategy = this.selectedStrategy
      return Boolean(strategy && strategy.id && !this.controlLoadingId && !this.isRunning(strategy) && !this.isStopping(strategy))
    },
    deleteDialogOpen () {
      return this.canDeleteStrategy && this.deleteTargetId === this.selectedStrategy.id
    },
    investmentDeleteOpen () {
      const item = this.selectedStrategy
      return Boolean(item && this.deleteTargetId === item.id && this.tradingConfig(item).ai_investment)
    },
    popconfirmClass () {
      return this.dark
        ? 'live-operation-popconfirm live-operation-popconfirm--dark'
        : 'live-operation-popconfirm'
    },
    selectedStrategy () {
      return this.paginatedStrategies.find(item => item.id === this.selectedId) || null
    },
    isGridStrategy () {
      const strategy = this.selectedStrategy || {}
      const config = strategyTradingConfig(strategy)
      const manifest = config.strategy_manifest && typeof config.strategy_manifest === 'object' ? config.strategy_manifest : {}
      const metadata = manifest.metadata && typeof manifest.metadata === 'object' ? manifest.metadata : {}
      const declaredFamily = String(metadata.strategy_family || '').toLowerCase().replace(/-/g, '_')
      if (declaredFamily && !['robot', 'grid'].includes(declaredFamily)) return false
      const type = String(strategy.resolved_bot_type || strategy.bot_type || config.bot_type || config.executor_type || '').toLowerCase().replace(/-/g, '_')
      const template = String(strategy.template_key || config.template_key || '').toLowerCase()
      const params = config.bot_params && typeof config.bot_params === 'object' ? config.bot_params : {}
      const parameterKeys = Object.keys(params).map(key => String(key).toLowerCase().replace(/_/g, ''))
      const hasGridParameters = ['gridcount', 'lowerprice', 'upperprice'].every(key => parameterKeys.includes(key))
      const triggerMode = String(this.health(strategy).trigger_mode || '').toLowerCase()
      return type === 'grid' || hasGridParameters || template.includes('robot_v2_grid') || triggerMode === 'exchange_resting_orders'
    },
    isPortfolioStrategy () {
      return this.isPortfolio(this.selectedStrategy)
    },
    gridOrdersTabLabel () {
      return this.$t(this.executionMode(this.selectedStrategy || {}) === 'signal'
        ? 'strategyCenter.gridOrders.tabVirtual'
        : 'strategyCenter.gridOrders.tab')
    },
    isAiInvestment () {
      return Boolean(strategyTradingConfig(this.selectedStrategy || {}).ai_investment)
    },
    aiDecisionFilterEnabled () {
      const enabled = strategyTradingConfig(this.selectedStrategy || {}).ai_decision_filter
      return !this.isAiInvestment && /^(true|1|yes|on)$/i.test(String(enabled).trim())
    },
    runningStrategies () {
      return this.strategies.filter(this.isRunning)
    },
    attentionStrategies () {
      return this.strategies.filter(this.needsAttention)
    },
    statusTabs () {
      return [
        { key: 'running', label: this.$t('systemOverview.filterRunning'), count: this.runningStrategies.length },
        { key: 'attention', label: this.$t('liveMonitor.attention'), count: this.attentionStrategies.length },
        { key: 'all', label: this.$t('systemOverview.filterAll'), count: this.strategies.length }
      ]
    },
    filteredStrategies () {
      const source = this.statusTab === 'attention'
        ? this.attentionStrategies
        : this.statusTab === 'running' ? this.runningStrategies : this.strategies
      const term = this.keyword.trim().toLowerCase()
      return source.filter(item => !term || [item.strategy_name, item.id, this.symbol(item), this.strategyTargetLabel(item)].join(' ').toLowerCase().includes(term))
    },
    paginatedStrategies () {
      const start = (this.currentPage - 1) * this.pageSize
      return this.filteredStrategies.slice(start, start + this.pageSize)
    },
    hasEquitySeries () {
      return this.curve.length >= 2
    },
    singleEquityPoint () {
      if (this.curve.length !== 1 || !this.curve[0]) return null
      const point = this.curve[0]
      const value = equityValue(point)
      return value == null ? null : { value, at: point.timestamp || point.time || point.created_at }
    },
    performanceSummary () {
      return {
        ...summarizeStrategyPerformance({
          strategy: this.selectedStrategy,
          curve: this.curve
        }),
        ...(this.tradeStats || { completedTrades: null, wins: null, winRate: null }),
        grossExposure: runtimeNumber(this.health(this.selectedStrategy).gross_exposure)
      }
    },
    isLiveFinancial () {
      return this.selectedStrategy && this.executionMode(this.selectedStrategy) === 'live'
    },
    hasFinancialLedger () {
      return this.selectedStrategy && ['live', 'signal'].includes(this.executionMode(this.selectedStrategy))
    },
    hasRetainedVirtualPosition () {
      return Boolean(
        this.selectedStrategy &&
        !this.isRunning(this.selectedStrategy) &&
        !this.isStopping(this.selectedStrategy) &&
        this.executionMode(this.selectedStrategy) === 'signal' &&
        Math.abs(this.performanceSummary.grossExposure) > 1e-8
      )
    },
    financialCurrency () {
      return strategyQuoteCurrency(this.selectedStrategy)
    },
    financialMetricContext () {
      return this.isLiveFinancial
        ? this.$t('strategyCenter.console.netPnlBasis')
        : this.$t('strategyCenter.console.virtualAccountBasis')
    },
    financialMetricSuffix () {
      return this.isLiveFinancial
        ? this.financialCurrency
        : this.$t('strategyCenter.console.virtualAccount')
    },
    leverageDisplay () {
      if (!this.hasFinancialLedger) return '—'
      return `${strategyLeverage(this.selectedStrategy).toLocaleString(undefined, { maximumFractionDigits: 2 })}×`
    },
    leverageMarketLabel () {
      const marketType = String(this.tradingConfig(this.selectedStrategy).market_type || this.selectedStrategy.market_type || '').toLowerCase()
      return marketType === 'spot'
        ? this.$t('strategyCenter.console.spotMarket')
        : this.$t('strategyCenter.console.swapMarket')
    }
  },
  watch: {
    deleteDialogOpen (open) {
      if (!open && !this.investmentDeleteOpen) this.deleteTargetId = null
    },
    strategies: {
      immediate: true,
      handler (list, previous) {
        if (!Array.isArray(list) || !list.length) {
          this.clearSelection()
          return
        }
        this.refreshPaperAccounts(list)
        this.clampCurrentPage()
        if (!previous?.length && !this.keyword && this.statusTab === 'all') {
          const preferred = this.initialStrategyId && list.find(item => Number(item.id) === Number(this.initialStrategyId))
          return this.selectStrategy(preferred || list.find(item => this.isRunning(item)) || list[0])
        }
      }
    },
    initialStrategyId (id) {
      if (id) return this.selectById(id)
    },
    selectedStrategy (strategy) {
      if (!strategy || this.deleteTargetId !== strategy.id || this.isRunning(strategy)) this.deleteTargetId = null
      if (!strategy && this.selectedId != null) this.clearSelection()
    },
    refreshedAt () {
      if (this.selectedId) return this.loadDetails(this.selectedId, { background: true })
    },
    statusTab () {
      this.handlePageChange(1)
    },
    keyword () {
      this.handlePageChange(1)
    },
    dark () {
      this.$nextTick(this.renderChart)
    },
    '$store.state.app.color' () {
      if (this.isOverviewActive) this.$nextTick(this.renderChart)
    },
    detailTab (value) {
      if (value === 'overview') this.$nextTick(this.renderChart)
    }
  },
  mounted () {
    window.addEventListener('resize', this.resizeChart)
  },
  deactivated () {
    this.deleteTargetId = null
  },
  beforeDestroy () {
    this.detailRequestId++
    window.removeEventListener('resize', this.resizeChart)
    if (this.chart) this.chart.dispose()
  },
  methods: {
    confirmDelete (options) {
      if (!this.deleteDialogOpen) return
      const investment = this.investmentDeleteOpen
      if (investment && !options?.delete_snapshot) return
      this.deleteTargetId = null
      if (investment) return this.$emit('delete', this.selectedStrategy, options)
      this.$emit('delete', this.selectedStrategy)
    },
    clampCurrentPage () {
      const lastPage = Math.max(1, Math.ceil(this.filteredStrategies.length / this.pageSize))
      this.currentPage = Math.min(this.currentPage, lastPage)
    },
    handlePageChange (page) {
      this.currentPage = Number(page) || 1
      const list = this.$el && this.$el.querySelector('.strategy-list')
      if (list) list.scrollTop = 0
    },
    clearSelection () {
      this.selectedId = null
      this.detailRequestId++
      this.detailLoading = false
      this.curveReady = false
      this.curve = []
      this.tradeStats = null
      if (this.chart) this.chart.dispose()
      this.chart = null
    },
    selectById (id) {
      const strategy = this.strategies.find(item => Number(item.id) === Number(id))
      if (!strategy) return
      if (!this.filteredStrategies.includes(strategy)) {
        this.keyword = ''
        this.statusTab = 'all'
        this.$nextTick(() => this.selectById(id))
        return
      }
      return this.selectStrategy(strategy)
    },
    selectStrategy (strategy) {
      if (!strategy || !strategy.id) return
      const index = this.filteredStrategies.findIndex(item => Number(item.id) === Number(strategy.id))
      if (index < 0) return
      this.currentPage = Math.floor(index / this.pageSize) + 1
      const background = this.selectedId === strategy.id
      this.selectedId = strategy.id
      this.detailTab = 'overview'
      if (!background) this.positionSummary = { count: null, cost: 0, marketValue: 0, unrealizedPnl: 0 }
      return this.loadDetails(strategy.id, { background })
    },
    async loadDetails (id, { background = false } = {}) {
      if (background && this.detailLoading) return
      const requestId = ++this.detailRequestId
      this.detailLoading = true
      if (!background) {
        this.curveReady = false
        this.curveFailed = false
        this.curve = []
        this.tradeStats = null
      }
      try {
        const isCurrent = () => requestId === this.detailRequestId && id === this.selectedId
        await Promise.all([
          getStrategyEquityCurve(id).then(res => {
            if (!isCurrent()) return
            if (res?.code !== 1 || !Array.isArray(res.data)) throw new Error('EQUITY_LOAD_FAILED')
            const curve = res.data.filter(point => equityValue(point) != null)
            if (res.data.length && !curve.length) throw new Error('INVALID_EQUITY_SERIES')
            this.curveFailed = false
            const unchanged = this.curve.length === curve.length && this.curve.every((point, i) => {
              const next = curve[i]
              return equityValue(point) === equityValue(next) &&
                (point?.timestamp ?? point?.time ?? point?.created_at) === (next?.timestamp ?? next?.time ?? next?.created_at)
            })
            if (unchanged) return
            this.curve = curve
            if (this.isOverviewActive && this.hasEquitySeries) this.$nextTick(this.renderChart)
          }).catch(() => {
            if (isCurrent()) this.curveFailed = true
          }).finally(() => {
            if (isCurrent()) this.curveReady = true
          }),
          getStrategyTrades(id, this.$i18n && this.$i18n.locale, { page: 1, page_size: 1 }).then(res => {
            if (!isCurrent()) return
            const stats = res && res.code === 1 && res.data && res.data.trade_stats
            const completedTrades = stats && stats.completed_trades
            const wins = stats && stats.wins
            this.tradeStats = Number.isInteger(completedTrades) && Number.isInteger(wins) && wins >= 0 && wins <= completedTrades
              ? { completedTrades, wins, winRate: completedTrades ? wins / completedTrades : 0 }
              : null
          }).catch(() => {
            if (isCurrent()) this.tradeStats = null
          })
        ])
      } finally {
        if (requestId === this.detailRequestId) this.detailLoading = false
      }
    },
    renderChart () {
      const el = this.$refs.equityChart
      if (this.chart && this.chart.getDom() !== el) {
        this.chart.dispose()
        this.chart = null
      }
      if (!el || !this.hasEquitySeries) {
        if (this.chart) this.chart.clear()
        return
      }
      if (!this.chart) this.chart = echarts.init(el, null, { renderer: 'canvas' })
      const styles = getComputedStyle(el)
      const textColor = styles.getPropertyValue('--sc-muted').trim()
      const lineColor = styles.getPropertyValue('--primary-text').trim() || styles.getPropertyValue('--sc-heading').trim()
      const divider = styles.getPropertyValue('--sc-border').trim()
      this.chart.setOption({
        animation: false,
        grid: { left: 14, right: 38, top: 20, bottom: 16, containLabel: true },
        tooltip: { trigger: 'axis', confine: true, backgroundColor: styles.getPropertyValue('--sc-surface').trim(), borderColor: divider, textStyle: { color: styles.getPropertyValue('--sc-text').trim() } },
        xAxis: { type: 'category', boundaryGap: false, data: this.curve.map(item => this.shortTime(item.timestamp || item.time || item.created_at)), axisLine: { lineStyle: { color: divider } }, axisLabel: { color: textColor, hideOverlap: true }, axisTick: { show: false } },
        yAxis: { type: 'value', scale: true, splitNumber: 4, axisLabel: { color: textColor }, splitLine: { lineStyle: { color: divider, type: 'dashed' } } },
        series: [{ type: 'line', data: this.curve.map(equityValue), symbol: 'none', smooth: 0.22, lineStyle: { width: 2, color: lineColor }, itemStyle: { color: lineColor }, areaStyle: { color: lineColor, opacity: 0.06 } }]
      })
      if (this.chart.getWidth() !== el.clientWidth || this.chart.getHeight() !== el.clientHeight) this.chart.resize()
    },
    resizeChart () { if (this.chart) this.chart.resize() },
    isRunning (strategy) { return String(strategy && strategy.status || '').toLowerCase() === 'running' },
    isStopping (strategy) {
      return strategyIsStopping(strategy) || this.pendingStopIds.includes(Number(strategy && strategy.id))
    },
    executionMode (strategy) { return strategyExecutionMode(strategy) },
    pendingWorkLabel (strategy) {
      return this.executionMode(strategy) === 'live'
        ? this.$t('liveMonitor.pendingOrders')
        : this.$t('strategyCenter.console.pendingSignals')
    },
    liveExchangeName (strategy) {
      if (this.executionMode(strategy) !== 'live') return ''
      const exchangeId = strategyExchangeId(strategy)
      return exchangeId ? getExchangeDisplayName(exchangeId) : ''
    },
    tradingConfig (strategy) { return strategyTradingConfig(strategy) },
    strategyManifest (strategy) {
      const config = this.tradingConfig(strategy || {})
      const raw = config.strategy_manifest || config.strategyManifest || (strategy && strategy.strategy_manifest) || {}
      return this.parseObject(raw)
    },
    parseObject (value) {
      if (value && typeof value === 'object') return value
      if (typeof value !== 'string' || !value.trim()) return {}
      try {
        const parsed = JSON.parse(value)
        return parsed && typeof parsed === 'object' ? parsed : {}
      } catch (_) {
        return {}
      }
    },
    isPortfolio (strategy) {
      if (!strategy) return false
      const manifest = this.strategyManifest(strategy)
      const config = this.tradingConfig(strategy)
      const strategyType = String(manifest.strategyType || manifest.strategy_type || config.strategy_type || strategy.strategy_type || '').toLowerCase()
      const rawSymbol = String(this.symbol(strategy) || '').toLowerCase()
      return strategyType === 'portfolio' || rawSymbol.startsWith('basket:') || rawSymbol.startsWith('universe:')
    },
    strategyTargetLabel (strategy) {
      if (!strategy) return ''
      const manifest = this.strategyManifest(strategy)
      const universe = this.parseObject(manifest.universe)
      if (universe.reference) return this.$t('strategyV2.dynamicUniverse', { reference: universe.reference })
      const instruments = Array.isArray(universe.instruments) ? universe.instruments : []
      if (instruments.length === 1) return String(instruments[0].symbol || this.symbol(strategy) || '')
      if (instruments.length > 1) return this.$t('strategyV2.symbolCount', { count: instruments.length })
      const rawSymbol = String(this.symbol(strategy) || '')
      return this.isPortfolio(strategy) ? rawSymbol.replace(/^(basket|universe):/i, '') : rawSymbol
    },
    async refreshPaperAccounts (list) {
      if (this.paperAccountsLoading || Date.now() < this.nextAccountCheck) return
      if (!list.some(strategy => isPaperRun(strategy, null) == null)) return
      this.paperAccountsLoading = true
      try {
        this.brokerAccountModes = await paperAccounts()
        this.nextAccountCheck = Date.now() + (this.brokerAccountModes ? 60000 : 15000)
      } finally {
        this.paperAccountsLoading = false
      }
    },
    executionLabel (strategy) {
      const paper = isPaperRun(strategy, this.brokerAccountModes)
      if (paper == null) return '—'
      if (paper) return this.$t('runTools.paper')
      return this.executionMode(strategy) === 'live' ? this.$t('systemOverview.live') : this.$t('systemOverview.signal')
    },
    symbol (strategy) { return strategySymbol(strategy) },
    timeframe (strategy) {
      return String(strategyTradingConfig(strategy).timeframe || strategy.timeframe || '')
    },
    health (strategy) { return strategy && strategy.runtime_health || {} },
    healthState (strategy) {
      if (this.isStopping(strategy)) return 'stopping'
      if (!this.isRunning(strategy)) return 'inactive'
      const health = this.health(strategy)
      if (health.position_drift_blocked || Number(health.position_drift_count || 0) > 0) return 'degraded'
      return String(health.health || (this.isRunning(strategy) ? 'unknown' : 'inactive')).toLowerCase()
    },
    healthLabel (strategy) { return this.$t(`liveMonitor.${this.healthState(strategy)}`) },
    healthClass (strategy) { return `health-${this.healthState(strategy)}` },
    needsAttention (strategy) {
      if (!this.isRunning(strategy)) return false
      const health = this.health(strategy)
      if (typeof health.needs_attention === 'boolean') return health.needs_attention
      return ['degraded', 'stale', 'offline'].includes(this.healthState(strategy)) ||
        Number(health.failed_orders || 0) > 0 ||
        Boolean(health.position_drift_blocked) ||
        Number(health.position_drift_count || 0) > 0
    },
    attentionReasonLabel (strategy) {
      const health = this.health(strategy)
      const notice = runtimeNotice(strategy)
      if (notice.message) return this.$t(notice.message)
      if (health.trade_block) return this.$t(health.trade_block)
      if (health.delayed_orders) return this.$t('runTools.delayedNotice')
      const reasons = Array.isArray(health.attention_reasons) ? health.attention_reasons : []
      const reason = String(reasons[0] || health.last_error || '').trim().toLowerCase()
      const reasonKeys = {
        recent_order_failure: 'recentOrderFailure',
        position_drift: 'positionDrift',
        runtime_stale: 'runtimeStale',
        runtime_offline: 'runtimeOffline',
        runtime_unknown: 'runtimeUnknown',
        live_price_stale: 'priceUnavailable',
        live_price_unavailable: 'priceUnavailable',
        market_data_unavailable: 'priceUnavailable'
      }
      const suffix = reasonKeys[reason] || 'generic'
      return this.$t(`strategyCenter.console.healthReason.${suffix}`)
    },
    stoppedReasonLabel (strategy) {
      if (this.isRunning(strategy)) return ''
      const raw = String(this.health(strategy).stop_reason || '').trim().toLowerCase()
      if (!raw) return ''
      let suffix = ''
      if (raw.includes('liquidation')) suffix = 'liquidation'
      else if (raw.includes('exchange_adl') || /\badl\b/.test(raw)) suffix = 'adl'
      else if (raw.includes('equity_take_profit')) suffix = 'equityTakeProfit'
      else if (raw.includes('equity_stop_loss') || raw.includes('equity risk stopped')) suffix = 'equityStopLoss'
      else if (raw.includes('risk') || raw.includes('auto-stopped')) suffix = 'riskProtection'
      return suffix ? this.$t(`strategyCenter.console.stopReason.${suffix}`) : ''
    },
    statusClass (strategy) {
      if (this.isStopping(strategy)) return 'starting'
      if (this.needsAttention(strategy)) return 'warning'
      if (this.healthState(strategy) === 'starting') return 'starting'
      return this.isRunning(strategy) ? 'running' : 'stopped'
    },
    statusLabel (strategy) {
      if (this.isStopping(strategy)) return this.$t('liveMonitor.stopping')
      const notice = runtimeNotice(strategy)
      if (notice.label) return this.$t(notice.label)
      if (this.needsAttention(strategy) || this.healthState(strategy) === 'starting') return this.healthLabel(strategy)
      return this.isRunning(strategy) ? this.$t('systemOverview.running') : this.$t('systemOverview.stopped')
    },
    strategyPnl (strategy) {
      return strategy ? runtimeNumber(strategy.today_pnl) : null
    },
    strategyTotalPnl (strategy) {
      return strategy ? runtimeNumber(strategy.total_pnl) : null
    },
    strategyTotalReturn (strategy) {
      const pnl = this.strategyTotalPnl(strategy)
      const capital = strategyCapital(strategy)
      return pnl == null || !Number.isFinite(capital) || capital <= 0 ? null : pnl / capital
    },
    lastActivity (strategy) {
      return this.health(strategy).last_heartbeat_at || strategyLastActivity(strategy)
    },
    pnlClass (value) { const number = Number(value || 0); return number > 0 ? 'profit' : number < 0 ? 'loss' : '' },
    formatPnl (value) {
      if (value == null || value === '' || !Number.isFinite(Number(value))) return '—'
      const number = Number(value)
      return `${number > 0 ? '+' : ''}${number.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    },
    formatPnlPercent (value) {
      if (value == null || value === '' || !Number.isFinite(Number(value))) return '—'
      const number = Number(value) * 100
      return `${number > 0 ? '+' : ''}${number.toFixed(2)}%`
    },
    formatPercent (value, signed = true) {
      if (runtimeNumber(value) == null) return '—'
      const number = Number(value) * 100
      return `${signed && number > 0 ? '+' : ''}${number.toFixed(2)}%`
    },
    formatLiveMoney (value, signed = false) {
      const number = runtimeNumber(value)
      if (!this.hasFinancialLedger || number == null) return '—'
      return `${signed && number > 0 ? '+' : ''}${number.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    },
    formatLivePnl (value) { return this.hasFinancialLedger ? this.formatPnl(value) : '—' },
    formatLivePercent (value, signed = true) { return this.hasFinancialLedger ? this.formatPercent(value, signed) : '—' },
    runtimeLatency (strategy) {
      const health = this.health(strategy)
      const value = health.latency_ms ?? health.loop_latency_ms
      return value == null || value === '' || !Number.isFinite(Number(value)) ? '-' : Number(value)
    },
    formatTime (value) {
      if (!value) return '-'
      const numeric = typeof value === 'number' || /^\d+(?:\.\d+)?$/.test(String(value).trim()) ? Number(value) : null
      const normalized = numeric != null && Number.isFinite(numeric) && numeric < 100000000000 ? numeric * 1000 : value
      const date = new Date(normalized)
      return Number.isNaN(date.getTime()) ? '-' : date.toLocaleString()
    },
    shortTime (value) { if (!value) return ''; const date = new Date(normalizeTimestampMilliseconds(value)); return Number.isNaN(date.getTime()) ? '' : date.toLocaleString(undefined, { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) }
  }
}
</script>

<style lang="less" scoped>
.operations-workspace {
  display: grid;
  grid-template-columns: 330px minmax(0, 1fr);
  min-height: 720px;
  border: 1px solid #e0e5ec;
  background: #fff;
  color: #17202d;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", Arial, sans-serif;
  font-size: 14px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}
.strategy-master { display: flex; flex-direction: column; min-width: 0; border-right: 1px solid #e4e8ee; background: #fafbfc; }
.master-command-bar { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
.master-health { display: flex; align-items: center; min-width: 0; gap: 6px; color: #3f7c57; font-size: 11px; font-weight: 550; white-space: nowrap; }
.master-health i { flex: 0 0 auto; width: 6px; height: 6px; border-radius: 50%; background: #22a95a; box-shadow: 0 0 0 3px rgba(34, 169, 90, .1); }
.master-health small { overflow: hidden; color: #8a94a3; font-size: 10px; font-weight: 450; text-overflow: ellipsis; }
.master-health.is-warning { color: #b06b18; }
.master-health.is-warning i { background: #d68a24; box-shadow: 0 0 0 3px rgba(214, 138, 36, .12); }
.master-actions { display: flex; align-items: center; flex: 0 0 auto; gap: 5px; }
.master-actions ::v-deep .ant-btn { display: inline-flex; align-items: center; justify-content: center; height: 28px; padding: 0 8px; border-radius: 5px; font-size: 11px; line-height: 1; }
.master-actions ::v-deep .ant-btn > .anticon { display: inline-flex; align-items: center; justify-content: center; line-height: 1; }
.master-actions ::v-deep .ant-btn:last-child { width: 28px; padding: 0; }
.master-tabs { display: grid; grid-template-columns: repeat(3, 1fr); padding: 14px 14px 0; border-bottom: 1px solid #e7eaf0; }
.master-tabs button { position: relative; display: flex; justify-content: center; gap: 6px; padding: 11px 4px 13px; border: 0; background: transparent; color: #667085; font-size: 14px; font-weight: 500; cursor: pointer; }
.master-tabs button::after { content: ''; position: absolute; left: 18%; right: 18%; bottom: -1px; height: 2px; background: transparent; }
.master-tabs button.active { color: #b87600; font-weight: 700; }
.master-tabs button.active::after { background: #e6a817; }
.master-tabs b { min-width: 19px; padding: 0 5px; border-radius: 10px; background: #eef0f4; color: #596273; font-size: 12px; font-weight: 600; font-variant-numeric: tabular-nums; }
.master-search { padding: 14px; }
.master-columns { display: grid; grid-template-columns: 1.3fr .8fr .72fr; gap: 8px; padding: 0 14px 9px; color: #7f8997; font-size: 12px; font-weight: 500; }
.master-columns span:last-child { text-align: right; }
.strategy-list { flex: 1; min-height: 0; overflow-y: auto; padding: 0 8px; }
.strategy-row { position: relative; display: grid; grid-template-columns: 1.3fr .8fr .72fr; align-items: center; gap: 8px; width: 100%; min-height: 72px; padding: 12px 10px; border: 0; border-bottom: 1px solid #eceff3; background: transparent; text-align: left; cursor: pointer; }
.strategy-row::before { content: ''; position: absolute; left: 0; top: 12px; bottom: 12px; width: 2px; background: transparent; }
.strategy-row:hover { background: #f4f6f8; }
.strategy-row.selected { background: #fff8e8; }
.strategy-row.selected::before { background: #e6a817; }
.strategy-row.attention::before { background: #dc6b48; }
.row-main, .row-status { display: flex; flex-direction: column; min-width: 0; gap: 4px; }
.row-main strong { display: -webkit-box; overflow: hidden; color: #1a2230; font-size: 14px; font-weight: 650; line-height: 1.35; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.row-main small { overflow: hidden; color: #788391; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.row-status { position: relative; padding-left: 12px; color: #525d6b; font-size: 12px; font-weight: 500; }
.row-status > i { position: absolute; left: 0; top: 4px; width: 6px; height: 6px; border-radius: 50%; }
.row-status > i.running { background: #28a85f; }.row-status > i.starting { background: #d99a22; }.row-status > i.warning { background: #e16b47; }.row-status > i.stopped { background: #858c96; }
.row-status em { width: max-content; padding: 1px 5px; border: 1px solid #dfe3e8; border-radius: 3px; color: #697382; font-size: 11px; font-style: normal; font-weight: 500; }.row-status em.live { border-color: rgba(222, 164, 24, .35); color: #a66f00; }
.row-pnl { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; text-align: right; color: #596273; font-variant-numeric: tabular-nums; }
.row-pnl strong { font-size: 13px; font-weight: 650; }
.row-pnl small { color: currentColor; font-size: 11px; font-weight: 500; opacity: .82; }
.profit { color: #24a25a !important; }.loss { color: #d95656 !important; }
.list-empty, .section-empty { display: flex; align-items: center; justify-content: center; min-height: 180px; color: #949ca7; }.section-empty.compact { min-height: 110px; }
.strategy-master footer { padding: 12px 16px; border-top: 1px solid #e7eaf0; color: #7d8794; font-size: 12px; }
.strategy-detail { min-width: 0; padding: 18px; background: #fff; }
.detail-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; padding-bottom: 16px; border-bottom: 1px solid #e6e9ee; }
.detail-title-line { display: flex; align-items: center; flex-wrap: wrap; gap: 9px; }.detail-title-line h2 { margin: 0; color: #151d29; font-size: 21px; font-weight: 700; letter-spacing: -.01em; }.detail-symbol { color: #667085; font-size: 13px; font-weight: 500; }
.detail-header p { margin: 7px 0 0; color: #778290; font-size: 12px; font-variant-numeric: tabular-nums; display: flex; gap: 2px 16px; flex-wrap: wrap; }
.status-pill, .execution-pill, .exchange-pill, .portfolio-pill { padding: 2px 7px; border-radius: 3px; font-size: 12px; font-weight: 500; }.status-pill.running { color: #269d58; background: rgba(38, 157, 88, .09); }.status-pill.starting { color: #a66f00; background: rgba(225, 164, 22, .11); }.status-pill.warning { color: #cb5f3f; background: rgba(203, 95, 63, .1); }.status-pill.stopped { color: #66717f; background: #eef0f3; }.execution-pill { border: 1px solid #e1e4e8; color: #66717f; }.execution-pill.live { border-color: rgba(225, 164, 22, .38); color: #a86f00; }.exchange-pill, .portfolio-pill { display: inline-flex; align-items: center; gap: 5px; }.exchange-pill { border: 1px solid rgba(24, 144, 255, .24); color: #1677b8; background: rgba(24, 144, 255, .06); }.portfolio-pill { border: 1px solid color-mix(in srgb, var(--primary-color, #1890ff) 28%, transparent); color: var(--primary-color, #1890ff); background: color-mix(in srgb, var(--primary-color, #1890ff) 8%, transparent); }
.detail-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.pause-actions { display: inline-flex; gap: 8px; }
.delete-strategy-button:not([disabled]) { border-color: rgba(217, 86, 86, .4); color: #d95656; }
.delete-strategy-button:not([disabled]):hover { border-color: #d95656; color: #d95656; }
.runtime-status-bar { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 20px; margin: 10px 2px 12px; color: #788391; font-size: 12px; }
.runtime-status-bar > span { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
.runtime-status-bar strong { color: #202a37; font-size: 12px; font-weight: 650; font-variant-numeric: tabular-nums; }
.runtime-status-bar .runtime-attention-reason { flex: 1 1 260px; color: #b76b18; white-space: normal; }
.runtime-status-bar .runtime-stop-reason { flex: 1 1 260px; color: var(--sc-negative, #d14f5a); white-space: normal; }
.health-healthy { color: #25a25a !important; }.health-starting,.health-stopping { color: #b77b10 !important; }.health-degraded,.health-stale { color: #d18425 !important; }.health-offline { color: #d95656 !important; }
.metric-section { margin-bottom: 12px; }
.metric-section-head { display: flex; align-items: center; justify-content: space-between; min-height: 28px; padding: 0 2px 6px; }
.metric-section-head h3 { margin: 0; color: #353f4c; font-size: 13px; font-weight: 650; }
.metric-section-head > span { color: #89929f; font-size: 11px; }
.financial-strip,.performance-strip { display: grid; gap: 10px; }
.financial-strip, .performance-strip { grid-template-columns: repeat(5, minmax(0, 1fr)); }
.financial-strip > div,.performance-strip > div { min-width: 0; padding: 11px 14px; border: 1px solid #e2e7ee; border-radius: 8px; background: #fff; }
.financial-strip > div { min-height: 84px; }
.performance-strip > div { min-height: 72px; }
.financial-strip span,.performance-strip span { display: block; margin-bottom: 4px; overflow: hidden; color: #7e8896; font-size: 11px; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.financial-strip strong,.performance-strip strong { display: block; overflow: hidden; color: #202a37; font-size: 16px; font-weight: 650; font-variant-numeric: tabular-nums; line-height: 1.35; text-overflow: ellipsis; white-space: nowrap; }
.financial-strip small,.performance-strip small { display: block; margin-top: 3px; color: #98a0ab; font-size: 10px; font-weight: 500; line-height: 1.3; }
.financial-strip .primary-financial-card { border-color: color-mix(in srgb, var(--primary-color, #1890ff) 32%, #e2e7ee); background: color-mix(in srgb, var(--primary-color, #1890ff) 5%, #fff); }
.financial-strip .primary-financial-card strong { font-size: 18px; }
.performance-strip .drawdown-value { color: #c28818; }
.panel-section { border: 1px solid #e4e8ed; background: #fff; }.section-head { display: flex; align-items: center; justify-content: space-between; min-height: 48px; padding: 0 14px; border-bottom: 1px solid #e7eaf0; }.section-head h3 { margin: 0; color: #242e3b; font-size: 14px; font-weight: 650; }.section-head > span { color: #7e8895; font-size: 12px; }
.equity-chart { height: 310px; }
.overview-equity-panel { margin-bottom: var(--qd-space-4); }
.overview-positions-panel ::v-deep .position-records { min-height: 0; }
.overview-positions-panel ::v-deep .positions-section { padding: 12px 14px 14px; }
.overview-positions-panel ::v-deep .strategy-tab-empty { min-height: 132px; border: 0; background: transparent; }
.workspace-empty { grid-column: 1 / -1; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 620px; padding: 30px; text-align: center; }.workspace-empty > .anticon { margin-bottom: 18px; color: #d19a18; font-size: 42px; }.workspace-empty h2 { margin: 0 0 8px; }.workspace-empty p { max-width: 430px; margin-bottom: 20px; color: #7b8490; }.detail-empty { display: flex; align-items: center; justify-content: center; }
.theme-dark { border-color: #2d2d2d; background: #111111; color: #e5e7eb; .strategy-master { border-color: #2d2d2d; background: #141414; }.master-tabs,.strategy-master footer { border-color: #2d2d2d; }.master-tabs b { background: #242424; color: #a5abb4; }.strategy-row { border-color: #2a2a2a; }.strategy-row:hover { background: #181818; }.strategy-row.selected { background: #211d13; }.row-main strong { color: #e7e9ed; }.row-main small,.row-status { color: #818995; }.row-status em { border-color: #3a3a3a; color: #959ca6; }.strategy-detail { background: #0d0d0d; }.detail-header,.section-head { border-color: #2d2d2d; }.detail-title-line h2 { color: #f0f1f3; }.status-pill.stopped { background: #262626; color: #9ba2ab; }.execution-pill { border-color: #3b3b3b; }.runtime-status-bar strong { color: #e1e4e8; }.metric-section-head h3 { color: #d8dce2; }.panel-section { border-color: #2d2d2d; background: #141414; }.section-head h3 { color: #e0e3e7; }.master-search ::v-deep .ant-input { border-color: #333333; background: #181818; color: #e4e7eb; }.master-search ::v-deep .ant-input-search-icon,.master-search ::v-deep .ant-input-clear-icon { color: #8f9baa; }.master-search ::v-deep .ant-input-search-icon:hover,.master-search ::v-deep .ant-input-clear-icon:hover { color: #f1f5f9; }.workspace-empty h2 { color: #eceef1; }}
.theme-dark .execution-pill { color: var(--sc-muted); }
.theme-dark .execution-pill.live, .theme-dark .row-status em.live { color: var(--sc-warning); border-color: currentColor; }
.theme-dark .exchange-pill { border-color: rgba(64, 169, 255, .3); color: #69c0ff; background: rgba(24, 144, 255, .1); }
.theme-dark .portfolio-pill { border-color: color-mix(in srgb, var(--primary-color, #1890ff) 38%, transparent); background: color-mix(in srgb, var(--primary-color, #1890ff) 14%, transparent); }

/* Operational console layout */
.operations-workspace {
  grid-template-columns: 350px minmax(0, 1fr);
  height: 100%;
  min-height: 0;
  overflow: hidden;
  border-radius: 10px;
  box-shadow: 0 10px 30px rgba(24, 32, 44, .06);
}
.operations-workspace.is-empty { grid-template-columns: minmax(0, 1fr); }
.operations-workspace.is-empty .workspace-empty {
  grid-column: 1;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow-y: auto;
  justify-content: flex-start;
  padding: clamp(56px, 18vh, 240px) 24px 40px;
  background: var(--sc-surface);
}
.workspace-empty__content {
  width: 100%;
  max-width: 760px;
  margin: 0 auto;
}
.workspace-empty__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  margin-bottom: 20px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--primary-color, #1890ff) 8%, var(--sc-surface));
  color: var(--primary-color, #1890ff);
  font-size: 24px;
}
.workspace-empty .workspace-empty__content h2 {
  margin: 0 0 10px;
  color: var(--sc-heading);
  font-size: clamp(22px, 2vw, 26px);
  font-weight: 600;
  line-height: 1.4;
}
.workspace-empty .workspace-empty__content p {
  max-width: 520px;
  margin: 0 auto;
  color: var(--sc-muted);
  font-size: 14px;
  line-height: 1.7;
}
.workspace-empty__steps {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 24px 0 0;
  padding: 0;
  list-style: none;

  li {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    color: var(--sc-muted);
    font-size: 13px;
    line-height: 1.5;
  }
}
.workspace-empty__number {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 24px;
  width: 24px;
  height: 24px;
  border: 1px solid var(--sc-border);
  border-radius: 50%;
  background: var(--sc-surface-subtle);
  color: var(--sc-muted);
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.workspace-empty__choices {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-top: 28px;

  &--single {
    grid-template-columns: minmax(0, 1fr);
    max-width: 400px;
    margin-right: auto;
    margin-left: auto;
  }
}
.run-start-card {
  display: grid;
  grid-template-columns: 38px minmax(0, 1fr) 14px;
  align-items: center;
  gap: 12px;
  min-height: 116px;
  padding: 20px;
  border: 1px solid var(--sc-border);
  border-radius: 10px;
  background: var(--sc-surface);
  color: var(--sc-heading);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color .16s ease, background-color .16s ease;

  &--primary {
    border-color: color-mix(in srgb, var(--primary-color, #1890ff) 32%, var(--sc-border));
    background: color-mix(in srgb, var(--primary-color, #1890ff) 3%, var(--sc-surface));
  }
  &:hover {
    border-color: var(--primary-color, #1890ff);
    background: color-mix(in srgb, var(--primary-color, #1890ff) 5%, var(--sc-surface));
    color: var(--sc-heading);
  }
  &:focus-visible {
    outline: 2px solid var(--primary-color, #1890ff);
    outline-offset: 3px;
  }
}
.run-start-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border-radius: 9px;
  background: color-mix(in srgb, var(--primary-color, #1890ff) 9%, var(--sc-surface));
  color: var(--primary-color, #1890ff);
  font-size: 18px;
}
.run-start-card__copy {
  display: flex;
  flex-direction: column;
  gap: 6px;

  strong { font-size: 14px; font-weight: 600; line-height: 1.4; }
  small { color: var(--sc-muted); font-size: 12px; line-height: 1.6; }
}
.run-start-card__arrow {
  color: var(--sc-subtle);
  font-size: 14px;
}
@media (max-width: 600px) {
  .operations-workspace.is-empty .workspace-empty {
    padding: 36px 20px;
    min-height: 440px;
  }
  .workspace-empty__choices { grid-template-columns: 1fr; }
  .workspace-empty__steps {
    grid-template-columns: 1fr;
    gap: 16px;
    padding: 0 20px;
    text-align: left;

    li { justify-content: flex-start; }
  }
}
.strategy-master {
  min-height: 0;
  overflow: hidden;
  padding: 14px 12px 12px;
}
.master-tabs {
  gap: 4px;
  padding: 3px;
  border: 1px solid #e4e8ee;
  border-radius: 7px;
  background: #f2f4f7;
}
.master-tabs button {
  min-width: 0;
  padding: 8px 5px;
  border-radius: 5px;
  font-size: 13px;
}
.master-tabs button::after { display: none; }
.master-tabs button.active {
  background: #fff;
  color: var(--primary-color, #1890ff);
  box-shadow: 0 1px 3px rgba(18, 26, 38, .1);
}
.master-tabs b {
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  line-height: 18px;
}
.master-search { padding: 12px 0; }
.master-search ::v-deep .ant-input { height: 36px; border-radius: 6px; }
.master-columns { padding: 2px 10px 9px; }
.strategy-list {
  padding: 0;
  border: 1px solid #e5e9ef;
  border-radius: 7px;
  background: #fff;
}
.strategy-row {
  grid-template-columns: minmax(0, 1.65fr) .72fr .5fr;
  min-height: 82px;
  padding: 12px 10px;
}
.strategy-row::before { top: 0; bottom: 0; width: 3px; border-radius: 0 2px 2px 0; }
.strategy-row:last-child { border-bottom: 0; }
.strategy-row.selected {
  background: color-mix(in srgb, var(--primary-color, #1890ff) 8%, #fff);
}
.strategy-row.selected::before { background: var(--primary-color, #1890ff); }
.list-empty {
  flex-direction: column;
  gap: 8px;
  min-height: 210px;
  padding: 24px;
  text-align: center;
}
.list-empty > .anticon { color: #9aa3af; font-size: 24px; }
.strategy-master footer { margin-top: 10px; padding: 4px 4px 0; border: 0; }
.master-footer { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 28px; }
.master-footer > span { flex: 0 0 auto; white-space: nowrap; }
.master-footer ::v-deep .ant-pagination { margin: 0; color: inherit; font-size: 11px; }
.master-footer ::v-deep .ant-pagination-simple .ant-pagination-simple-pager { height: 24px; margin-right: 4px; line-height: 24px; }
.master-footer ::v-deep .ant-pagination-simple .ant-pagination-simple-pager input { width: 28px; height: 24px; padding: 0 3px; border-color: var(--sc-border, #e1e6ec); background: var(--sc-surface, #fff); color: var(--sc-text, #182230); }
.master-footer ::v-deep .ant-pagination-prev,
.master-footer ::v-deep .ant-pagination-next { min-width: 24px; height: 24px; line-height: 24px; }
.strategy-detail {
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 20px;
  background: #f8f9fb;
}
.detail-header {
  align-items: center;
  padding: 16px 18px;
  border: 1px solid #e2e7ee;
  border-radius: 9px;
  background: #fff;
}
.detail-title-line { gap: 8px; }
.detail-title-line h2 { font-size: 22px; }
.detail-actions ::v-deep .ant-btn { display: inline-flex; align-items: center; justify-content: center; height: 36px; border-radius: 6px; line-height: 1; }
.detail-actions ::v-deep .ant-btn > .anticon { display: inline-flex; align-items: center; justify-content: center; line-height: 1; }
.runtime-tabs { margin-top: 12px; }
.runtime-tabs ::v-deep .ant-tabs-bar {
  margin: 0 0 12px;
  padding: 0 14px;
  border: 1px solid #e2e7ee;
  border-radius: 8px;
  background: #fff;
}
.runtime-tabs ::v-deep .ant-tabs-nav .ant-tabs-tab {
  margin-right: 26px;
  padding: 13px 2px;
  color: #6f7a88;
  font-size: 13px;
  font-weight: 550;
}
.runtime-tabs ::v-deep .ant-tabs-nav .ant-tabs-tab-active {
  color: var(--primary-color, #1890ff);
  font-weight: 650;
}
.runtime-tabs ::v-deep .ant-tabs-ink-bar { background: var(--primary-color, #1890ff); }
.runtime-tabs ::v-deep .ant-tabs-content { overflow: visible; }
.runtime-tabs ::v-deep .strategy-tab-pane-inner {
  min-height: 300px;
  padding: 16px;
  border: 1px solid #e2e7ee;
  border-radius: 9px;
  background: #fff;
}
.runtime-tabs ::v-deep .strategy-tab-pane-inner .strategy-tab-empty {
  min-height: 250px;
  margin: 0;
  border: 0;
  background: transparent;
}
.panel-section {
  overflow: hidden;
  border-radius: 9px;
  box-shadow: 0 2px 8px rgba(24, 32, 44, .025);
}
.section-head { min-height: 50px; padding: 0 16px; }
.section-head h3 { font-size: 15px; }
.equity-chart { height: 300px; }
.section-empty {
  flex-wrap: wrap;
  gap: 10px;
  min-height: 72px;
  padding: 14px 16px;
  background: #fbfcfd;
}
.section-empty strong { color: var(--sc-text); font-size: 16px; font-variant-numeric: tabular-nums; }
.section-empty time { font-size: 12px; }
.section-empty > .anticon {
  color: color-mix(in srgb, var(--primary-color, #1890ff) 68%, #8d96a3);
  font-size: 18px;
  opacity: .8;
}
.theme-dark.operations-workspace {
  border-color: rgba(255, 255, 255, 0.1);
  background: #111;
  box-shadow: 0 14px 34px rgba(0, 0, 0, .24);
  .strategy-master { background: #0d0d0d; }
  .master-tabs { border-color: rgba(255, 255, 255, 0.1); background: #111; }
  .master-tabs button.active { background: #242424; color: var(--primary-color, #52c41a); box-shadow: none; }
  .strategy-list { border-color: rgba(255, 255, 255, 0.1); background: #111; }
  .strategy-row.selected { background: color-mix(in srgb, var(--primary-color, #52c41a) 12%, #111); }
  .strategy-detail { background: var(--sc-page); }
  .detail-header,
  .panel-section { border-color: rgba(255, 255, 255, 0.1); background: #111; }
  .runtime-tabs ::v-deep .strategy-tab-pane-inner { border-color: rgba(255, 255, 255, 0.1); background: #111; }
  .runtime-tabs ::v-deep .ant-tabs-nav .ant-tabs-tab { color: #89919c; }
  .runtime-tabs ::v-deep .ant-tabs-nav .ant-tabs-tab-active { color: var(--primary-color, #52c41a); }
  .financial-strip strong,
  .performance-strip strong { color: #e1e4e8; }
  .section-empty { background: #0d0d0d; }
  .section-empty > .anticon { color: var(--primary-color, #52c41a); }
}
.runtime-tabs .overview-positions-panel ::v-deep .position-records .strategy-tab-empty.is-compact {
  min-height: 66px;
  padding: 14px;
  flex-direction: row;
  margin: 0;
  border: 0;
  background: transparent;
}
.overview-positions-panel ::v-deep .virtual-account-note:first-child { margin-top: 0; }
.runtime-tabs .overview-positions-panel ::v-deep .position-records.strategy-tab-pane-inner {
  min-height: 0 !important;
  padding: 0;
  border: 0;
  background: transparent;
}

.operations-workspace {
  border-color: var(--sc-border, #e1e6ec);
  border-radius: var(--sc-radius-lg, 10px);
  background: var(--sc-surface, #fff);
  color: var(--sc-text, #182230);
  box-shadow: var(--sc-shadow, 0 8px 24px rgba(24, 34, 48, .05));
  font-size: 13px;
  line-height: 1.5;
}
.strategy-master {
  border-color: var(--sc-border, #e1e6ec);
  background: var(--sc-surface-subtle, #f8fafb);
}
.master-tabs {
  border-color: var(--sc-border, #e1e6ec);
  background: var(--sc-surface-muted, #f1f4f7);
}
.master-tabs button {
  min-height: 54px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  color: var(--sc-muted, #667085);
  font-size: 12px;
  font-weight: 550;
  line-height: 1.2;
  text-align: center;
}
.master-tab__label {
  display: flex;
  min-height: 28px;
  align-items: center;
  justify-content: center;
  overflow-wrap: anywhere;
}
.master-tabs .master-tab__count {
  min-width: 0;
  height: auto;
  padding: 0;
  color: var(--sc-subtle, #8a94a3);
  background: transparent;
  font-size: 10px;
  font-weight: 650;
  line-height: 1;
}
.master-tabs button.active { background: var(--sc-surface, #fff); color: var(--primary-color, #1890ff); }
.master-tabs button.active .master-tab__count { color: currentColor; opacity: .82; }
.master-columns { color: var(--sc-subtle, #8a94a3); font-size: 11px; }
.strategy-list { border-color: var(--sc-border, #e1e6ec); background: var(--sc-surface, #fff); }
.strategy-row { border-color: var(--sc-border-soft, #ebeff3); }
.strategy-row:hover { background: var(--sc-surface-subtle, #f8fafb); }
.strategy-row.selected { background: color-mix(in srgb, var(--primary-color, #1890ff) 8%, var(--sc-surface, #fff)); }
.row-main strong { color: var(--sc-heading, #111827); font-size: 13px; font-weight: 650; }
.row-main small, .row-status { color: var(--sc-muted, #667085); font-size: 11px; }
.row-status em { border-color: var(--sc-border, #e1e6ec); color: var(--sc-muted, #667085); font-size: 10px; }
.row-pnl { color: var(--sc-muted, #667085); }
.row-pnl strong { font-size: 12px; }
.row-pnl small { font-size: 10px; }
.profit { color: var(--sc-positive, #218653) !important; }
.loss { color: var(--sc-negative, #d14f5a) !important; }
.strategy-master footer { color: var(--sc-muted, #667085); font-size: 11px; }
.strategy-detail { background: var(--sc-page, #f5f7f9); }
.detail-header {
  padding: 14px 16px;
  border-color: var(--sc-border, #e1e6ec);
  border-radius: var(--sc-radius-md, 8px);
  background: var(--sc-surface, #fff);
}
.detail-title-line h2 { color: var(--sc-heading, #111827); font-size: 20px; font-weight: 700; }
.detail-symbol, .detail-header p { color: var(--sc-muted, #667085); }
.status-pill, .execution-pill, .exchange-pill, .portfolio-pill { border-radius: 4px; font-size: 11px; }
.runtime-status-bar { margin: 9px 2px 10px; color: var(--sc-muted, #667085); font-size: 11px; }
.runtime-status-bar strong { color: var(--sc-text, #182230); font-size: 11px; }
.metric-section { margin-bottom: 10px; }
.metric-section-head { min-height: 25px; padding-bottom: 5px; }
.metric-section-head h3 { color: var(--sc-text, #182230); font-size: 12px; font-weight: 650; }
.metric-section-head > span { color: var(--sc-subtle, #8a94a3); font-size: 10px; }
.financial-strip, .performance-strip { gap: 8px; }
.financial-strip > div, .performance-strip > div {
  padding: 10px 12px;
  border-color: var(--sc-border, #e1e6ec);
  border-radius: var(--sc-radius-md, 8px);
  background: var(--sc-surface, #fff);
}
.financial-strip > div { min-height: 76px; }
.performance-strip > div { min-height: 66px; }
.financial-strip span, .performance-strip span { color: var(--sc-muted, #667085); font-size: 11px; }
.financial-strip strong, .performance-strip strong { color: var(--sc-text, #182230); font-size: 16px; }
.financial-strip small, .performance-strip small { color: var(--sc-subtle, #8a94a3); font-size: 10px; }
.financial-strip .primary-financial-card {
  border-color: color-mix(in srgb, var(--primary-color, #1890ff) 30%, var(--sc-border, #e1e6ec));
  background: color-mix(in srgb, var(--primary-color, #1890ff) 5%, var(--sc-surface, #fff));
}
.financial-strip .primary-financial-card strong { font-size: 17px; }
.performance-strip .drawdown-value { color: var(--sc-warning, #b37816); }
.runtime-tabs ::v-deep .ant-tabs-bar {
  border-color: var(--sc-border, #e1e6ec);
  border-radius: var(--sc-radius-md, 8px);
  background: var(--sc-surface, #fff);
}
.runtime-tabs ::v-deep .ant-tabs-nav .ant-tabs-tab { color: var(--sc-muted, #667085); font-size: 12px; }
.runtime-tabs ::v-deep .strategy-tab-pane-inner {
  border-color: var(--sc-border, #e1e6ec);
  border-radius: var(--sc-radius-md, 8px);
  background: var(--sc-surface, #fff);
}
.panel-section {
  border-color: var(--sc-border, #e1e6ec);
  border-radius: var(--sc-radius-md, 8px);
  background: var(--sc-surface, #fff);
  box-shadow: none;
}
.section-head { min-height: 46px; padding: 0 14px; border-color: var(--sc-border-soft, #ebeff3); }
.section-head h3 { color: var(--sc-text, #182230); font-size: 14px; }
.section-head > span { color: var(--sc-muted, #667085); font-size: 11px; }
.section-empty { background: var(--sc-surface-subtle, #f8fafb); color: var(--sc-subtle, #8a94a3); }

.theme-dark.operations-workspace {
  border-color: var(--sc-border);
  background: var(--sc-surface);
  color: var(--sc-text);
  box-shadow: var(--sc-shadow);
  .strategy-master { border-color: var(--sc-border); background: var(--sc-page); }
  .master-tabs { border-color: var(--sc-border); background: var(--sc-surface); }
  .master-tabs button.active { background: var(--sc-surface-muted); }
  .master-tabs .master-tab__count { color: var(--sc-subtle); background: transparent; }
  .master-tabs button.active .master-tab__count { color: currentColor; }
  .master-health:not(.is-warning) { color: var(--sc-positive); }
  .master-health.is-warning { color: var(--sc-warning); }
  .master-health small { color: var(--sc-muted); }
  .strategy-list { border-color: var(--sc-border); background: var(--sc-surface); }
  .master-footer ::v-deep .ant-pagination-prev .ant-pagination-item-link,
  .master-footer ::v-deep .ant-pagination-next .ant-pagination-item-link { border-color: var(--sc-border); background: var(--sc-surface); color: var(--sc-muted); }
  .strategy-row { border-color: var(--sc-border-soft); }
  .strategy-row:hover { background: var(--sc-surface-subtle); }
  .strategy-row.selected { background: color-mix(in srgb, var(--primary-color, #52c41a) 11%, var(--sc-surface)); }
  .row-main strong { color: var(--sc-heading); }
  .row-main small, .row-status, .row-pnl { color: var(--sc-muted); }
  .strategy-detail { background: var(--sc-page); }
  .detail-header,
  .panel-section { border-color: var(--sc-border); background: var(--sc-surface); }
  .runtime-tabs ::v-deep .strategy-tab-pane-inner { border-color: var(--sc-border); background: var(--sc-surface); }
  .financial-strip strong,
  .performance-strip strong,
  .runtime-status-bar strong,
  .section-head h3,
  .metric-section-head h3 { color: var(--sc-text); }
  .section-empty { background: var(--sc-page); }
}
@media (max-width: 1080px) { .operations-workspace { grid-template-columns: 290px minmax(0, 1fr); }.financial-strip,.performance-strip { grid-template-columns: repeat(3, 1fr); } }
@media (max-width: 760px) { .operations-workspace { display: block; height: auto; }.strategy-master { max-height: 430px; border-right: 0; border-bottom: 1px solid #e4e8ee; }.strategy-detail { overflow: visible; padding: 14px; }.detail-header { flex-direction: column; }.detail-actions { width: 100%; }.detail-actions .ant-btn { flex: 1; }.pause-actions { width: 100%; }.financial-strip,.performance-strip { grid-template-columns: repeat(2, 1fr); }.metric-section-head { align-items: flex-start; flex-direction: column; gap: 2px; }.equity-chart { height: 240px; } }
</style>

<style lang="less">
.ant-modal-wrap.run-delete-dialog {
  --sc-surface: #fff;
  --sc-surface-muted: #f5f7f9;
  --sc-border: #e1e6ec;
  --sc-heading: #182230;
  --sc-muted: #5f6b7a;
  --sc-negative: #d14f5a;

  &--dark {
    --sc-surface: #181818;
    --sc-surface-muted: #111;
    --sc-border: rgba(255, 255, 255, .12);
    --sc-heading: #f2f4f7;
    --sc-muted: #abb2bd;
    --sc-negative: #f06f79;
  }

  .ant-modal {
    top: 0 !important;
    max-width: ~"min(424px, calc(100vw - 32px))" !important;
    padding-bottom: 0;
  }
  &.investment-delete-dialog {
    .ant-modal { max-width: ~"min(520px, calc(100vw - 24px))" !important; }
    .ant-modal-body { max-height: calc(100dvh - 172px); overflow-y: auto; }
    .ant-modal-close-x { display: grid; place-items: center; width: 48px; height: 56px; }
    .ant-modal-footer { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 10px; }
    .ant-modal-footer .ant-btn + .ant-btn { margin: 0; }
  }
  .ant-modal-content {
    overflow: hidden;
    border: 1px solid var(--sc-border);
    border-radius: 14px;
    background: var(--sc-surface);
    box-shadow: 0 16px 48px rgba(0, 0, 0, .22);
  }
  .ant-modal-header, .ant-modal-body, .ant-modal-footer {
    background: transparent;
    border: 0;
  }
  .ant-modal-header { padding: 20px 48px 0 20px; }
  .ant-modal-close { color: var(--sc-muted); }
  .ant-modal-close:hover { color: var(--sc-heading); }
  .run-delete-heading {
    display: flex;
    align-items: center;
    gap: 10px;
    color: var(--sc-heading);
    font-size: 17px;
    font-weight: 600;
    line-height: 24px;
  }
  .run-delete-icon {
    display: grid;
    flex: none;
    place-items: center;
    width: 36px;
    height: 36px;
    border-radius: 10px;
    background: color-mix(in srgb, var(--sc-negative) 12%, transparent);
    color: var(--sc-negative);
    font-size: 18px;
    .anticon { display: flex; }
  }
  .ant-modal-body {
    padding: 14px 20px 0;
    color: var(--sc-muted);
    font-size: 13px;
    line-height: 21px;
    p { margin: 0 0 12px; }
  }
  .run-delete-target {
    display: grid;
    gap: 4px;
    padding: 12px 14px;
    border: 1px solid var(--sc-border);
    border-radius: 8px;
    background: var(--sc-surface-muted);
    overflow-wrap: anywhere;
    strong { color: var(--sc-heading); font-size: 14px; font-weight: 600; }
    span { color: var(--sc-muted); font-size: 12px; line-height: 18px; }
  }
  .ant-modal-footer {
    padding: 20px;
    > div { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 10px; width: 100%; }
    .ant-btn {
      margin: 0;
      min-width: 80px;
      height: auto;
      min-height: 36px;
      padding: 6px 16px;
      border-color: var(--sc-border);
      border-radius: 7px;
      background: var(--sc-surface);
      color: var(--sc-heading);
      box-shadow: none;
      white-space: normal;
      font-size: 13px;
      font-weight: 500;
      &:hover { background: var(--sc-surface-muted); }
      &.ant-btn-danger {
        border-color: transparent;
        background: #ce3444;
        color: #fff;
        &:hover { background: #b82839; }
        &[disabled] { opacity: .45; background: #ce3444; }
      }
    }
  }
  button:focus-visible { outline: 2px solid var(--primary-color, #1890ff); outline-offset: 2px; }
  @media (max-width: 768px) {
    .ant-modal-header { padding: 16px 44px 0 16px; }
    .ant-modal-body { padding-bottom: 6px !important; }
    .ant-modal-footer .ant-btn { flex: 1; min-height: 42px; }
  }
}

.live-operation-popconfirm--dark {
  .ant-popover-inner {
    border: 1px solid #343941;
    background: #1b1d20;
    box-shadow: 0 10px 28px rgba(0, 0, 0, .42);
  }
  .ant-popover-message-title { color: #f2f4f7; }
  .ant-popover-message > .anticon { color: #e6a817; }
  .ant-popover-buttons .ant-btn:not(.ant-btn-primary) {
    border-color: #454b55;
    background: #25282d;
    color: #e7e9ed;
  }
  .ant-popover-buttons .ant-btn:not(.ant-btn-primary):hover {
    border-color: #6a727e;
    color: #fff;
  }
  .ant-popover-arrow {
    border-color: #1b1d20 !important;
    background: #1b1d20;
  }
}
</style>
