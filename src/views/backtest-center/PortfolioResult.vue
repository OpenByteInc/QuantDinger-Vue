<template>
  <div class="portfolio-result" :class="{ 'theme-dark': isDark }">
    <div class="result-trustbar" :class="trustTone">
      <div>
        <a-icon :type="auditPassed ? 'check-circle' : 'warning'" />
        <strong>{{ statusLabel }}</strong>
        <span>{{ statusHint }}</span>
      </div>
      <div>
        <a-tag
          :color="auditPassed ? 'green' : 'red'"
          class="trust-tag"
          :class="auditPassed ? 'trust-tag--success' : 'trust-tag--error'">
          {{ auditPassed ? $t('strategyV2.backtest.auditPassed') : $t('strategyV2.backtest.auditFailed') }}
        </a-tag>
        <a-tag color="blue" class="trust-tag trust-tag--info">{{ $t('strategyV2.backtest.marketData') }}</a-tag>
        <a-tag
          v-if="legacyBackfilled"
          color="orange"
          class="trust-tag trust-tag--warning"
          :title="$t('strategyV2.backtest.legacyBackfillHint')">
          {{ $t('strategyV2.backtest.legacyBackfill') }}
        </a-tag>
      </div>
    </div>

    <a-alert
      v-if="result.liquidated"
      type="error"
      show-icon
      class="liquidation-alert"
      :message="$t('strategyV2.backtest.liquidatedTitle')"
      :description="$t('strategyV2.backtest.liquidatedHint')" />
    <a-alert
      v-else-if="result.legacyInsolventContinuation"
      type="error"
      show-icon
      class="liquidation-alert"
      :message="$t('strategyV2.backtest.legacyInsolventTitle')"
      :description="$t('strategyV2.backtest.legacyInsolventHint')" />

    <div class="metrics-grid">
      <div v-for="item in metrics" :key="item.key" class="metric-card">
        <span class="metric-label">
          {{ item.label }}
          <a-tooltip v-if="item.hint" :title="item.hint">
            <a-icon type="info-circle" />
          </a-tooltip>
        </span>
        <strong :class="item.tone">{{ item.value }}</strong>
      </div>
    </div>

    <div v-if="excludedMembers.length" class="coverage-notice">
      <a-icon type="info-circle" />
      <div class="coverage-notice-copy">
        <strong>{{ $t('strategyV2.backtest.dataCoverage') }}</strong>
        <span>{{ $t('strategyV2.backtest.excludedMembers', { count: excludedMembers.length }) }}</span>
      </div>
      <a-button type="link" size="small" @click="coverageDetailsVisible = true">
        {{ $t('strategyV2.backtest.viewExclusions') }}<a-icon type="right" />
      </a-button>
    </div>
    <a-modal
      v-model="coverageDetailsVisible"
      :title="$t('strategyV2.backtest.dataCoverage')"
      :footer="null"
      :width="800"
      :destroy-on-close="true">
      <div class="coverage-details">
        <p>{{ $t('strategyV2.backtest.excludedMembers', { count: excludedMembers.length }) }}</p>
        <a-table
          :columns="excludedMemberColumns"
          :data-source="excludedMembers"
          :row-key="(record, index) => `${record.symbol}:${record.frequency}:${index}`"
          size="small"
          :pagination="{ pageSize: 10, showLessItems: true, hideOnSinglePage: true, size: 'small' }"
          :scroll="{ y: 'min(50vh, 420px)' }" />
      </div>
    </a-modal>

    <div class="analysis-workspace">
      <div class="analysis-summary-column">
        <section v-if="hasDownsideRiskAnalysis" class="benchmark-analysis-card risk-analysis-card">
          <div class="benchmark-analysis-heading">
            <div class="benchmark-analysis-title">
              <h3>
                {{ $t('strategyV2.backtest.riskMetrics.title') }}
                <a-tooltip :title="$t('strategyV2.backtest.riskMetrics.subtitle')">
                  <a-icon
                    class="section-help-icon"
                    type="exclamation-circle"
                    tabindex="0"
                    :aria-label="$t('strategyV2.backtest.riskMetrics.subtitle')" />
                </a-tooltip>
              </h3>
            </div>
            <div class="benchmark-analysis-meta">
              <a-tag v-if="hasTailRiskAnalysis" class="analysis-accent-tag">
                {{ tailRiskStatusLabel }}
              </a-tag>
              <a-tag v-if="hasTailRiskAnalysis">
                {{ $t('strategyV2.backtest.riskMetrics.tailObservations', { count: result.tailRiskObservations || 0 }) }}
              </a-tag>
              <a-tag class="analysis-accent-tag">
                {{ $t('strategyV2.backtest.riskMetrics.periodsPerYear', { count: formatNumber(result.periodsPerYear, 0) }) }}
              </a-tag>
            </div>
          </div>
          <div class="benchmark-analysis-grid">
            <article v-for="item in riskMetricCards" :key="item.key" class="benchmark-analysis-metric">
              <span>
                {{ item.label }}
                <a-tooltip :title="item.hint"><a-icon type="info-circle" /></a-tooltip>
              </span>
              <strong :class="item.tone">{{ item.value }}</strong>
            </article>
          </div>
          <template v-if="hasTailRiskAnalysis">
            <h4 class="benchmark-analysis-subheading">
              {{ $t('strategyV2.backtest.riskMetrics.tailTitle') }}
              <a-tooltip :title="$t('strategyV2.backtest.riskMetrics.tailNote')">
                <a-icon
                  class="section-help-icon"
                  type="exclamation-circle"
                  tabindex="0"
                  :aria-label="$t('strategyV2.backtest.riskMetrics.tailNote')" />
              </a-tooltip>
            </h4>
            <div class="benchmark-analysis-grid benchmark-analysis-grid--advanced">
              <article v-for="item in tailRiskMetricCards" :key="item.key" class="benchmark-analysis-metric">
                <span>
                  {{ item.label }}
                  <a-tooltip :title="item.hint"><a-icon type="info-circle" /></a-tooltip>
                </span>
                <strong :class="item.tone">{{ item.value }}</strong>
              </article>
            </div>
          </template>
        </section>

        <section v-if="hasBenchmarkRelativeAnalysis" class="benchmark-analysis-card">
          <div class="benchmark-analysis-heading">
            <div class="benchmark-analysis-title">
              <h3>
                {{ $t('strategyV2.backtest.benchmarkMetrics.title') }}
                <a-tooltip :title="$t('strategyV2.backtest.benchmarkMetrics.subtitle')">
                  <a-icon
                    class="section-help-icon"
                    type="exclamation-circle"
                    tabindex="0"
                    :aria-label="$t('strategyV2.backtest.benchmarkMetrics.subtitle')" />
                </a-tooltip>
              </h3>
            </div>
            <div class="benchmark-analysis-meta">
              <a-tag class="analysis-accent-tag">
                {{ $t('strategyV2.backtest.benchmarkMetrics.observations', { count: benchmarkRelativeMetrics.observations || 0 }) }}
              </a-tag>
              <a-tag>{{ benchmarkRelativeMetrics.frequency || '-' }}</a-tag>
              <a-tooltip :title="$t('strategyV2.backtest.benchmarkMetrics.riskFreeHint')">
                <a-tag>
                  {{ $t('strategyV2.backtest.benchmarkMetrics.riskFreeRate', { value: formatMetricRate(benchmarkRelativeMetrics.riskFreeRate, false) }) }}
                </a-tag>
              </a-tooltip>
            </div>
          </div>
          <div class="benchmark-analysis-grid">
            <article v-for="item in benchmarkMetricCards" :key="item.key" class="benchmark-analysis-metric">
              <span>
                {{ item.label }}
                <a-tooltip :title="item.hint"><a-icon type="info-circle" /></a-tooltip>
              </span>
              <strong :class="item.tone">{{ item.value }}</strong>
            </article>
          </div>
          <template v-if="hasAdvancedBenchmarkMetrics">
            <h4 class="benchmark-analysis-subheading">
              {{ $t('strategyV2.backtest.benchmarkMetrics.advancedTitle') }}
              <a-tooltip :title="$t('strategyV2.backtest.benchmarkMetrics.assumption')">
                <a-icon
                  class="section-help-icon"
                  type="exclamation-circle"
                  tabindex="0"
                  :aria-label="$t('strategyV2.backtest.benchmarkMetrics.assumption')" />
              </a-tooltip>
            </h4>
            <div class="benchmark-analysis-grid benchmark-analysis-grid--advanced">
              <article v-for="item in advancedBenchmarkMetricCards" :key="item.key" class="benchmark-analysis-metric">
                <span>
                  {{ item.label }}
                  <a-tooltip :title="item.hint"><a-icon type="info-circle" /></a-tooltip>
                </span>
                <strong :class="item.tone">{{ item.value }}</strong>
              </article>
            </div>
          </template>
        </section>
      </div>

      <section class="chart-card">
        <div class="chart-heading">
          <div class="chart-title-group">
            <h3>
              {{ $t('strategyV2.backtest.portfolioDashboard') }}
              <a-tooltip :title="joinHelpText(benchmarkCaption, $t('strategyV2.backtest.chartInteractionHint'))">
                <a-icon
                  class="section-help-icon"
                  type="exclamation-circle"
                  tabindex="0"
                  :aria-label="joinHelpText(benchmarkCaption, $t('strategyV2.backtest.chartInteractionHint'))" />
              </a-tooltip>
            </h3>
            <div class="chart-context" :aria-label="$t('backtest.chartContext')">
              <span>{{ $t('strategyV2.backtest.strategyScope', { symbol: strategyScopeLabel }) }}</span>
              <span v-if="benchmarkScopeLabel">{{ $t('strategyV2.backtest.benchmarkScope', { symbol: benchmarkScopeLabel }) }}</span>
              <span>{{ chartFrequency }}</span>
              <span v-if="benchmarkScopeLabel && effectiveBenchmarkStatus !== 'available'" class="benchmark-note">{{ benchmarkCaption }}</span>
            </div>
          </div>
          <a-radio-group
            class="chart-scale-toggle"
            :value="equityScale"
            button-style="solid"
            size="small"
            :aria-label="$t('strategyV2.backtest.scaleMode')"
            @change="handleEquityScaleChange"
          >
            <a-radio-button value="value">{{ $t('strategyV2.backtest.linearScale') }}</a-radio-button>
            <a-radio-button value="log" :disabled="!logScaleAvailable">{{ $t('strategyV2.backtest.logScale') }}</a-radio-button>
          </a-radio-group>
        </div>
        <div ref="chart" class="portfolio-chart" role="img" />
      </section>
    </div>

    <div v-if="result.executionAssumptions" class="assumption-strip">
      <div>
        <span>{{ $t('strategyV2.backtest.engine') }}</span><strong>{{ $t('strategyV2.backtest.engineV2') }}</strong>
        <button v-if="result.executionAssumptions.equityModel" type="button" class="model-help-button" @click="modelHelpVisible = true">
          <a-icon type="info-circle" />{{ $t('strategyV2.backtest.modelHelp') }}
        </button>
      </div>
      <div><span>{{ $t('strategyV2.backtest.fillRule') }}</span><strong>{{ $t('strategyV2.backtest.fillRuleNextOpen') }}</strong></div>
      <div><span>{{ $t('strategyV2.backtest.dateRange') }}</span><strong>{{ formatDateRange(result.executionAssumptions) }}</strong></div>
      <div><span>{{ $t('backtest-center.initialCapital') }}</span><strong>{{ formatNumber(result.executionAssumptions.initialCapital) }}</strong></div>
      <div><span>{{ $t('backtest-center.leverage') }}</span><strong>{{ formatLeverage(result.executionAssumptions) }}</strong></div>
      <div><span>{{ $t('backtest-center.commission') }}</span><strong>{{ formatRate(result.executionAssumptions.commission) }}</strong></div>
      <div><span>{{ $t('backtest-center.slippage') }}</span><strong>{{ formatRate(result.executionAssumptions.slippage) }}</strong></div>
      <div><span>{{ $t('trading-assistant.costs.funding') }}</span><strong>{{ $t('backtest-center.fundingNotModeled') }}</strong></div>
    </div>

    <a-modal v-model="modelHelpVisible" :title="$t('strategyV2.backtest.equityModelTitle')" :footer="null" :width="560">
      <p class="model-help-copy">{{ $t('strategyV2.backtest.equityModelHint', { receivable: formatNumber(result.dividendReceivable || 0) }) }}</p>
    </a-modal>

    <a-tabs class="result-tabs" default-active-key="overview">
      <a-tab-pane key="overview" :tab="$t('strategyV2.backtest.tabs.overview')">
        <div class="overview-grid">
          <div class="overview-card">
            <span>
              {{ $t('strategyV2.backtest.ledgerCash') }}
              <a-tooltip :title="$t('strategyV2.backtest.ledgerCashHint')">
                <a-icon type="info-circle" />
              </a-tooltip>
            </span>
            <strong>{{ formatNumber(latestSnapshot.cash) }}</strong>
          </div>
          <div class="overview-card">
            <span>
              {{ $t('strategyV2.backtest.grossExposure') }}
              <a-tooltip :title="$t('strategyV2.backtest.grossExposureHint')">
                <a-icon type="info-circle" />
              </a-tooltip>
            </span>
            <strong>{{ formatRate(latestSnapshot.grossExposure) }}</strong>
          </div>
          <div class="overview-card">
            <span>
              {{ $t('strategyV2.backtest.netExposure') }}
              <a-tooltip :title="$t('strategyV2.backtest.netExposureHint')">
                <a-icon type="info-circle" />
              </a-tooltip>
            </span>
            <strong>{{ formatRate(latestSnapshot.netExposure) }}</strong>
          </div>
          <div class="overview-card">
            <span>
              {{ $t('strategyV2.backtest.feeDrag') }}
              <a-tooltip :title="$t('strategyV2.backtest.feeDragHint')">
                <a-icon type="info-circle" />
              </a-tooltip>
            </span>
            <strong class="negative">{{ formatRate(attribution.feeDrag) }}</strong>
          </div>
          <div class="overview-card">
            <span>{{ $t('strategyV2.backtest.executions') }}</span>
            <strong>{{ Number(result.totalExecutions || 0) }}</strong>
          </div>
          <div class="overview-card">
            <span>{{ $t('strategyV2.backtest.closedTrades') }}</span>
            <strong>{{ Number(result.totalTrades || 0) }}</strong>
          </div>
          <div class="overview-card">
            <span>{{ $t('backtest-center.metrics.winRate') }}</span>
            <strong>{{ formatTradeWinRate(result.winRate, result.totalTrades) }}</strong>
          </div>
          <div class="overview-card">
            <span>{{ $t('backtest-center.metrics.sharpe') }}</span>
            <strong>{{ formatNullableNumber(result.sharpeRatio) }}</strong>
          </div>
        </div>
        <div class="status-grid">
          <div v-for="name in orderStatuses" :key="name" class="status-card" :class="`status-${name}`">
            <span>{{ $t(`strategyV2.backtest.orderStatus.${name}`) }}</span>
            <strong>{{ Number((attribution.orderStatus || {})[name] || 0) }}</strong>
          </div>
        </div>
      </a-tab-pane>

      <a-tab-pane key="rebalances" :tab="$t('strategyV2.backtest.tabs.rebalances')">
        <a-empty v-if="!rebalanceRows.length" :description="$t('strategyV2.backtest.noRebalances')" />
        <a-table
          v-else
          :columns="rebalanceColumns"
          :data-source="rebalanceRows"
          :row-key="row => row._rowKey"
          size="small"
          :pagination="{ pageSize: 8 }"
          :scroll="{ x: 1100 }" />
      </a-tab-pane>

      <a-tab-pane key="holdings" :tab="$t('strategyV2.backtest.tabs.holdings')">
        <a-empty v-if="!holdingRows.length" :description="$t('strategyV2.backtest.noHoldings')" />
        <a-table
          v-else
          :columns="holdingColumns"
          :data-source="holdingRows"
          :row-key="(row, index) => `${row.time}-${row.symbol}-${index}`"
          size="small"
          :pagination="{ pageSize: 10 }"
          :scroll="{ x: 1050 }" />
      </a-tab-pane>

      <a-tab-pane key="closed" :tab="$t('strategyV2.backtest.tabs.tradesWithCount', { count: tradeRows.length })">
        <a-empty v-if="!tradeRows.length" :description="$t('strategyV2.backtest.noClosedTrades')" />
        <template v-else>
          <a-alert
            v-if="hasGridMatchedTrades"
            type="info"
            show-icon
            class="grid-accounting-alert"
            :message="$t('strategyV2.backtest.gridAccountingTitle')"
            :description="$t('strategyV2.backtest.gridAccountingHint')" />
          <a-table
            class="completed-trades-table"
            :columns="tradeColumns"
            :data-source="tradeRows"
            :row-key="(row, index) => row.id || index"
            size="small"
            :scroll="{ x: hasGridMatchedTrades ? 1850 : 1610 }"
            :pagination="{ pageSize: 8 }"
          />
        </template>
      </a-tab-pane>

      <a-tab-pane key="executions" :tab="$t('strategyV2.backtest.tabs.executionsWithCount', { count: executionRows.length })">
        <a-empty v-if="!executionRows.length" :description="$t('strategyV2.backtest.noExecutions')" />
        <a-table
          v-else
          :columns="executionColumns"
          :data-source="executionRows"
          :row-key="(row, index) => row.order_id || index"
          size="small"
          :scroll="{ x: 1395 }"
          :pagination="{ pageSize: 8 }" />
      </a-tab-pane>

      <a-tab-pane key="protection-events" :tab="$t('strategyV2.backtest.tabs.protectionEventsWithCount', { count: protectionRows.length })">
        <a-empty v-if="!protectionRows.length" :description="$t('strategyV2.backtest.noProtectionEvents')" />
        <a-table
          v-else
          :columns="protectionColumns"
          :data-source="protectionRows"
          :row-key="row => row._rowKey"
          size="small"
          :scroll="{ x: 980 }"
          :pagination="{ pageSize: 8 }" />
      </a-tab-pane>

      <a-tab-pane key="attribution" :tab="$t('strategyV2.backtest.tabs.attribution')">
        <a-table
          :columns="attributionColumns"
          :data-source="attribution.symbols || []"
          row-key="symbol"
          size="small"
          :pagination="{ pageSize: 10 }"
          :scroll="{ x: 900 }" />
      </a-tab-pane>

      <a-tab-pane key="audit" :tab="$t('strategyV2.backtest.tabs.audit')">
        <div class="audit-summary" :class="auditPassed ? 'passed' : 'failed'">
          <a-icon :type="auditPassed ? 'safety-certificate' : 'warning'" />
          <div><strong>{{ auditPassed ? $t('strategyV2.backtest.auditPassed') : $t('strategyV2.backtest.auditFailed') }}</strong><span>{{ $t('strategyV2.backtest.auditScope') }}</span></div>
        </div>
        <a-table
          :columns="ledgerColumns"
          :data-source="result.orderLedger || []"
          row-key="orderId"
          size="small"
          :pagination="{ pageSize: 10 }"
          :scroll="{ x: 1300 }" />
      </a-tab-pane>
    </a-tabs>

    <section v-if="hasTradeReview" class="trade-review-card">
      <div class="trade-review-heading">
        <div>
          <h3>
            {{ $t(isPortfolioStrategy ? 'strategyV2.backtest.portfolioReviewOverview' : 'strategyV2.backtest.tradeReviewOverview') }}
            <a-tooltip :title="$t('backtestReplay.historyHint')">
              <a-icon
                class="section-help-icon"
                type="exclamation-circle"
                tabindex="0"
                :aria-label="$t('backtestReplay.historyHint')" />
            </a-tooltip>
          </h3>
        </div>
        <a-select
          v-if="reviewSymbols.length > 1"
          v-model="activeReviewSymbol"
          size="small"
          class="review-symbol-select">
          <a-select-option v-for="symbol in reviewSymbols" :key="symbol" :value="symbol" :title="instrumentLabel(symbol)">
            {{ instrumentLabel(symbol) }}
          </a-select-option>
        </a-select>
      </div>
      <div v-if="isPortfolioStrategy && portfolioContributionRows.length" class="portfolio-contribution-panel">
        <div class="contribution-heading">
          <strong>{{ $t('strategyV2.backtest.symbolContribution') }}</strong>
          <span>{{ $t('strategyV2.backtest.symbolContributionHint') }}</span>
        </div>
        <div class="contribution-list">
          <button
            v-for="item in portfolioContributionRows"
            :key="item.symbol"
            type="button"
            class="contribution-item"
            :class="{ active: item.symbol === effectiveReviewSymbol }"
            @click="activeReviewSymbol = item.symbol"
          >
            <span class="contribution-symbol">
              <span class="contribution-symbol-text" :title="instrumentLabel(item.symbol)">
                {{ item.symbol }}
                <small v-if="companyName(item.symbol)" class="instrument-company">{{ companyName(item.symbol) }}</small>
              </span>
              <a-tag v-if="item.hasOpenPosition" class="open-position-tag">
                {{ $t('strategyV2.backtest.status.open_position_only') }}
              </a-tag>
            </span>
            <span><small>{{ $t('strategyV2.backtest.closedTrades') }}</small><b>{{ item.trades }}</b></span>
            <span>
              <small>{{ $t(item.hasOpenPosition && !item.trades ? 'backtest-center.quantity' : 'backtest-center.metrics.winRate') }}</small>
              <b>{{ item.hasOpenPosition && !item.trades ? formatNumber(item.positionQuantity, 4) : formatTradeWinRate(item.winRate, item.trades) }}</b>
            </span>
            <span>
              <small>{{ $t(item.hasOpenPosition && !item.trades ? 'strategyV2.backtest.unrealizedProfit' : 'strategyV2.backtest.tradeReviewProfit') }}</small>
              <b :class="profitTone(item.profit)">{{ formatSignedNumber(item.profit) }}</b>
            </span>
            <a-icon :type="item.hasSnapshot ? 'line-chart' : 'info-circle'" />
          </button>
        </div>
      </div>
      <div class="review-facts">
        <div :title="instrumentLabel(effectiveReviewSymbol)"><span>{{ $t('backtest-center.symbol') }}</span><strong>{{ effectiveReviewSymbol }}</strong><small v-if="companyName(effectiveReviewSymbol)" class="instrument-company">{{ companyName(effectiveReviewSymbol) }}</small></div>
        <div><span>{{ $t('strategyV2.backtest.closedTrades') }}</span><strong>{{ reviewTrades.length }}</strong></div>
        <div><span>{{ $t('strategyV2.backtest.tradeReviewTimeframe') }}</span><strong>{{ reviewTimeframe }}</strong></div>
        <div><span>{{ $t(activeContributionRow && activeContributionRow.hasOpenPosition && !reviewTrades.length ? 'strategyV2.backtest.unrealizedProfit' : 'strategyV2.backtest.tradeReviewProfit') }}</span><strong :class="profitTone(reviewProfit)">{{ formatSignedNumber(reviewProfit) }}</strong></div>
        <div><span>{{ $t('strategyV2.backtest.tradeReviewRange') }}</span><strong>{{ reviewDateRange }}</strong></div>
      </div>
      <div v-if="canRenderTradeReview" class="inline-review-chart">
        <kline-chart
          :key="reviewChartKey"
          ref="reviewChart"
          :symbol="reviewInstrument.symbol"
          :market="reviewInstrument.market"
          :exchange-id="reviewInstrument.exchangeId"
          :market-type="reviewInstrument.marketType"
          :timeframe="reviewTimeframe"
          :initial-before-time="reviewWindow.beforeTime"
          :initial-limit="reviewWindow.limit"
          :initial-rows="reviewRows"
          :data-loader="runId ? loadReviewPage : null"
          :price-axis-width="80"
          :theme="isDark ? 'dark' : 'light'"
          :active-indicators="reviewIndicators"
          :show-indicator-toolbar="true"
          :realtime-enabled="false"
          :full-width="true"
          @load="renderReviewMarkers"
          @indicator-toggle="handleReviewIndicatorToggle"
          @indicators-updated="renderReviewMarkers"
          @indicators-loading="onReviewIndicatorsLoading"
          @indicator-error="reviewIndicatorError = $event.name"
          @crosshair-change="reviewCandleTimestamp = $event"
        >
          <template #indicator-controls>
            <replay-indicator-picker :indicators="reviewIndicators" :running="reviewIndicatorsLoading" :is-dark="isDark" @change="handleReviewIndicatorToggle" />
          </template>
          <template #candle-detail>
            <span v-if="!activeReviewMarkers.length">{{ $t('strategyV2.backtest.hoverExecutionHint') }}</span>
            <span v-for="marker in activeReviewMarkers" :key="reviewMarkerKey(marker)" class="review-candle-fill">
              <strong :class="marker.kind === 'entry' ? 'positive' : 'negative'">{{ reviewMarkerLabel(marker) }}</strong>
              {{ formatDate(marker.firstTime) }} ·
              {{ $t(marker.count > 1 ? 'strategyV2.backtest.averageFillPrice' : (marker.kind === 'entry' ? 'backtest-center.tradeColumns.entryPrice' : 'backtest-center.tradeColumns.exitPrice')) }} {{ formatReviewPrice(marker.price) }} {{ marker.currency || reviewCurrency }} ·
              {{ $t('backtest-center.quantity') }} {{ marker.quantity == null ? '—' : Number(marker.quantity).toLocaleString($i18n.locale, { maximumFractionDigits: 8 }) }} ·
              {{ $t('strategyV2.backtest.filledNotional') }} {{ marker.notional == null ? '—' : formatNumber(marker.notional) }} {{ marker.notional == null ? '' : (marker.currency || reviewCurrency) }}
            </span>
          </template>
        </kline-chart>
      </div>
      <a-empty
        v-else
        class="review-snapshot-empty"
        :description="$t('strategyV2.backtest.tradeReviewSnapshotMissing')" />
      <p v-if="reviewSource === 'historical_market_data'" class="review-source-note">{{ $t('backtestReplay.refetchedHistory') }}</p>
      <a-alert v-if="reviewIndicatorError" type="error" show-icon :message="`${$t('dashboard.indicator.error.runIndicatorFailed')}: ${reviewIndicatorError}`" />
    </section>

  </div>
</template>

<script>
import * as echarts from 'echarts'
import moment from 'moment'
import KlineChart from '@/views/indicator-analysis/components/KlineChart.vue'
import ReplayIndicatorPicker from './ReplayIndicatorPicker.vue'
import request from '@/utils/request'
import {
  buildAggregateTradeReview,
  buildTradeReviewMarkers,
  buildTradeReviewWindow,
  calculateTradeValueUsd,
  findNearestBarIndex,
  normalizeTradeReviewSymbol
} from '@/utils/tradeReview'
import { timestampMillisecondsUtc } from '@/utils/utcInstant'
import { formatTradeWinRate, formatVisibleWeights } from './portfolioResultFormatters'
import { formatBacktestTime } from '@/utils/userTime'
import { translateStrategyRuntimeError } from '@/utils/strategyRuntimeError'
import { inferMarketPricePrecision } from '@/utils/marketPricePrecision.mjs'

export default {
  name: 'PortfolioResult',
  components: { KlineChart, ReplayIndicatorPicker },
  props: {
    result: { type: Object, required: true },
    runId: { type: Number, default: 0 },
    runTimeframe: { type: String, default: '' },
    isDark: { type: Boolean, default: false }
  },
  data () {
    return {
      chart: null,
      resizeObserver: null,
      activeReviewSymbol: '',
      reviewMarkerTimer: null,
      modelHelpVisible: false,
      coverageDetailsVisible: false,
      reviewCandleTimestamp: null,
      reviewIndicators: [],
      reviewIndicatorsLoading: false,
      reviewIndicatorError: '',
      loadedReviewRows: [],
      reviewSource: '',
      equityScale: 'value',
      orderStatuses: ['filled', 'partial', 'deferred', 'rejected']
    }
  },
  computed: {
    reviewDetailMarkers () {
      return buildTradeReviewMarkers({ executions: this.reviewExecutions, trades: this.reviewTrades, symbol: this.effectiveReviewSymbol, candleRows: this.loadedReviewRows, timeframe: this.reviewTimeframe, maxMarkers: Number.MAX_SAFE_INTEGER })
    },
    activeReviewMarkers () {
      return this.reviewDetailMarkers.filter(marker => marker.timestamp === this.reviewCandleTimestamp)
    },
    reviewCurrency () {
      return { HKStock: 'HKD', USStock: 'USD', AShare: 'CNY', AStock: 'CNY', CNStock: 'CNY' }[this.reviewInstrument.market] || ''
    },
    excludedMembers () { return (this.result.diagnostics && this.result.diagnostics.symbolsSkipped) || [] },
    excludedMemberColumns () {
      return [
        { title: this.$t('backtest-center.symbol'), dataIndex: 'symbol', width: 180, customRender: this.renderInstrument },
        {
          title: this.$t('strategyV2.backtest.exclusionReason'),
          dataIndex: 'reason',
          customRender: (reason, row) => {
            const message = translateStrategyRuntimeError(reason, key => this.$t(key))
            return row.requiredBars ? `${message} (${row.availableBars}/${row.requiredBars})` : message
          }
        }
      ]
    },
    auditPassed () { return Boolean(this.result.audit && this.result.audit.passed) },
    legacyBackfilled () { return Boolean(this.result.compatibility && this.result.compatibility.legacyBackfill) },
    initialCapital () {
      return Number(
        this.result.initialCapital ||
        (this.result.executionAssumptions && this.result.executionAssumptions.initialCapital) ||
        0
      )
    },
    attribution () {
      const source = this.result.attribution && typeof this.result.attribution === 'object'
        ? this.result.attribution
        : {}
      const executions = this.result.executions || this.result.rawTrades || []
      const recordedCommission = Number(this.result.totalCommission)
      const totalCommission = Number.isFinite(recordedCommission)
        ? recordedCommission
        : executions.reduce((sum, item) => sum + Number(item.commission || 0), 0)
      const feeDrag = source.feeDrag !== undefined && source.feeDrag !== null
        ? source.feeDrag
        : (this.initialCapital > 0 ? totalCommission / this.initialCapital : 0)
      const savedStatuses = source.orderStatus && typeof source.orderStatus === 'object'
        ? source.orderStatus
        : null
      const orderStatus = savedStatuses || executions.reduce((counts, item) => {
        const status = this.orderStatuses.includes(item.status) ? item.status : 'filled'
        counts[status] += 1
        return counts
      }, { filled: 0, partial: 0, deferred: 0, rejected: 0 })
      return { ...source, feeDrag, orderStatus }
    },
    isPortfolioStrategy () {
      return Boolean(this.result.manifest && this.result.manifest.strategyType === 'portfolio')
    },
    trustTone () {
      if (this.result.liquidated || this.result.legacyInsolventContinuation) return 'is-error'
      if (!this.auditPassed) return 'is-error'
      return this.result.resultStatus === 'completed_trades' ? 'is-success' : 'is-warning'
    },
    statusLabel () { return this.$t(`strategyV2.backtest.status.${this.result.resultStatus || 'unknown'}`) },
    statusHint () { return this.$t(`strategyV2.backtest.status.${this.result.resultStatus || 'unknown'}Hint`) },
    benchmarkCaption () {
      if (this.effectiveBenchmarkStatus === 'partial') {
        const item = this.result.benchmark || {}
        return this.$t('strategyV2.backtest.benchmarkPartial', {
          symbol: item.symbol || '-',
          end: this.formatDate(this.benchmarkCoverageEnd)
        })
      }
      if (this.effectiveBenchmarkStatus !== 'available') return this.$t('strategyV2.backtest.benchmarkUnavailable')
      const item = this.result.benchmark || {}
      return this.$t('strategyV2.backtest.comparedWith', { symbol: item.symbol || '-' })
    },
    strategyScopeLabel () {
      const manifest = this.result.manifest || {}
      const universe = manifest.universe || {}
      const instruments = Array.isArray(universe.instruments) ? universe.instruments : []
      if (universe.reference) return universe.reference
      if (instruments.length === 1) return this.formatInstrumentSpec(instruments[0])
      if (instruments.length > 1) return this.$t('strategyV2.symbolCount', { count: instruments.length })
      return this.reviewSymbols[0] || '-'
    },
    benchmarkScopeLabel () {
      return this.result.benchmark ? this.formatInstrumentSpec(this.result.benchmark) : ''
    },
    chartFrequency () {
      return (this.result.manifest && this.result.manifest.primaryFrequency) || '-'
    },
    logScaleAvailable () {
      const rows = [...(this.result.equityCurve || []), ...this.benchmarkCurveRows]
      return rows.length > 0 && rows.every(item => {
        const value = Number(item && item.value)
        return Number.isFinite(value) && value > 0
      })
    },
    benchmarkCoverageEnd () {
      return this.result.benchmarkCoverageEnd ||
        (this.result.dataProvenance && this.result.dataProvenance.benchmark && this.result.dataProvenance.benchmark.lastBar) ||
        null
    },
    effectiveBenchmarkStatus () {
      const status = this.result.benchmarkStatus || 'unavailable'
      if (status !== 'available') return status
      const curve = this.result.equityCurve || []
      const equityEnd = curve.length ? timestampMillisecondsUtc(curve[curve.length - 1].time) : null
      const coverageEnd = timestampMillisecondsUtc(this.benchmarkCoverageEnd)
      return Number.isFinite(equityEnd) && Number.isFinite(coverageEnd) && coverageEnd < equityEnd
        ? 'partial'
        : status
    },
    benchmarkCurveRows () {
      const rows = this.result.benchmarkCurve || []
      const coverageEnd = timestampMillisecondsUtc(this.benchmarkCoverageEnd)
      if (!Number.isFinite(coverageEnd)) return rows
      return rows.filter(item => {
        const time = timestampMillisecondsUtc(item && item.time)
        return Number.isFinite(time) && time <= coverageEnd
      })
    },
    hasBenchmarkMetrics () {
      if (!['available', 'partial'].includes(this.effectiveBenchmarkStatus)) return false
      return Number.isFinite(Number(this.result.benchmarkTotalReturn)) &&
        Number.isFinite(Number(this.result.excessReturn)) &&
        this.benchmarkCurveRows.length > 0
    },
    benchmarkRelativeMetrics () {
      const metrics = this.result.benchmarkRelativeMetrics
      return metrics && typeof metrics === 'object' ? metrics : {}
    },
    hasBenchmarkRelativeAnalysis () {
      return Number(this.benchmarkRelativeMetrics.observations || 0) > 0
    },
    hasDownsideRiskAnalysis () {
      return [
        'sortinoRatio',
        'calmarRatio',
        'annualizedDownsideDeviation',
        'maxDrawdownDurationDays',
        'maxDrawdownRecoveryDays',
        'recoveryFactor',
        'tailRiskStatus',
        'valueAtRisk95',
        'omegaRatio'
      ].some(key => this.result[key] !== undefined)
    },
    hasTailRiskAnalysis () {
      return [
        'tailRiskStatus',
        'valueAtRisk95',
        'valueAtRisk99',
        'omegaRatio',
        'tailRatio',
        'skewness',
        'kurtosis'
      ].some(key => this.result[key] !== undefined)
    },
    tailRiskStatusLabel () {
      return this.tailRiskMetricStatus(this.result.tailRiskStatus)
    },
    riskMetricCards () {
      const recoveryTime = this.result.maxDrawdownRecoveryTime
      const recovered = this.result.maxDrawdownRecovered === true
      return [
        {
          key: 'sortino',
          label: this.$t('strategyV2.backtest.riskMetrics.sortino'),
          value: this.formatMetricNumber(this.result.sortinoRatio),
          detail: this.benchmarkMetricStatus(null, this.result.sortinoRatio),
          hint: this.$t('strategyV2.backtest.riskMetrics.sortinoHint'),
          tone: this.metricTone(this.result.sortinoRatio)
        },
        {
          key: 'calmar',
          label: this.$t('strategyV2.backtest.riskMetrics.calmar'),
          value: this.formatMetricNumber(this.result.calmarRatio),
          detail: this.benchmarkMetricStatus(null, this.result.calmarRatio),
          hint: this.$t('strategyV2.backtest.riskMetrics.calmarHint'),
          tone: this.metricTone(this.result.calmarRatio)
        },
        {
          key: 'downsideDeviation',
          label: this.$t('strategyV2.backtest.riskMetrics.annualizedDownsideDeviation'),
          value: this.formatNullablePercent(this.result.annualizedDownsideDeviation, false),
          detail: this.$t('strategyV2.backtest.riskMetrics.annualized'),
          hint: this.$t('strategyV2.backtest.riskMetrics.annualizedDownsideDeviationHint'),
          tone: ''
        },
        {
          key: 'recoveryFactor',
          label: this.$t('strategyV2.backtest.riskMetrics.recoveryFactor'),
          value: this.formatMetricMultiple(this.result.recoveryFactor),
          detail: this.benchmarkMetricStatus(null, this.result.recoveryFactor),
          hint: this.$t('strategyV2.backtest.riskMetrics.recoveryFactorHint'),
          tone: this.metricTone(this.result.recoveryFactor)
        },
        {
          key: 'drawdownDuration',
          label: this.$t('strategyV2.backtest.riskMetrics.maxDrawdownDuration'),
          value: this.formatDurationDays(this.result.maxDrawdownDurationDays),
          detail: this.$t('strategyV2.backtest.riskMetrics.longestEpisode'),
          hint: this.$t('strategyV2.backtest.riskMetrics.maxDrawdownDurationHint'),
          tone: ''
        },
        {
          key: 'drawdownRecovery',
          label: this.$t('strategyV2.backtest.riskMetrics.maxDrawdownRecovery'),
          value: this.formatDurationDays(this.result.maxDrawdownRecoveryDays),
          detail: recovered
            ? (recoveryTime
                ? this.$t('strategyV2.backtest.riskMetrics.recoveredAt', { date: this.formatDate(recoveryTime) })
                : this.$t('strategyV2.backtest.riskMetrics.noRecoveryNeeded'))
            : this.$t('strategyV2.backtest.riskMetrics.notRecovered'),
          hint: this.$t('strategyV2.backtest.riskMetrics.maxDrawdownRecoveryHint'),
          tone: recovered ? 'positive' : 'negative'
        }
      ]
    },
    tailRiskMetricCards () {
      const status95 = this.result.valueAtRisk95Status
      const status99 = this.result.valueAtRisk99Status
      const cards = [
        ['valueAtRisk95', 'valueAtRisk95', status95, 'rate', 'loss'],
        ['cvar95', 'cvar95', status95, 'rate', 'loss'],
        ['valueAtRisk99', 'valueAtRisk99', status99, 'rate', 'loss'],
        ['cvar99', 'cvar99', status99, 'rate', 'loss'],
        ['parametricVaR95', 'parametricVaR95', status95, 'rate', 'loss'],
        ['parametricVaR99', 'parametricVaR99', status99, 'rate', 'loss'],
        ['omegaRatio', 'omegaRatio', null, 'number', 'ratio'],
        ['tailRatio', 'tailRatio', null, 'number', 'ratio'],
        ['skewness', 'skewness', null, 'number', 'signed'],
        ['kurtosis', 'kurtosis', null, 'number', 'neutral']
      ]
      return cards.map(([key, resultKey, status, format, tone]) => {
        const value = this.result[resultKey]
        return {
          key,
          label: this.$t(`strategyV2.backtest.riskMetrics.${key}`),
          value: format === 'rate' ? this.formatMetricRate(value, false) : this.formatMetricNumber(value),
          detail: this.tailRiskMetricStatus(status, value),
          hint: this.$t(`strategyV2.backtest.riskMetrics.${key}Hint`),
          tone: tone === 'loss'
            ? (this.hasMetricValue(value) && Number(value) > 0 ? 'negative' : '')
            : tone === 'ratio'
              ? this.thresholdRatioTone(value)
              : tone === 'signed'
                ? this.metricTone(value)
                : ''
        }
      })
    },
    hasAdvancedBenchmarkMetrics () {
      return [
        'mSquared',
        'mSquaredAlpha',
        'upBeta',
        'downBeta',
        'betaSpread',
        'battingAverage',
        'outperformancePayoffRatio'
      ].some(key => this.benchmarkRelativeMetrics[key] !== undefined)
    },
    advancedBenchmarkMetricCards () {
      const metrics = this.benchmarkRelativeMetrics
      return [
        {
          key: 'mSquared',
          label: this.$t('strategyV2.backtest.benchmarkMetrics.mSquared'),
          value: this.formatMetricRate(metrics.mSquared),
          detail: this.benchmarkMetricStatus(metrics.mSquaredStatus, metrics.mSquared),
          hint: this.$t('strategyV2.backtest.benchmarkMetrics.mSquaredHint'),
          tone: this.metricTone(metrics.mSquared)
        },
        {
          key: 'mSquaredAlpha',
          label: this.$t('strategyV2.backtest.benchmarkMetrics.mSquaredAlpha'),
          value: this.formatMetricRate(metrics.mSquaredAlpha),
          detail: this.benchmarkMetricStatus(metrics.mSquaredStatus, metrics.mSquaredAlpha),
          hint: this.$t('strategyV2.backtest.benchmarkMetrics.mSquaredAlphaHint'),
          tone: this.metricTone(metrics.mSquaredAlpha)
        },
        {
          key: 'upBeta',
          label: this.$t('strategyV2.backtest.benchmarkMetrics.upBeta'),
          value: this.formatMetricNumber(metrics.upBeta),
          detail: this.$t('strategyV2.backtest.benchmarkMetrics.periods', { count: metrics.upMarketPeriods || 0 }),
          hint: this.$t('strategyV2.backtest.benchmarkMetrics.upBetaHint'),
          tone: ''
        },
        {
          key: 'downBeta',
          label: this.$t('strategyV2.backtest.benchmarkMetrics.downBeta'),
          value: this.formatMetricNumber(metrics.downBeta),
          detail: this.$t('strategyV2.backtest.benchmarkMetrics.periods', { count: metrics.downMarketPeriods || 0 }),
          hint: this.$t('strategyV2.backtest.benchmarkMetrics.downBetaHint'),
          tone: ''
        },
        {
          key: 'betaSpread',
          label: this.$t('strategyV2.backtest.benchmarkMetrics.betaSpread'),
          value: this.formatMetricNumber(metrics.betaSpread),
          detail: this.benchmarkMetricStatus(metrics.dualBetaStatus, metrics.betaSpread),
          hint: this.$t('strategyV2.backtest.benchmarkMetrics.betaSpreadHint'),
          tone: this.metricTone(metrics.betaSpread)
        },
        {
          key: 'battingAverage',
          label: this.$t('strategyV2.backtest.benchmarkMetrics.battingAverage'),
          value: this.formatMetricRate(metrics.battingAverage, false),
          detail: this.$t('strategyV2.backtest.benchmarkMetrics.outperformancePeriods', {
            wins: metrics.outperformancePeriods || 0,
            losses: metrics.underperformancePeriods || 0
          }),
          hint: this.$t('strategyV2.backtest.benchmarkMetrics.battingAverageHint'),
          tone: ''
        },
        {
          key: 'outperformancePayoffRatio',
          label: this.$t('strategyV2.backtest.benchmarkMetrics.outperformancePayoffRatio'),
          value: this.formatMetricMultiple(metrics.outperformancePayoffRatio),
          detail: this.benchmarkMetricStatus(metrics.battingStatus, metrics.outperformancePayoffRatio),
          hint: this.$t('strategyV2.backtest.benchmarkMetrics.outperformancePayoffRatioHint'),
          tone: ''
        }
      ]
    },
    benchmarkMetricCards () {
      const metrics = this.benchmarkRelativeMetrics
      return [
        {
          key: 'informationRatio',
          label: this.$t('strategyV2.backtest.benchmarkMetrics.informationRatio'),
          value: this.formatMetricNumber(metrics.informationRatio),
          detail: metrics.classification
            ? this.$t(`strategyV2.backtest.benchmarkMetrics.classification.${metrics.classification}`)
            : this.benchmarkMetricStatus(metrics.status),
          hint: this.$t('strategyV2.backtest.benchmarkMetrics.informationRatioHint'),
          tone: this.metricTone(metrics.informationRatio)
        },
        {
          key: 'beta',
          label: this.$t('strategyV2.backtest.benchmarkMetrics.beta'),
          value: this.formatMetricNumber(metrics.beta),
          detail: this.benchmarkMetricStatus(metrics.betaStatus, metrics.beta),
          hint: this.$t('strategyV2.backtest.benchmarkMetrics.betaHint'),
          tone: ''
        },
        {
          key: 'alpha',
          label: this.$t('strategyV2.backtest.benchmarkMetrics.alpha'),
          value: this.formatMetricRate(metrics.alphaAnnualized),
          detail: this.benchmarkMetricStatus(metrics.betaStatus, metrics.alphaAnnualized),
          hint: this.$t('strategyV2.backtest.benchmarkMetrics.alphaHint'),
          tone: this.metricTone(metrics.alphaAnnualized)
        },
        {
          key: 'treynor',
          label: this.$t('strategyV2.backtest.benchmarkMetrics.treynor'),
          value: this.formatMetricNumber(metrics.treynorRatio),
          detail: this.benchmarkMetricStatus(metrics.treynorStatus, metrics.treynorRatio),
          hint: this.$t('strategyV2.backtest.benchmarkMetrics.treynorHint'),
          tone: this.metricTone(metrics.treynorRatio)
        },
        {
          key: 'correlation',
          label: this.$t('strategyV2.backtest.benchmarkMetrics.correlation'),
          value: this.formatMetricNumber(metrics.correlation),
          detail: this.benchmarkMetricStatus(metrics.correlationStatus, metrics.correlation),
          hint: this.$t('strategyV2.backtest.benchmarkMetrics.correlationHint'),
          tone: ''
        },
        {
          key: 'rSquared',
          label: this.$t('strategyV2.backtest.benchmarkMetrics.rSquared'),
          value: this.formatMetricRate(metrics.rSquared, false),
          detail: this.benchmarkMetricStatus(metrics.correlationStatus, metrics.rSquared),
          hint: this.$t('strategyV2.backtest.benchmarkMetrics.rSquaredHint'),
          tone: ''
        },
        {
          key: 'upCapture',
          label: this.$t('strategyV2.backtest.benchmarkMetrics.upCapture'),
          value: this.formatMetricRate(metrics.upCapture, false),
          detail: this.$t('strategyV2.backtest.benchmarkMetrics.periods', { count: metrics.upMarketPeriods || 0 }),
          hint: this.$t('strategyV2.backtest.benchmarkMetrics.upCaptureHint'),
          tone: ''
        },
        {
          key: 'downCapture',
          label: this.$t('strategyV2.backtest.benchmarkMetrics.downCapture'),
          value: this.formatMetricRate(metrics.downCapture, false),
          detail: this.$t('strategyV2.backtest.benchmarkMetrics.periods', { count: metrics.downMarketPeriods || 0 }),
          hint: this.$t('strategyV2.backtest.benchmarkMetrics.downCaptureHint'),
          tone: ''
        },
        {
          key: 'captureRatio',
          label: this.$t('strategyV2.backtest.benchmarkMetrics.captureRatio'),
          value: this.formatMetricMultiple(metrics.captureRatio),
          detail: this.benchmarkMetricStatus(metrics.captureStatus, metrics.captureRatio),
          hint: this.$t('strategyV2.backtest.benchmarkMetrics.captureRatioHint'),
          tone: ''
        }
      ]
    },
    metrics () {
      return [
        { key: 'return', label: this.$t('backtest-center.metrics.totalReturn'), value: this.formatPercent(this.result.totalReturn), tone: this.profitTone(this.result.totalReturn), hint: this.$t('strategyV2.backtest.totalReturnHint') },
        { key: 'benchmark', label: this.$t('strategyV2.backtest.benchmarkReturn'), value: this.hasBenchmarkMetrics ? this.formatPercent(this.result.benchmarkTotalReturn) : '-', tone: this.hasBenchmarkMetrics ? this.profitTone(this.result.benchmarkTotalReturn) : '', hint: this.$t('strategyV2.backtest.benchmarkReturnHint') },
        { key: 'excess', label: this.$t('strategyV2.backtest.excessReturn'), value: this.hasBenchmarkMetrics ? this.formatPercentagePointValue(this.result.excessReturn) : '-', tone: this.hasBenchmarkMetrics ? this.profitTone(this.result.excessReturn) : '', hint: this.$t('strategyV2.backtest.excessReturnHint') },
        { key: 'drawdown', label: this.$t('backtest-center.metrics.maxDrawdown'), value: this.formatNullablePercent(this.result.maxDrawdown), tone: this.result.maxDrawdown === null || this.result.maxDrawdown === undefined ? '' : 'negative', hint: this.$t('strategyV2.backtest.maxDrawdownHint') },
        { key: 'equity', label: this.$t('strategyV2.backtest.finalEquity'), value: this.formatNumber(this.endingEquity), tone: '', hint: this.$t('strategyV2.backtest.finalEquityHint') },
        { key: 'fees', label: this.$t('strategyV2.backtest.feeDrag'), value: this.formatRate(this.attribution.feeDrag), tone: Number(this.attribution.feeDrag || 0) > 0 ? 'negative' : '', hint: this.$t('strategyV2.backtest.feeDragHint') }
      ]
    },
    endingEquity () {
      const curve = this.result.equityCurve || []
      const last = curve[curve.length - 1] || {}
      const value = Number(last.value)
      return Number.isFinite(value) ? value : this.initialCapital
    },
    latestSnapshot () {
      const snapshots = Array.isArray(this.result.holdingSnapshots) ? this.result.holdingSnapshots : []
      const rows = snapshots.length ? snapshots : (this.result.equityCurve || [])
      return rows[rows.length - 1] || {}
    },
    rebalanceRows () {
      const protectionReasons = (this.result.protectionEvents || []).reduce((groups, event) => {
        const time = String((event && event.time) || '')
        if (!groups[time]) groups[time] = []
        groups[time].push(event.reason)
        return groups
      }, {})
      const rows = (this.result.rebalanceRecords || []).map((row, index) => ({
        ...row,
        _rowKey: `${row.time || 'execution'}:${index}`
      }))
      for (let index = rows.length - 1; index >= 0; index -= 1) {
        const row = rows[index]
        if (row.recordType) continue
        const reasons = protectionReasons[String(row.time || '')] || []
        const hasNonZeroTarget = Object.values(row.targetWeights || {}).some(value => Math.abs(Number(value || 0)) > 1e-12)
        if (!hasNonZeroTarget && reasons.length) {
          row.recordType = 'protection'
          row.reasons = [reasons.pop()]
        }
      }
      return rows
    },
    holdingRows () {
      return (this.result.holdingSnapshots || []).flatMap(snapshot => Object.keys(snapshot.positions || {}).map(symbol => ({ time: snapshot.time, symbol, ...snapshot.positions[symbol], cash: snapshot.cash, grossExposure: snapshot.grossExposure, netExposure: snapshot.netExposure }))).reverse()
    },
    tradeRows () { return this.result.closedTrades || this.result.trades || [] },
    protectionRows () {
      return (this.result.protectionEvents || []).map((row, index) => ({
        ...row,
        _rowKey: `${row.time || 'protection'}:${row.symbol || ''}:${row.reason || ''}:${index}`
      }))
    },
    reviewSymbols () {
      const snapshots = this.result.reviewCandles && typeof this.result.reviewCandles === 'object'
        ? Object.keys(this.result.reviewCandles)
        : []
      const attributed = Array.isArray(this.attribution.symbols)
        ? this.attribution.symbols.map(row => String((row && row.symbol) || ''))
        : []
      return [...new Set([
        ...this.tradeRows.map(row => normalizeTradeReviewSymbol(row && row.symbol)),
        ...attributed.map(normalizeTradeReviewSymbol),
        ...snapshots.map(normalizeTradeReviewSymbol)
      ].filter(Boolean))]
    },
    effectiveReviewSymbol () {
      return this.reviewSymbols.includes(this.activeReviewSymbol)
        ? this.activeReviewSymbol
        : (this.reviewSymbols[0] || '')
    },
    reviewTrades () {
      return this.tradeRows.filter(row => normalizeTradeReviewSymbol(row && row.symbol) === this.effectiveReviewSymbol)
    },
    reviewMarkerTrades () {
      return this.sampleReviewRows(this.reviewTrades, 160)
    },
    reviewExecutions () {
      return (this.result.executions || this.result.rawTrades || []).filter(row => {
        return normalizeTradeReviewSymbol(row && row.symbol) === this.effectiveReviewSymbol
      })
    },
    reviewMarkerExecutions () {
      return this.sampleReviewRows(this.reviewExecutions, 240)
    },
    hasTradeReview () {
      return this.isPortfolioStrategy
        ? this.portfolioContributionRows.length > 0
        : this.reviewTrades.length > 0
    },
    portfolioContributionRows () {
      if (!this.isPortfolioStrategy) return []
      const attributed = new Map()
      ;(this.attribution.symbols || []).forEach(row => {
        const symbol = normalizeTradeReviewSymbol(row && row.symbol)
        if (!symbol) return
        const saved = attributed.get(symbol) || {}
        attributed.set(symbol, {
          ...saved,
          ...row,
          symbol,
          realizedProfit: Number(saved.realizedProfit || 0) + Number(row.realizedProfit || 0),
          unrealizedProfit: Number(saved.unrealizedProfit || 0) + Number(row.unrealizedProfit || 0),
          commission: Number(saved.commission || 0) + Number(row.commission || 0),
          netContribution: Number(saved.netContribution || 0) + Number(row.netContribution || 0)
        })
      })
      const positions = new Map()
      Object.entries(this.result.positions || {}).forEach(([rawSymbol, row]) => {
        const symbol = normalizeTradeReviewSymbol(rawSymbol)
        if (!symbol || !row || typeof row !== 'object') return
        positions.set(symbol, row)
      })
      const snapshots = this.result.reviewCandles && typeof this.result.reviewCandles === 'object'
        ? this.result.reviewCandles
        : {}
      return this.reviewSymbols.map(symbol => {
        const trades = this.tradeRows.filter(row => normalizeTradeReviewSymbol(row && row.symbol) === symbol)
        const attr = attributed.get(symbol) || {}
        const hasAttribution = attributed.has(symbol)
        const position = positions.get(symbol) || {}
        const positionQuantity = Number(position.amount !== undefined ? position.amount : position.quantity) || 0
        const hasOpenPosition = Math.abs(positionQuantity) > 1e-12
        const tradeProfit = trades.reduce((sum, row) => sum + Number((row && row.profit) || 0), 0)
        const unrealizedProfit = Number(attr.unrealizedProfit || 0)
        const attributedProfit = Number(attr.realizedProfit || 0) + unrealizedProfit
        const wins = trades.filter(row => Number((row && row.profit) || 0) > 0).length
        const snapshotKey = Object.keys(snapshots).find(key => normalizeTradeReviewSymbol(key) === symbol)
        const snapshot = snapshots[symbol] || (snapshotKey ? snapshots[snapshotKey] : null)
        return {
          symbol,
          trades: trades.length,
          winRate: trades.length ? wins / trades.length * 100 : 0,
          profit: hasAttribution ? attributedProfit : tradeProfit,
          unrealizedProfit,
          positionQuantity,
          hasOpenPosition,
          hasSnapshot: Boolean(snapshot && Array.isArray(snapshot.candles) && snapshot.candles.length)
        }
      }).sort((left, right) => right.profit - left.profit || right.trades - left.trades || left.symbol.localeCompare(right.symbol))
    },
    activeContributionRow () {
      return this.portfolioContributionRows.find(item => item.symbol === this.effectiveReviewSymbol) || null
    },
    reviewAggregate () {
      return buildAggregateTradeReview(
        this.reviewTrades,
        (this.result.manifest && this.result.manifest.primaryFrequency) || '1d'
      )
    },
    reviewProfit () {
      if (this.isPortfolioStrategy && this.activeContributionRow) return this.activeContributionRow.profit
      return this.reviewTrades.reduce((sum, trade) => sum + Number((trade && trade.profit) || 0), 0)
    },
    reviewDateRange () {
      const window = this.reviewWindow
      if (Number.isFinite(window.entryTime) && Number.isFinite(window.exitTime)) {
        return `${this.formatDate(window.entryTime)} ~ ${this.formatDate(window.exitTime)}`
      }
      if (!this.reviewRows.length) return '-'
      return `${this.formatDate(this.reviewRows[0].time)} ~ ${this.formatDate(this.reviewRows[this.reviewRows.length - 1].time)}`
    },
    hasGridMatchedTrades () {
      return this.tradeRows.some(row => row && row.profit_basis === 'grid_cell')
    },
    executionRows () {
      return [...(this.result.executions || this.result.rawTrades || [])].sort((left, right) => {
        return (timestampMillisecondsUtc(right && right.time) || 0) - (timestampMillisecondsUtc(left && left.time) || 0)
      })
    },
    reviewInstrument () {
      const raw = normalizeTradeReviewSymbol(this.effectiveReviewSymbol)
      const colon = raw.indexOf(':')
      const market = colon > -1 ? raw.slice(0, colon) : ''
      const rest = colon > -1 ? raw.slice(colon + 1) : raw
      const at = rest.lastIndexOf('@')
      const symbol = at > -1 ? rest.slice(0, at) : rest
      const suffix = at > -1 ? rest.slice(at + 1) : ''
      const parts = suffix.split(':')
      return { market, symbol, exchangeId: parts.length > 1 ? parts[0] : '', marketType: parts.length > 1 ? parts[1] : (parts[0] || 'spot') }
    },
    reviewTimeframe () {
      if (this.runId) return this.runTimeframe || (this.result.manifest && this.result.manifest.primaryFrequency) || this.result.timeframe || this.reviewSnapshot.timeframe || '1d'
      return this.reviewSnapshot.timeframe || this.reviewAggregate.timeframe
    },
    reviewSnapshot () {
      const snapshots = this.result.reviewCandles && typeof this.result.reviewCandles === 'object'
        ? this.result.reviewCandles
        : {}
      const snapshotKey = Object.keys(snapshots).find(key => normalizeTradeReviewSymbol(key) === this.effectiveReviewSymbol)
      const snapshot = snapshots[this.effectiveReviewSymbol] || (snapshotKey ? snapshots[snapshotKey] : null)
      return snapshot && typeof snapshot === 'object' ? snapshot : {}
    },
    reviewRows () {
      return Array.isArray(this.reviewSnapshot.candles) ? this.reviewSnapshot.candles : []
    },
    canRenderTradeReview () {
      return this.reviewRows.length > 0 || (
        Number.isFinite(this.reviewWindow.entryTime) &&
        Number.isFinite(this.reviewWindow.exitTime)
      )
    },
    reviewWindow () {
      const aggregateWindow = this.reviewAggregate.window || buildTradeReviewWindow({}, this.reviewTimeframe)
      if (this.runId) return { ...aggregateWindow, beforeTime: null, limit: 1500 }
      if (this.reviewRows.length) {
        return { ...aggregateWindow, beforeTime: null, limit: this.reviewRows.length }
      }
      return aggregateWindow
    },
    reviewChartKey () {
      const rows = this.reviewRows
      const first = rows.length ? rows[0].time : ''
      const last = rows.length ? rows[rows.length - 1].time : ''
      return [this.runId, this.effectiveReviewSymbol, this.reviewTimeframe, this.reviewWindow.beforeTime, this.reviewWindow.limit, first, last, this.isDark].join('|')
    },
    rebalanceColumns () {
      return [
        { title: this.$t('strategyV2.backtest.time'), dataIndex: 'time', width: 170, customRender: this.formatDate },
        { title: this.$t('strategyV2.backtest.recordType'), dataIndex: 'recordType', width: 130, customRender: (value, row) => this.formatRebalanceType(value, row) },
        { title: this.$t('strategyV2.backtest.targetWeights'), dataIndex: 'targetWeights', width: 240, customRender: this.formatWeights },
        { title: this.$t('strategyV2.backtest.actualWeights'), dataIndex: 'actualWeights', width: 240, customRender: this.formatWeights },
        { title: this.$t('strategyV2.backtest.turnover'), dataIndex: 'turnover', customRender: this.formatRate },
        { title: this.$t('strategyV2.backtest.cashAfter'), dataIndex: 'cashAfter', customRender: value => this.formatNumber(value) },
        { title: this.$t('strategyV2.backtest.orderHealth'), key: 'health', customRender: (value, row) => `${row.filled || 0}/${row.partial || 0}/${row.deferred || 0}/${row.rejected || 0}` }
      ]
    },
    holdingColumns () {
      return [
        { title: this.$t('strategyV2.backtest.time'), dataIndex: 'time', width: 165, customRender: this.formatDate },
        { title: this.$t('backtest-center.symbol'), dataIndex: 'symbol', width: 180, customRender: this.renderInstrument },
        { title: this.$t('backtest-center.quantity'), dataIndex: 'quantity', customRender: value => this.formatNumber(value, 4) },
        { title: this.$t('strategyV2.backtest.averageCost'), dataIndex: 'averageCost', customRender: value => this.formatNumber(value, 4) },
        { title: this.$t('strategyV2.backtest.marketValue'), dataIndex: 'marketValue', customRender: value => this.formatNumber(value) },
        { title: this.$t('strategyV2.backtest.weight'), dataIndex: 'weight', customRender: this.formatRate },
        { title: this.$t('strategyV2.backtest.cash'), dataIndex: 'cash', customRender: value => this.formatNumber(value) }
      ]
    },
    tradeColumns () {
      const columns = [
        { title: this.$t('backtest-center.symbol'), dataIndex: 'symbol', width: 180, customRender: this.renderInstrument },
        { title: this.$t('backtest-center.tradeColumns.side'), dataIndex: 'side', width: 72 },
        { title: this.$t('backtest-center.tradeColumns.entryTime'), dataIndex: 'entry_time', width: 165, customRender: this.formatDate },
        { title: this.$t('backtest-center.tradeColumns.exitTime'), dataIndex: 'exit_time', width: 165, customRender: this.formatDate },
        { title: this.$t('backtest-center.tradeColumns.quantity'), dataIndex: 'quantity', customRender: value => this.formatNumber(value, 4) },
        { title: this.$t('backtest-center.tradeColumns.valueUsd'), key: 'value_usd', customRender: (value, row) => this.formatNullableNumber(calculateTradeValueUsd(row)) },
        { title: this.$t(this.hasGridMatchedTrades ? 'strategyV2.backtest.gridMatchedEntry' : 'backtest-center.tradeColumns.entryPrice'), dataIndex: 'entry_price', customRender: value => this.formatNumber(value, 4) },
        { title: this.$t('backtest-center.tradeColumns.exitPrice'), dataIndex: 'exit_price', customRender: value => this.formatNumber(value, 4) },
        { title: this.$t('trading-assistant.costs.openingCommission'), dataIndex: 'entry_commission', customRender: value => this.formatNumber(value, 4) },
        { title: this.$t('trading-assistant.costs.closingCommission'), dataIndex: 'exit_commission', customRender: value => this.formatNumber(value, 4) },
        { title: this.$t(this.hasGridMatchedTrades ? 'strategyV2.backtest.gridMatchedProfit' : 'backtest-center.tradeColumns.profit'), dataIndex: 'profit', customRender: value => this.$createElement('span', { class: ['trade-profit', this.profitTone(value)] }, this.formatSignedNumber(value)) },
        { title: this.$t('backtest-center.tradeColumns.balance'), dataIndex: 'balance', customRender: value => this.formatNumber(value) },
        { title: this.$t('backtest-center.tradeColumns.closeReason'), dataIndex: 'close_reason', width: 150, customRender: this.formatProtectionReason }
      ]
      if (this.hasGridMatchedTrades) {
        columns.splice(8, 0, {
          title: this.$t('strategyV2.backtest.accountAverageEntry'),
          dataIndex: 'account_avg_entry_price',
          customRender: value => this.formatNullableNumber(value === undefined ? null : value, 4)
        })
        columns.splice(columns.length - 2, 0, {
          title: this.$t('strategyV2.backtest.accountRealizedProfit'),
          dataIndex: 'account_realized_profit',
          customRender: value => value === undefined || value === null
            ? '-'
            : this.$createElement('span', { class: ['trade-profit', this.profitTone(value)] }, this.formatSignedNumber(value))
        })
      }
      return columns
    },
    executionColumns () {
      return [
        { title: this.$t('strategyV2.backtest.signalTime'), dataIndex: 'signal_time', width: 165, customRender: this.formatDate },
        { title: this.$t('strategyV2.backtest.fillTime'), dataIndex: 'time', width: 165, customRender: this.formatDate },
        { title: this.$t('backtest-center.symbol'), dataIndex: 'symbol', width: 180, customRender: this.renderInstrument },
        { title: this.$t('strategyV2.backtest.executionType'), dataIndex: 'type', width: 145, customRender: this.formatExecutionType },
        { title: this.$t('strategyV2.backtest.side'), dataIndex: 'side', width: 70 },
        { title: this.$t('backtest-center.quantity'), dataIndex: 'quantity', customRender: value => this.formatNumber(value, 6) },
        { title: this.$t('backtest-center.price'), dataIndex: 'price', customRender: value => this.formatNumber(value, 4) },
        { title: this.$t('strategyV2.backtest.filledNotional'), dataIndex: 'notional', customRender: (value, row) => this.formatNumber(value !== undefined && value !== null ? value : Number(row.quantity || 0) * Number(row.price || 0)) },
        { title: this.$t('backtest-center.commission'), dataIndex: 'commission', customRender: value => this.formatNumber(value, 4) },
        { title: this.$t('strategyV2.backtest.orderStatusLabel'), dataIndex: 'status' },
        { title: this.$t('strategyV2.backtest.reason'), dataIndex: 'reason', width: 145 }
      ]
    },
    protectionColumns () {
      return [
        { title: this.$t('strategyV2.backtest.time'), dataIndex: 'time', width: 170, customRender: this.formatDate },
        { title: this.$t('backtest-center.symbol'), dataIndex: 'symbol', width: 180, customRender: this.renderInstrument },
        { title: this.$t('strategyV2.backtest.side'), dataIndex: 'side', width: 90 },
        { title: this.$t('strategyV2.backtest.reason'), dataIndex: 'reason', width: 150, customRender: this.formatProtectionReason },
        { title: this.$t('strategyV2.backtest.protectionTriggerPrice'), dataIndex: 'triggerPrice', customRender: value => this.formatNumber(value, 6) },
        { title: this.$t('strategyV2.backtest.protectionFillReferencePrice'), dataIndex: 'fillReferencePrice', customRender: value => this.formatNumber(value, 6) },
        { title: this.$t('strategyV2.backtest.protectionExitFraction'), dataIndex: 'exitFraction', customRender: this.formatRate }
      ]
    },
    attributionColumns () {
      return [
        { title: this.$t('backtest-center.symbol'), dataIndex: 'symbol', width: 180, customRender: this.renderInstrument },
        { title: this.$t('strategyV2.backtest.industry'), dataIndex: 'industry' },
        { title: this.$t('strategyV2.backtest.realizedProfit'), dataIndex: 'realizedProfit', customRender: value => this.signedCell(value) },
        { title: this.$t('strategyV2.backtest.unrealizedProfit'), dataIndex: 'unrealizedProfit', customRender: value => this.signedCell(value) },
        { title: this.$t('backtest-center.commission'), dataIndex: 'commission', customRender: value => this.formatNumber(value) },
        { title: this.$t('strategyV2.backtest.netContribution'), dataIndex: 'netContribution', customRender: value => this.signedPercentCell(value) }
      ]
    },
    ledgerColumns () {
      return [
        { title: this.$t('strategyV2.backtest.time'), dataIndex: 'eventTime', width: 165, customRender: this.formatDate },
        { title: this.$t('backtest-center.symbol'), dataIndex: 'symbol', width: 180, customRender: this.renderInstrument },
        { title: this.$t('strategyV2.backtest.orderStatusLabel'), dataIndex: 'status', width: 90, customRender: value => this.$createElement('a-tag', { props: { color: this.statusColor(value) } }, this.$t(`strategyV2.backtest.orderStatus.${value}`)) },
        { title: this.$t('strategyV2.backtest.statusReason'), dataIndex: 'statusReason', width: 180, customRender: this.formatStatusReason },
        { title: this.$t('strategyV2.backtest.requestedQuantity'), dataIndex: 'requestedQuantity', customRender: value => this.formatNumber(value, 6) },
        { title: this.$t('strategyV2.backtest.filledQuantity'), dataIndex: 'filledQuantity', customRender: value => this.formatNumber(value, 6) },
        { title: this.$t('backtest-center.price'), dataIndex: 'price', customRender: value => this.formatNumber(value, 4) },
        { title: this.$t('strategyV2.backtest.filledNotional'), key: 'filledNotional', customRender: (value, row) => this.formatNumber(Number(row.filledQuantity || 0) * Number(row.price || 0)) },
        { title: this.$t('strategyV2.backtest.attempt'), dataIndex: 'attempt' }
      ]
    }
  },
  watch: {
    result: { deep: true, handler () { if (!this.logScaleAvailable) this.equityScale = 'value'; this.syncReviewSymbol(); this.$nextTick(this.renderChart) } },
    effectiveReviewSymbol () { this.reviewCandleTimestamp = null; this.$nextTick(this.renderReviewMarkers) },
    reviewChartKey () { this.loadedReviewRows = []; this.reviewSource = ''; this.reviewCandleTimestamp = null },
    isDark () { this.$nextTick(this.renderChart) },
    equityScale () { this.$nextTick(this.renderChart) }
  },
  mounted () { this.syncReviewSymbol(); this.renderChart(); window.addEventListener('resize', this.resizeChart) },
  beforeDestroy () {
    window.removeEventListener('resize', this.resizeChart)
    if (this.reviewMarkerTimer) clearTimeout(this.reviewMarkerTimer)
    if (this.resizeObserver) this.resizeObserver.disconnect()
    if (this.chart) this.chart.dispose()
  },
  methods: {
    formatTradeWinRate,
    onReviewIndicatorsLoading (loading) {
      this.reviewIndicatorsLoading = loading
      if (loading) this.reviewIndicatorError = ''
    },
    async loadReviewPage ({ limit, beforeTime }) {
      const chartKey = this.reviewChartKey
      const response = await request({
        url: '/api/backtest/replay',
        method: 'get',
        params: { run_id: this.runId, symbol: this.effectiveReviewSymbol, limit, before_time: beforeTime },
        timeout: 45000
      })
      if (response.code !== 1 || !response.data) throw new Error(this.$t('dashboard.indicator.error.loadDataFailed'))
      if (chartKey === this.reviewChartKey) this.reviewSource = response.data.source
      return { rows: response.data.candles, hasMore: response.data.has_more }
    },
    handleReviewIndicatorToggle ({ action, indicator }) {
      if (!indicator || !indicator.id) return
      const id = indicator.instanceId || indicator.id
      if (action === 'add') this.reviewIndicators = [...this.reviewIndicators, { ...indicator, instanceId: id }]
      if (action === 'update') this.reviewIndicators = this.reviewIndicators.map(item => (item.instanceId || item.id) === id ? { ...item, ...indicator } : item)
      if (action === 'remove') this.reviewIndicators = this.reviewIndicators.filter(item => (item.instanceId || item.id) !== id)
    },
    reviewMarkerKey (marker) { return `${marker.timestamp}:${marker.kind}:${marker.side}` },
    reviewMarkerLabel (marker) {
      return `${this.$t(marker.kind === 'entry' ? 'strategyV2.backtest.executionEntry' : 'strategyV2.backtest.executionExit')}${marker.count > 1 ? ` ×${marker.count}` : ''}`
    },
    formatReviewPrice (price) {
      const digits = Math.max(4, inferMarketPricePrecision(this.reviewRows, this.reviewInstrument.market))
      return Number(price).toLocaleString(this.$i18n.locale, { minimumFractionDigits: 2, maximumFractionDigits: digits })
    },
    companyName (symbol) {
      const names = this.result.symbolNames || {}
      return Object.prototype.hasOwnProperty.call(names, symbol) ? names[symbol] : ''
    },
    instrumentLabel (symbol) {
      const name = this.companyName(symbol)
      return name ? `${symbol} · ${name}` : symbol
    },
    renderInstrument (symbol) {
      const name = this.companyName(symbol)
      return this.$createElement('span', { class: 'table-instrument', attrs: { title: this.instrumentLabel(symbol) } }, [
        this.$createElement('span', symbol),
        name ? this.$createElement('small', { class: 'instrument-company' }, name) : null
      ])
    },
    joinHelpText (...items) {
      return items.filter(item => typeof item === 'string' && item.trim()).join(' · ')
    },
    formatChartAxisTick (value, rangeMilliseconds) {
      const timestamp = timestampMillisecondsUtc(value)
      if (!Number.isFinite(timestamp)) return ''
      const dayMilliseconds = 24 * 60 * 60 * 1000
      const locale = String((this.$i18n && this.$i18n.locale) || 'en-US')
      const options = rangeMilliseconds >= 730 * dayMilliseconds
        ? { year: 'numeric', month: 'short' }
        : rangeMilliseconds >= 120 * dayMilliseconds
          ? { year: '2-digit', month: 'short' }
          : rangeMilliseconds >= 3 * dayMilliseconds
            ? { month: 'short', day: 'numeric' }
            : { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }
      const format = activeLocale => new Intl.DateTimeFormat(activeLocale, { ...options, timeZone: 'UTC' }).format(new Date(timestamp))
      try {
        return format(locale)
      } catch (error) {
        return format('en-US')
      }
    },
    formatInstrumentSpec (instrument) {
      if (!instrument || !instrument.symbol) return '-'
      const market = String(instrument.market || '')
      const symbol = String(instrument.symbol || '')
      if (market.toLowerCase() !== 'crypto') return market ? `${market}:${symbol}` : symbol
      const exchange = String(instrument.exchange_id || instrument.exchangeId || '')
      const marketType = String(instrument.market_type || instrument.marketType || '')
      const suffix = exchange
        ? `@${exchange}${marketType ? `:${marketType}` : ''}`
        : (marketType ? `@${marketType}` : '')
      return `${market || 'Crypto'}:${symbol}${suffix}`
    },
    handleEquityScaleChange (event) {
      const value = event && event.target && event.target.value
      if (value === 'value' || (value === 'log' && this.logScaleAvailable)) this.equityScale = value
    },
    sampleReviewRows (rows, limit) {
      if (!Array.isArray(rows) || rows.length <= limit) return rows || []
      const step = (rows.length - 1) / (limit - 1)
      return Array.from({ length: limit }, (_, index) => rows[Math.round(index * step)])
    },
    renderChart () {
      const curve = this.result.equityCurve || []
      if (!this.$refs.chart || !curve.length) return
      if (!this.chart) {
        this.chart = echarts.init(this.$refs.chart)
        if (typeof ResizeObserver !== 'undefined') {
          this.resizeObserver = new ResizeObserver(this.resizeChart)
          this.resizeObserver.observe(this.$refs.chart)
        }
      }
      const firstValue = Number(curve[0].value || 0)
      const base = this.initialCapital > 0 ? this.initialCapital : (firstValue > 0 ? firstValue : 1)
      let peak = base
      const normalized = curve.map(item => [timestampMillisecondsUtc(item.time), Number(item.value) / base * 100])
      const chartRangeMilliseconds = Math.max(0, normalized[normalized.length - 1][0] - normalized[0][0])
      const drawdown = curve.map(item => {
        const value = Number(item.value)
        peak = Math.max(peak, value)
        const savedDrawdown = Number(item.drawdown)
        const pointDrawdown = item.drawdown !== undefined && item.drawdown !== null && Number.isFinite(savedDrawdown)
          ? savedDrawdown
          : ((value / peak - 1) * 100)
        return [timestampMillisecondsUtc(item.time), pointDrawdown]
      })
      const benchmarkRaw = this.benchmarkCurveRows
      const benchmarkBase = benchmarkRaw.length ? Number(benchmarkRaw[0].value || 1) : 1
      const benchmark = benchmarkRaw.map(item => [timestampMillisecondsUtc(item.time), Number(item.value) / benchmarkBase * 100])
      const equityAxisType = this.equityScale === 'log' && this.logScaleAvailable ? 'log' : 'value'
      const equityAxisValues = [...normalized, ...benchmark]
        .map(item => Number(item[1]))
        .filter(value => Number.isFinite(value) && value > 0)
      const equityAxisMinimum = equityAxisValues.length ? Math.min(...equityAxisValues) : 1
      const equityAxisMaximum = equityAxisValues.length ? Math.max(...equityAxisValues) : 100
      const equityAxisSpan = Math.max(equityAxisMaximum - equityAxisMinimum, equityAxisMaximum * 0.01)
      const equityAxisPadding = equityAxisSpan * 0.08
      const equityAxisBounds = equityAxisType === 'log'
        ? {
            min: Math.max(Number.MIN_VALUE, equityAxisMinimum - equityAxisPadding),
            max: equityAxisMaximum + equityAxisPadding
          }
        : {}
      const grossExposure = curve.map(item => [timestampMillisecondsUtc(item.time), Number(item.grossExposure || 0) * 100])
      const netExposure = curve.map(item => [timestampMillisecondsUtc(item.time), Number(item.netExposure || 0) * 100])
      const cashAllocation = curve.map(item => {
        const equity = Number(item.value || 0)
        const cash = Number(item.cash || 0)
        return [timestampMillisecondsUtc(item.time), equity > 0 ? cash / equity * 100 : null]
      })
      const maxExposure = [...grossExposure, ...netExposure, ...cashAllocation].reduce((maximum, item) => {
        const value = Number(item[1])
        return Number.isFinite(value) ? Math.max(maximum, Math.abs(value)) : maximum
      }, 0)
      const exposureLimit = Math.max(100, Math.ceil(maxExposure / 25) * 25)
      const text = this.isDark ? '#8c8c8c' : '#64748b'
      const strongText = this.isDark ? '#d4d4d4' : '#334155'
      const grid = this.isDark ? '#282828' : '#e7ebf0'
      const panel = this.isDark ? '#121212' : '#fbfcfd'
      const panelQuiet = this.isDark ? '#101010' : '#f8fafc'
      const strategyColor = this.isDark ? '#2dd4bf' : '#0f9d8a'
      const benchmarkColor = this.isDark ? '#94a3b8' : '#7b8798'
      const drawdownColor = this.isDark ? '#fb7185' : '#e45461'
      const grossColor = this.isDark ? '#4ade80' : '#22a65a'
      const netColor = this.isDark ? '#60a5fa' : '#2563eb'
      const cashColor = this.isDark ? '#737373' : '#9aa4b2'
      const strategyName = this.$t('strategyV2.backtest.strategyNormalized')
      const benchmarkName = this.$t('strategyV2.backtest.benchmarkNormalized')
      const drawdownName = this.$t('strategyV2.backtest.drawdown')
      const grossExposureName = this.$t('strategyV2.backtest.grossExposure')
      const netExposureName = this.$t('strategyV2.backtest.netExposure')
      const cashAllocationName = this.$t('strategyV2.backtest.cashAllocation')
      const percentageSeries = new Set([drawdownName, grossExposureName, netExposureName, cashAllocationName])
      const formatTooltipValue = item => {
        const rawValue = Array.isArray(item.value) ? item.value[1] : item.value
        const value = Number(rawValue)
        if (!Number.isFinite(value)) return '-'
        if (percentageSeries.has(item.seriesName)) return `${value.toFixed(2)}%`
        return value.toFixed(2)
      }
      this.chart.setOption({
        animationDuration: 180,
        animationEasing: 'cubicOut',
        color: [strategyColor, ...(benchmark.length ? [benchmarkColor] : []), drawdownColor, grossColor, netColor, cashColor],
        legend: [
          {
            type: 'plain',
            data: benchmark.length ? [strategyName, benchmarkName] : [strategyName],
            top: 4,
            left: 54,
            itemWidth: 16,
            itemHeight: 6,
            itemGap: 14,
            textStyle: { color: strongText, fontSize: 10, fontWeight: 500 }
          },
          {
            type: 'plain',
            data: [grossExposureName, netExposureName, cashAllocationName],
            top: '71.5%',
            right: 64,
            itemWidth: 14,
            itemHeight: 6,
            itemGap: 10,
            textStyle: { color: strongText, fontSize: 10, fontWeight: 500 }
          }
        ],
        tooltip: {
          trigger: 'axis',
          confine: true,
          transitionDuration: 0,
          axisPointer: { type: 'line', snap: true, lineStyle: { color: cashColor, type: 'dashed', width: 1, opacity: 0.8 } },
          backgroundColor: this.isDark ? 'rgba(14,14,14,.98)' : '#fff',
          borderColor: grid,
          borderWidth: 1,
          padding: [8, 10],
          textStyle: { color: this.isDark ? '#f5f5f5' : '#1f2937', fontSize: 11, lineHeight: 18 },
          extraCssText: this.isDark ? 'box-shadow:0 8px 24px rgba(0,0,0,.32);border-radius:6px' : 'box-shadow:0 8px 24px rgba(15,23,42,.12);border-radius:6px',
          formatter: values => {
            const items = Array.isArray(values) ? values : [values]
            const first = items.find(item => Array.isArray(item.value))
            const timestamp = first && first.value[0]
            const rows = items.map(item => `${item.marker || ''}${item.seriesName}<span style="float:right;margin-left:24px;font-weight:600">${formatTooltipValue(item)}</span>`)
            return [this.formatDate(timestamp), ...rows].join('<br/>')
          }
        },
        axisPointer: { link: [{ xAxisIndex: [0, 1, 2] }] },
        grid: [
          { show: true, left: 54, right: 64, top: '11%', height: '39%', borderWidth: 0, backgroundColor: panel },
          { show: true, left: 54, right: 64, top: '55%', height: '14%', borderWidth: 0, backgroundColor: panelQuiet },
          { show: true, left: 54, right: 64, top: '75%', height: '16%', borderWidth: 0, backgroundColor: panelQuiet }
        ],
        xAxis: [0, 1, 2].map((value, index) => ({
          type: 'time',
          gridIndex: index,
          axisLabel: { show: index === 2, color: text, fontSize: 10, margin: 9, hideOverlap: true, formatter: value => this.formatChartAxisTick(value, chartRangeMilliseconds) },
          axisLine: { show: false },
          axisTick: { show: false },
          splitLine: { show: false }
        })),
        yAxis: [
          { type: equityAxisType, ...equityAxisBounds, logBase: 10, gridIndex: 0, scale: true, splitNumber: 4, name: this.$t('strategyV2.backtest.normalizedBase'), nameGap: 10, nameTextStyle: { color: strongText, fontSize: 10, fontWeight: 500, align: 'left' }, axisLabel: { color: text, fontSize: 10, formatter: value => equityAxisType === 'log' ? Number(value).toFixed(2) : value }, axisLine: { show: false }, axisTick: { show: false }, splitLine: { lineStyle: { color: grid, width: 1, type: 'dashed', opacity: 0.8 } } },
          { type: 'value', gridIndex: 1, max: 0, splitNumber: 3, name: this.$t('strategyV2.backtest.drawdown'), nameGap: 10, nameTextStyle: { color: strongText, fontSize: 10, fontWeight: 500, align: 'left' }, axisLabel: { color: text, fontSize: 10, formatter: '{value}%' }, axisLine: { show: false }, axisTick: { show: false }, splitLine: { lineStyle: { color: grid, width: 1, type: 'dashed', opacity: 0.72 } } },
          { type: 'value', gridIndex: 2, min: -exposureLimit, max: exposureLimit, splitNumber: 2, name: this.$t('strategyV2.backtest.positionExposure'), nameGap: 10, nameTextStyle: { color: strongText, fontSize: 10, fontWeight: 500, align: 'left' }, axisLabel: { color: text, fontSize: 10, formatter: '{value}%' }, axisLine: { show: false }, axisTick: { show: false }, splitLine: { lineStyle: { color: grid, width: 1, type: 'dashed', opacity: 0.72 } } }
        ],
        dataZoom: [
          { type: 'inside', xAxisIndex: [0, 1, 2], filterMode: 'none' },
          { type: 'slider', xAxisIndex: [0, 1, 2], bottom: 4, height: 12, showDetail: false, showDataShadow: false, brushSelect: false, borderColor: 'transparent', backgroundColor: this.isDark ? '#1a1a1a' : '#eef2f5', fillerColor: this.isDark ? 'rgba(45,212,191,.16)' : 'rgba(15,157,138,.12)', handleSize: '80%', handleStyle: { color: strategyColor, borderColor: strategyColor, borderWidth: 0 } }
        ],
        series: [
          { name: strategyName, type: 'line', data: normalized, xAxisIndex: 0, yAxisIndex: 0, showSymbol: false, smooth: 0.08, sampling: 'lttb', lineStyle: { width: 2.4, color: strategyColor }, areaStyle: { opacity: 0.055, color: strategyColor }, endLabel: { show: true, color: strategyColor, fontSize: 10, fontWeight: 600, formatter: params => Number(params.value[1]).toFixed(1) }, labelLayout: { moveOverlap: 'shiftY' }, markLine: { silent: true, symbol: 'none', label: { show: false }, lineStyle: { width: 1, color: grid, type: 'dashed' }, data: [{ yAxis: 100 }] }, emphasis: { lineStyle: { width: 3 } } },
          ...(benchmark.length ? [{ name: benchmarkName, type: 'line', data: benchmark, xAxisIndex: 0, yAxisIndex: 0, showSymbol: false, smooth: 0.08, sampling: 'lttb', lineStyle: { width: 1.4, type: 'dashed', color: benchmarkColor }, endLabel: { show: true, color: benchmarkColor, fontSize: 10, fontWeight: 600, formatter: params => Number(params.value[1]).toFixed(1) }, labelLayout: { moveOverlap: 'shiftY' }, emphasis: { lineStyle: { width: 2 } } }] : []),
          { name: drawdownName, type: 'line', data: drawdown, xAxisIndex: 1, yAxisIndex: 1, showSymbol: false, smooth: 0.05, sampling: 'lttb', areaStyle: { opacity: 0.13, color: drawdownColor }, lineStyle: { width: 1.35, color: drawdownColor } },
          { name: grossExposureName, type: 'line', data: grossExposure, xAxisIndex: 2, yAxisIndex: 2, showSymbol: false, step: 'end', sampling: 'lttb', lineStyle: { width: 1.35, color: grossColor }, areaStyle: { opacity: 0.045, color: grossColor }, markLine: { silent: true, symbol: 'none', label: { show: false }, lineStyle: { width: 1, color: grid }, data: [{ yAxis: 0 }] } },
          { name: netExposureName, type: 'line', data: netExposure, xAxisIndex: 2, yAxisIndex: 2, showSymbol: false, step: 'end', sampling: 'lttb', lineStyle: { width: 1.35, color: netColor } },
          { name: cashAllocationName, type: 'line', data: cashAllocation, xAxisIndex: 2, yAxisIndex: 2, showSymbol: false, step: 'end', sampling: 'lttb', lineStyle: { width: 1.35, type: 'dotted', color: cashColor }, emphasis: { lineStyle: { width: 2 } } }
        ]
      }, true)
    },
    resizeChart () { if (this.chart) this.chart.resize() },
    syncReviewSymbol () {
      if (!this.reviewSymbols.includes(this.activeReviewSymbol)) this.activeReviewSymbol = this.reviewSymbols[0] || ''
    },
    renderReviewMarkers () {
      if (this.reviewMarkerTimer) clearTimeout(this.reviewMarkerTimer)
      this.reviewMarkerTimer = setTimeout(() => {
        const component = this.$refs.reviewChart
        const chart = component && component.getChartInstance ? component.getChartInstance() : null
        const entryTime = this.reviewWindow.entryTime
        const exitTime = this.reviewWindow.exitTime
        if (!component || !chart) return

        component.clearBacktestOverlays()
        const candleRows = typeof chart.getDataList === 'function' ? chart.getDataList() : this.reviewRows
        this.loadedReviewRows = candleRows
        buildTradeReviewMarkers({
          executions: this.reviewExecutions,
          trades: this.reviewTrades,
          symbol: this.effectiveReviewSymbol,
          candleRows,
          timeframe: this.reviewTimeframe,
          maxMarkers: Number.MAX_SAFE_INTEGER
        }).forEach(marker => {
          const label = this.$t(marker.kind === 'entry'
            ? 'strategyV2.backtest.entryMarker'
            : 'strategyV2.backtest.exitMarker')
          component.addBacktestOverlay(this.reviewMarkerConfig({
            ...marker,
            text: marker.count > 1 ? `${label}×${marker.count}` : label,
            color: marker.kind === 'entry' ? '#0ecb81' : '#f6465d'
          }))
        })
        if (this._reviewFocusedChart !== chart && candleRows.length) {
          this._reviewFocusedChart = chart
          this.focusReviewRange(chart, entryTime, exitTime)
        }
      }, 80)
    },
    reviewMarkerConfig (marker) {
      const { timestamp, price, text, side, color, lane = 0 } = marker
      return {
        name: 'signalTag',
        points: [{ timestamp, value: price }, { timestamp, value: price }],
        extendData: { text, shortText: text, side, color, lane, source: 'backtest', labelMode: 'compact', interactive: true },
        onClick: () => { this.reviewCandleTimestamp = marker.timestamp; return true },
        lock: true
      }
    },
    focusReviewRange (chart, entryTime, exitTime) {
      const rows = typeof chart.getDataList === 'function' ? chart.getDataList() : []
      const entryIndex = findNearestBarIndex(rows, entryTime)
      const exitIndex = findNearestBarIndex(rows, exitTime)
      if (entryIndex < 0 || exitIndex < 0) return
      const firstIndex = Math.min(entryIndex, exitIndex)
      const lastIndex = Math.max(entryIndex, exitIndex)
      const tradeBars = Math.max(1, lastIndex - firstIndex + 1)
      const visibleBars = Math.min(rows.length, Math.max(48, Math.ceil(tradeBars * 1.2)))
      const size = typeof chart.getSize === 'function' ? chart.getSize() : null
      const chartWidth = size && Number(size.width) > 0 ? Number(size.width) : 1100
      if (typeof chart.setBarSpace === 'function') chart.setBarSpace(Math.max(1, Math.min(18, (chartWidth - 80) / visibleBars)))
      const centerIndex = Math.round((firstIndex + lastIndex) / 2)
      if (typeof chart.scrollToDataIndex === 'function') {
        chart.scrollToDataIndex(centerIndex, 0)
        if (typeof chart.scrollByDistance === 'function') {
          chart.scrollByDistance(-Math.max(0, (chartWidth - 80) / 2), 0)
        }
      } else if (typeof chart.scrollToTimestamp === 'function') {
        chart.scrollToTimestamp(Math.round((entryTime + exitTime) / 2), 0)
      }
    },
    formatDate (value) {
      return formatBacktestTime(value, { locale: this.$i18n.locale, fallback: '-' })
    },
    formatDateRange (assumptions) {
      const start = assumptions && assumptions.startDate
      const end = assumptions && assumptions.endDate
      return start && end ? `${moment(start).format('YYYY-MM-DD')} ~ ${moment(end).format('YYYY-MM-DD')}` : '-'
    },
    formatLeverage (assumptions) {
      const enabled = assumptions && assumptions.leverageEnabled
      const leverage = enabled === false ? 1 : Number((assumptions && assumptions.leverage) || 1)
      return `${Number.isFinite(leverage) ? leverage : 1}×`
    },
    formatStatusReason (value) {
      if (!value) return '-'
      const key = `strategyV2.backtest.statusReasonValue.${value}`
      const translated = this.$t(key)
      return translated === key ? String(value) : translated
    },
    formatProtectionReason (value) {
      if (!value) return '-'
      const key = `strategyV2.backtest.recordReason.${value}`
      const translated = this.$t(key)
      return translated === key ? String(value) : translated
    },
    formatExecutionType (value) {
      if (!value) return '-'
      const keys = {
        open_long: 'dashboard.indicator.backtest.tradeDetailOpenLong',
        add_long: 'dashboard.indicator.backtest.tradeDetailAddLong',
        reduce_long: 'dashboard.indicator.backtest.tradeDetailReduceLong',
        close_long: 'dashboard.indicator.backtest.tradeDetailCloseLong',
        open_short: 'dashboard.indicator.backtest.tradeDetailOpenShort',
        add_short: 'dashboard.indicator.backtest.tradeDetailAddShort',
        reduce_short: 'dashboard.indicator.backtest.tradeDetailReduceShort',
        close_short: 'dashboard.indicator.backtest.tradeDetailCloseShort'
      }
      const key = keys[String(value).toLowerCase()]
      if (!key) return String(value).replace(/_/g, ' ')
      const translated = this.$t(key)
      return translated === key ? String(value).replace(/_/g, ' ') : translated
    },
    formatRebalanceType (value, row) {
      const type = value || 'rebalance'
      const reasons = Array.isArray(row && row.reasons) ? row.reasons : []
      const reason = type === 'protection' && reasons.length === 1 ? reasons[0] : ''
      const reasonKey = reason ? `strategyV2.backtest.recordReason.${reason}` : ''
      const typeKey = `strategyV2.backtest.recordType.${type}`
      const label = reasonKey && this.$te(reasonKey) ? this.$t(reasonKey) : this.$t(typeKey)
      const color = { protection: 'orange', liquidation: 'red', rebalance: 'blue' }[type] || 'default'
      return this.$createElement('a-tag', { props: { color } }, label)
    },
    formatPercent (value, signed = true) { const number = Number(value || 0); return `${signed && number > 0 ? '+' : ''}${number.toFixed(2)}%` },
    formatPercentagePointValue (value) { const number = Number(value || 0); return `${number > 0 ? '+' : ''}${number.toFixed(2)}` },
    formatNullablePercent (value, signed = true) { return value === null || value === undefined ? '-' : this.formatPercent(value, signed) },
    formatRate (value) { return `${(Number(value || 0) * 100).toFixed(2)}%` },
    hasMetricValue (value) { return value !== null && value !== undefined && Number.isFinite(Number(value)) },
    formatMetricNumber (value, digits = 2) {
      if (!this.hasMetricValue(value)) return '-'
      const number = Number(value)
      return `${number > 0 ? '+' : ''}${number.toFixed(digits)}`
    },
    formatMetricRate (value, signed = true) {
      if (!this.hasMetricValue(value)) return '-'
      const number = Number(value) * 100
      return `${signed && number > 0 ? '+' : ''}${number.toFixed(2)}%`
    },
    formatMetricMultiple (value) {
      if (!this.hasMetricValue(value)) return '-'
      return `${Number(value).toFixed(2)}×`
    },
    formatDurationDays (value) {
      if (!this.hasMetricValue(value)) return '-'
      return this.$t('strategyV2.backtest.riskMetrics.days', { count: Number(value).toFixed(2) })
    },
    benchmarkMetricStatus (status, value) {
      const normalizedStatus = status || (this.hasMetricValue(value) ? 'available' : 'unavailable')
      const key = `strategyV2.backtest.benchmarkMetrics.status.${normalizedStatus}`
      return this.$te(key) ? this.$t(key) : this.$t('strategyV2.backtest.benchmarkMetrics.status.unavailable')
    },
    tailRiskMetricStatus (status, value) {
      const normalizedStatus = status || (this.hasMetricValue(value) ? 'available' : 'unavailable')
      const key = `strategyV2.backtest.riskMetrics.tailStatus.${normalizedStatus}`
      return this.$te(key) ? this.$t(key) : this.$t('strategyV2.backtest.riskMetrics.tailStatus.unavailable')
    },
    thresholdRatioTone (value) {
      if (!this.hasMetricValue(value)) return ''
      return Number(value) >= 1 ? 'positive' : 'negative'
    },
    metricTone (value) {
      if (!this.hasMetricValue(value)) return ''
      return this.profitTone(value)
    },
    formatNumber (value, digits = 2) { const number = Number(value || 0); return Number.isFinite(number) ? number.toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits }) : '-' },
    formatNullableNumber (value, digits = 2) { return value === null || value === undefined ? '-' : this.formatNumber(value, digits) },
    formatSignedNumber (value, digits = 2) { const number = Number(value || 0); return `${number > 0 ? '+' : ''}${this.formatNumber(number, digits)}` },
    formatWeights (value) { return formatVisibleWeights(value, this.formatRate) },
    profitTone (value) { const number = Number(value || 0); return number > 0 ? 'positive' : number < 0 ? 'negative' : 'neutral' },
    signedCell (value) { return this.$createElement('span', { class: this.profitTone(value) }, this.formatSignedNumber(value)) },
    signedPercentCell (value) { return this.$createElement('span', { class: this.profitTone(value) }, this.formatPercent(Number(value || 0) * 100)) },
    statusColor (value) { return { filled: 'green', partial: 'orange', deferred: 'blue', rejected: 'red' }[value] || 'default' }
  }
}
</script>

<style lang="less" scoped>
.portfolio-result { --type-caption: 10px; --type-body: 11px; --type-metric: 12px; --type-title: 14px; --type-hero: 20px; --section-accent: var(--primary-color, #1890ff); display: flex; min-width: 0; flex-direction: column; font-family: inherit; font-size: var(--type-body); line-height: 1.4; font-variant-numeric: tabular-nums; container-type: inline-size; }
.portfolio-result h3, .portfolio-result h4, .portfolio-result strong { font-weight: 600; }
.result-trustbar { order: 1; display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 10px; padding: 8px 10px; border: 1px solid; border-radius: 7px; }
.result-trustbar > div { display: flex; align-items: center; gap: 8px; }
.result-trustbar span { color: #64748b; font-size: var(--type-body); }
.result-trustbar.is-success { border-color: #b7eb8f; background: #f6ffed; color: #3f8600; }
.result-trustbar.is-warning { border-color: #ffe58f; background: #fffbe6; color: #ad6800; }
.result-trustbar.is-error { border-color: #ffccc7; background: #fff2f0; color: #cf1322; }
.liquidation-alert { order: 2; }
.metrics-grid { order: 3; display: grid; grid-template-columns: repeat(6, minmax(112px, 1fr)); gap: 0; overflow: hidden; margin-top: 10px; border: 1px solid #e5e9ee; border-radius: 8px; }
.metric-card, .overview-card, .status-card { min-width: 0; padding: 11px 12px; border: 1px solid #edf0f4; border-radius: 8px; background: #f8fafc; }
.metrics-grid .metric-card { border-width: 0 1px 0 0; border-radius: 0; background: #fbfcfd; }
.metrics-grid .metric-card:last-child { border-right: 0; }
.metric-card { display: flex; flex-direction: column; gap: 3px; }
.metric-card span, .overview-card span, .status-card span { color: #7c8ca1; font-size: var(--type-body); }
.metric-label { display: inline-flex; align-items: center; gap: 5px; }
.metric-label .anticon { cursor: help; }
.metric-card strong { color: #20324a; font-size: var(--type-hero); }
.positive { color: #16a34a !important; }
.negative { color: #dc2626 !important; }
.neutral { color: #94a3b8 !important; }
.chart-card, .trade-review-card { margin-top: 10px; padding: 12px; border: 1px solid #e5e9ee; border-radius: 8px; background: #fff; }
.analysis-workspace { order: 4; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: stretch; gap: 10px; min-width: 0; margin-top: 8px; }
.analysis-summary-column { order: 2; display: flex; min-width: 0; flex-direction: column; gap: 8px; }
.benchmark-analysis-card { --analysis-accent: var(--primary-color, #1890ff); order: 4; margin-top: 8px; padding: 10px 12px; border: 1px solid #e5e9ee; border-radius: 8px; background: #fff; }
.analysis-summary-column .benchmark-analysis-card { order: initial; margin-top: 0; padding: 7px 8px; }
.analysis-summary-column .benchmark-analysis-heading { grid-template-columns: minmax(0, 1fr) auto; gap: 4px 8px; min-height: 0; }
.analysis-summary-column .benchmark-analysis-title { grid-row: 1; grid-column: 1; }
.analysis-summary-column .benchmark-analysis-heading h3 { font-size: var(--type-title); line-height: 1.3; }
.analysis-summary-column .benchmark-analysis-meta { grid-row: 1; grid-column: 2; flex-wrap: nowrap; justify-content: flex-end; gap: 3px; }
.analysis-summary-column .benchmark-analysis-meta /deep/ .ant-tag { height: 20px; margin-right: 0; padding: 0 5px; font-size: var(--type-caption); font-weight: 500; line-height: 18px; white-space: nowrap; }
.analysis-summary-column .benchmark-analysis-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; margin-top: 5px; }
.analysis-summary-column .benchmark-analysis-subheading { margin-top: 5px; padding-top: 4px; font-size: var(--type-body); }
.analysis-summary-column .benchmark-analysis-grid--advanced { margin-top: 4px; }
.analysis-summary-column .benchmark-analysis-metric { align-items: center; gap: 0 6px; min-height: 38px; box-sizing: border-box; padding: 0 8px; border-radius: 4px; }
.analysis-summary-column .benchmark-analysis-metric > span { align-self: center; font-size: var(--type-caption); line-height: 1.2; }
.analysis-summary-column .benchmark-analysis-metric .anticon { margin-left: 2px; }
.analysis-summary-column .benchmark-analysis-metric strong { grid-row: 1; align-self: center; font-size: var(--type-metric); line-height: 1.2; }
.analysis-workspace .chart-card { order: 1; display: flex; min-width: 0; overflow: hidden; flex-direction: column; margin-top: 0; padding: 0; }
.analysis-workspace .portfolio-chart { flex: 1; min-height: 440px; height: auto; }
.risk-analysis-card { --analysis-accent: var(--primary-color, #1890ff); }
.benchmark-analysis-heading { display: grid; grid-template-columns: minmax(190px, .7fr) minmax(420px, 1.3fr); gap: 8px 14px; align-items: center; min-height: 40px; }
.benchmark-analysis-title { grid-row: 1; grid-column: 1; min-width: 0; }
.benchmark-analysis-heading h3 { margin: 0; color: #20324a; font-size: var(--type-title); }
.benchmark-analysis-meta { display: flex; grid-row: 1; grid-column: 2; flex-wrap: wrap; justify-content: flex-end; gap: 6px; min-width: 0; margin-left: 0; }
.benchmark-analysis-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; margin-top: 9px; }
.benchmark-analysis-subheading { display: flex; align-items: center; gap: 5px; margin: 10px 0 0; padding-top: 9px; border-top: 1px solid #e5edf6; color: #334155; font-size: var(--type-body); }
.benchmark-analysis-grid--advanced { margin-top: 6px; }
.benchmark-analysis-metric { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 10px; min-width: 0; padding: 7px 9px; border: 1px solid #e5edf6; border-radius: 6px; background: rgba(255, 255, 255, .86); }
.benchmark-analysis-metric > span { overflow: hidden; color: #64748b; font-size: var(--type-caption); text-overflow: ellipsis; white-space: nowrap; }
.benchmark-analysis-metric .anticon { margin-left: 4px; cursor: help; }
.benchmark-analysis-metric strong { grid-row: 1 / 3; grid-column: 2; align-self: center; color: #20324a; font-size: var(--type-metric); }
.benchmark-analysis-meta /deep/ .analysis-accent-tag { border-color: color-mix(in srgb, var(--analysis-accent) 34%, transparent); color: var(--analysis-accent); background: color-mix(in srgb, var(--analysis-accent) 8%, transparent); }
.chart-card { order: 5; }
.assumption-strip { order: 6; }
.model-help-button { display: inline-flex; align-items: center; gap: 4px; padding: 0; margin-top: 6px; border: 0; background: transparent; box-shadow: none; color: var(--primary-color, #1890ff); font: inherit; cursor: pointer; text-align: left; }
.model-help-button:hover { text-decoration: underline; }
.model-help-button:focus-visible { outline: 2px solid var(--primary-color, #1890ff); outline-offset: 3px; }
.model-help-copy { line-height: 1.9; margin: 0; }
.review-candle-fill { display: block; }
.review-candle-fill strong { margin-right: 4px; }
.result-tabs { order: 7; }
.trade-review-card { order: 8; }
.chart-heading { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 40px; padding: 8px 12px; border-bottom: 1px solid #edf0f4; background: #fff; }
.chart-title-group { display: flex; min-width: 0; flex-direction: column; gap: 3px; }
.chart-context { display: flex; min-width: 0; flex-wrap: wrap; align-items: center; gap: 4px 12px; color: #718096; font-size: var(--type-caption); line-height: 1.25; }
.chart-context span { position: relative; white-space: nowrap; }
.chart-context .benchmark-note { white-space: normal; }
.chart-context span + span::before { position: absolute; left: -7px; color: #c2cad4; content: '·'; }
.chart-scale-toggle { display: inline-flex; flex: none; padding: 2px; border: 1px solid #d9e0e8; border-radius: 7px; background: #f5f7fa; }
.chart-scale-toggle /deep/ .ant-radio-button-wrapper { height: 24px; padding: 0 10px; border: 0 !important; border-radius: 5px !important; background: transparent; box-shadow: none !important; color: #64748b; font-size: var(--type-caption); line-height: 24px; transition: color .15s ease, background-color .15s ease; }
.chart-scale-toggle /deep/ .ant-radio-button-wrapper::before { display: none !important; }
.chart-scale-toggle /deep/ .ant-radio-button-wrapper-checked:not(.ant-radio-button-wrapper-disabled) { background: var(--section-accent); box-shadow: none !important; color: #fff; }
.chart-scale-toggle /deep/ .ant-radio-button-wrapper:focus-within { box-shadow: none !important; }
.benchmark-analysis-heading h3, .chart-heading h3, .trade-review-heading h3 { display: flex; align-items: center; gap: 7px; margin: 0; color: #26364c; font-size: var(--type-title); font-weight: 600; line-height: 1.3; }
.benchmark-analysis-heading h3::before, .chart-heading h3::before, .trade-review-heading h3::before { flex: none; width: 3px; height: 13px; border-radius: 2px; background: var(--section-accent); content: ''; }
.section-help-icon { color: #8b99aa; font-size: 11px; font-weight: 400; cursor: help; transition: color .15s ease; }
.section-help-icon:hover, .section-help-icon:focus { color: var(--section-accent); outline: none; }
.trade-review-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
.review-symbol-select { width: 340px; max-width: 100%; }
.portfolio-contribution-panel { margin-top: 12px; padding: 10px; border: 1px solid #edf0f4; border-radius: 8px; background: #fbfcfe; }
.contribution-heading { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin-bottom: 8px; }
.contribution-heading strong { color: #334155; font-size: var(--type-metric); }
.contribution-heading span { color: #7c8ca1; font-size: var(--type-caption); }
.contribution-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; max-height: 250px; overflow: auto; }
.contribution-item { display: grid; grid-template-columns: minmax(155px, 1.5fr) .62fr .7fr .85fr 18px; align-items: center; gap: 8px; width: 100%; padding: 8px 10px; border: 1px solid #e7ebf0; border-radius: 7px; outline: none; background: #fff; color: #334155; text-align: left; cursor: pointer; transition: border-color .15s ease, background .15s ease, box-shadow .15s ease; }
.contribution-item:hover { border-color: #95de64; }
.contribution-item.active { border-color: #52c41a; background: #f6ffed; box-shadow: 0 0 0 1px rgba(82,196,26,.08); }
.contribution-item > span { min-width: 0; }
.contribution-item small { display: block; color: #8b99aa; font-size: var(--type-caption); }
.contribution-item b { display: block; overflow: hidden; color: #334155; font-size: var(--type-body); font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.contribution-symbol { display: flex; align-items: center; gap: 6px; overflow: hidden; font-size: var(--type-body); font-weight: 600; white-space: nowrap; }
.contribution-symbol-text { overflow: hidden; text-overflow: ellipsis; }
.table-instrument { display: block; max-width: 180px; }
.instrument-company { display: block; overflow: hidden; color: #64748b; font-size: 12px; font-weight: 400; line-height: 1.5; text-overflow: ellipsis; white-space: nowrap; }
.portfolio-result.theme-dark .instrument-company { color: #9ca3af; }
.open-position-tag { flex: none; margin: 0; padding: 0 5px; border-color: rgba(250, 173, 20, .32); border-radius: 999px; background: rgba(250, 173, 20, .08); color: #ad6800; font-size: var(--type-caption); font-weight: 500; line-height: 18px; }
.contribution-item > .anticon { color: #52c41a; }
.review-facts { display: grid; grid-template-columns: 1.25fr .7fr .7fr .8fr 1.8fr; gap: 8px; margin-top: 10px; }
.review-facts div { min-width: 0; padding: 8px 10px; border-radius: 7px; background: #f8fafc; }
.review-facts span { display: block; color: #7c8ca1; font-size: var(--type-caption); }
.review-facts strong { display: block; overflow: hidden; color: #334155; font-size: var(--type-metric); text-overflow: ellipsis; white-space: nowrap; }
.inline-review-chart { width: 100%; height: 520px; margin-top: 10px; overflow: hidden; border-radius: 8px; }
.review-source-note { margin: 8px 0 0; color: #7c8ca1; font-size: var(--type-caption); }
.review-snapshot-empty { margin: 16px 0 4px; padding: 28px 12px; border: 1px dashed #d9e2ec; border-radius: 8px; background: #fafcff; }
.inline-review-chart /deep/ .chart-left,
.inline-review-chart /deep/ .chart-wrapper { width: 100% !important; height: 100% !important; min-height: 0 !important; max-height: none !important; }
.inline-review-chart /deep/ .kline-chart-container { height: auto !important; min-height: 0 !important; max-height: none !important; }
.portfolio-chart { width: 100%; height: 520px; background: #fbfcfd; }
.assumption-strip, .overview-grid, .status-grid { display: grid; gap: 8px; margin-top: 12px; }
.assumption-strip { grid-template-columns: repeat(8, minmax(104px, 1fr)); overflow: hidden; border: 1px solid #e5e9ee; border-radius: 8px; }
.assumption-strip div { min-width: 0; padding: 8px 9px; border-right: 1px solid #e5e9ee; background: #f8fafc; }
.assumption-strip div:last-child { border-right: 0; }
.assumption-strip span { display: block; color: #7c8ca1; font-size: var(--type-body); }
.assumption-strip strong { display: block; color: #334155; font-size: var(--type-body); }
.overview-grid { grid-template-columns: repeat(4, 1fr); }
.overview-card, .status-card { display: flex; justify-content: space-between; align-items: center; }
.overview-card strong, .status-card strong { font-size: var(--type-hero); }
.status-grid { grid-template-columns: repeat(4, 1fr); }
.status-card.status-partial { border-color: rgba(250, 173, 20, .45); }
.status-card.status-deferred { border-color: rgba(24, 144, 255, .45); }
.status-card.status-rejected { border-color: rgba(255, 77, 79, .45); }
.result-tabs { margin-top: 10px; }
.grid-accounting-alert { margin-bottom: 12px; }
.completed-trades-table /deep/ .ant-table-body {
  scrollbar-width: thin;
  scrollbar-color: var(--qd-scrollbar-thumb, rgba(15, 23, 42, .22)) transparent;
}
.completed-trades-table /deep/ .ant-table-body::-webkit-scrollbar { width: 6px; height: 6px; }
.completed-trades-table /deep/ .ant-table-body::-webkit-scrollbar-track {
  background: transparent;
}
.completed-trades-table /deep/ .ant-table-body::-webkit-scrollbar-thumb {
  min-width: 72px;
  border: 1px solid transparent;
  border-radius: 999px;
  background: var(--qd-scrollbar-thumb, rgba(15, 23, 42, .22));
  background-clip: padding-box;
}
.completed-trades-table /deep/ .ant-table-body::-webkit-scrollbar-thumb:hover {
  background: var(--qd-scrollbar-thumb-hover, var(--primary-color, #1890ff));
  background-clip: padding-box;
}
.coverage-notice { order: 0; display: flex; align-items: center; gap: 10px; padding: 10px 12px; margin-bottom: 10px; border: 1px solid #e5e9ee; border-radius: 8px; background: #f8fafc; color: #64748b; }
.coverage-notice > .anticon { color: var(--primary-color, #1890ff); }
.coverage-notice-copy { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; gap: 4px 10px; }
.coverage-notice-copy strong { color: #334155; }
.coverage-notice > .ant-btn { flex: none; }
.theme-dark .coverage-notice { border-color: #2d2d2d; background: #151515; color: #9ca3af; }
.theme-dark .coverage-notice-copy strong { color: #e5e7eb; }
.coverage-details > p { margin-bottom: 16px; line-height: 1.6; }
.coverage-details /deep/ .ant-table { min-width: 0; }
.coverage-details /deep/ .ant-table table { min-width: 0; width: 100%; table-layout: fixed; }
.coverage-details /deep/ .ant-table-tbody > tr > td { white-space: normal; overflow-wrap: anywhere; }
@container (max-width: 480px) {
  .coverage-notice { flex-wrap: wrap; align-items: flex-start; }
  .coverage-notice-copy { flex-basis: calc(100% - 28px); }
  .coverage-notice > .ant-btn { margin-left: 20px; }
}
.audit-summary { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; padding: 12px; border-radius: 8px; }
.audit-summary.passed { color: #52c41a; background: rgba(82, 196, 26, .08); }
.audit-summary.failed { color: #ff4d4f; background: rgba(255, 77, 79, .08); }
.audit-summary div { display: flex; flex-direction: column; }
.audit-summary span { color: #7c8ca1; font-size: var(--type-body); }
.portfolio-result.theme-dark .metrics-grid, .portfolio-result.theme-dark .assumption-strip { border-color: #2d2d2d; }
.portfolio-result.theme-dark .benchmark-analysis-card { border-color: #2d2d2d; background: #111111; }
.portfolio-result.theme-dark .benchmark-analysis-heading h3, .portfolio-result.theme-dark .benchmark-analysis-metric strong { color: #e8e8e8; }
.portfolio-result.theme-dark .benchmark-analysis-metric > span { color: #8c8c8c; }
.portfolio-result.theme-dark .benchmark-analysis-metric { border-color: #303030; background: #171717; }
.portfolio-result.theme-dark .benchmark-analysis-metric .anticon { color: #737373; }
.portfolio-result.theme-dark .benchmark-analysis-subheading { border-top-color: #303030; color: #bfbfbf; }
.portfolio-result.theme-dark .benchmark-analysis-meta /deep/ .ant-tag { border-color: #3a3a3a; color: #bfbfbf; background: #1f1f1f; }
.portfolio-result.theme-dark .benchmark-analysis-meta /deep/ .analysis-accent-tag { border-color: color-mix(in srgb, var(--analysis-accent) 40%, #303030); color: var(--analysis-accent); background: color-mix(in srgb, var(--analysis-accent) 10%, #151515); }
.portfolio-result.theme-dark .metric-card, .portfolio-result.theme-dark .overview-card, .portfolio-result.theme-dark .status-card, .portfolio-result.theme-dark .assumption-strip div, .portfolio-result.theme-dark .review-facts div { border-color: #2d2d2d; background: #151515; }
.portfolio-result.theme-dark .portfolio-contribution-panel { border-color: rgba(255,255,255,.1); background: #0d0d0d; }
.portfolio-result.theme-dark .contribution-heading strong, .portfolio-result.theme-dark .contribution-item b, .portfolio-result.theme-dark .contribution-symbol { color: #e5e7eb; }
.portfolio-result.theme-dark .contribution-item { border-color: rgba(255,255,255,.1); background: #151515; color: #e5e7eb; }
.portfolio-result.theme-dark .contribution-item:hover { border-color: #389e0d; }
.portfolio-result.theme-dark .contribution-item.active { border-color: #52c41a; background: rgba(82,196,26,.12); }
.portfolio-result.theme-dark .open-position-tag { border-color: rgba(250, 173, 20, .4); background: rgba(250, 173, 20, .12); color: #ffd666; }
.portfolio-result.theme-dark .metric-card strong, .portfolio-result.theme-dark .overview-card strong, .portfolio-result.theme-dark .status-card strong, .portfolio-result.theme-dark .chart-heading h3, .portfolio-result.theme-dark .trade-review-heading h3, .portfolio-result.theme-dark .review-facts strong, .portfolio-result.theme-dark .assumption-strip strong { color: #e5e7eb; }
.liquidation-alert { margin-top: 0; margin-bottom: 10px; }
.portfolio-result.theme-dark .chart-card, .portfolio-result.theme-dark .trade-review-card { border-color: #2d2d2d; background: #111111; }
.portfolio-result.theme-dark .chart-heading { border-bottom-color: #242424; background: #111111; }
.portfolio-result.theme-dark .chart-context { color: #7f8a99; }
.portfolio-result.theme-dark .chart-context span + span::before { color: #4b5563; }
.portfolio-result.theme-dark .chart-scale-toggle { border-color: #343434; background: #1a1a1a; }
.portfolio-result.theme-dark .chart-scale-toggle /deep/ .ant-radio-button-wrapper { color: #a3a3a3; }
.portfolio-result.theme-dark .chart-scale-toggle /deep/ .ant-radio-button-wrapper-checked:not(.ant-radio-button-wrapper-disabled) { color: #fff; }
.portfolio-result.theme-dark .portfolio-chart { background: #101010; }
.portfolio-result.theme-dark .review-snapshot-empty { border-color: rgba(255,255,255,.12); background: rgba(255,255,255,.025); }
.portfolio-result.theme-dark .result-trustbar.is-success { border-color: #315d22; background: #13200f; color: #73d13d; }
.portfolio-result.theme-dark .result-trustbar.is-warning { border-color: #664d03; background: #211b08; color: #ffc53d; }
.portfolio-result.theme-dark .result-trustbar.is-error { border-color: #6b2525; background: #251111; color: #ff7875; }
.portfolio-result.theme-dark .result-trustbar span { color: rgba(255, 255, 255, .56); }
.portfolio-result.theme-dark .result-trustbar /deep/ .trust-tag { font-weight: 500; }
.portfolio-result.theme-dark .result-trustbar /deep/ .trust-tag--success { border-color: #315d22; background: rgba(82, 196, 26, .18); color: #b7eb8f; }
.portfolio-result.theme-dark .result-trustbar /deep/ .trust-tag--error { border-color: #6b2525; background: rgba(255, 77, 79, .18); color: #ffa39e; }
.portfolio-result.theme-dark .result-trustbar /deep/ .trust-tag--info { border-color: #164c7e; background: rgba(24, 144, 255, .18); color: #91d5ff; }
.portfolio-result.theme-dark .result-trustbar /deep/ .trust-tag--warning { border-color: #664d03; background: rgba(250, 173, 20, .18); color: #ffe58f; }
@media (max-width: 1500px) { .metrics-grid { grid-template-columns: repeat(6, minmax(95px, 1fr)); } .assumption-strip { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
@media (max-width: 900px) { .metrics-grid, .overview-grid, .status-grid, .assumption-strip { grid-template-columns: repeat(2, 1fr); } .metrics-grid .metric-card, .assumption-strip div { border-right: 0; border-bottom: 1px solid #e5e9ee; } }
@media (max-width: 1280px) { .benchmark-analysis-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 900px) { .benchmark-analysis-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 560px) { .benchmark-analysis-grid { grid-template-columns: 1fr; } }

@container (max-width: 920px) {
  .analysis-workspace { grid-template-columns: 1fr; }
  .contribution-list { grid-template-columns: 1fr; }
  .review-facts { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .review-facts > div:last-child { grid-column: ~"1 / -1"; }
  .analysis-workspace .portfolio-chart { height: 520px; }
}
@container (max-width: 540px) {
  .contribution-item { grid-template-columns: repeat(3, minmax(0, 1fr)) 18px; }
  .contribution-symbol { grid-column: ~"1 / -1"; }
  .review-facts { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@container (max-width: 860px) {
  .chart-heading { align-items: flex-start; }
  .chart-context span { white-space: normal; }
  .benchmark-analysis-heading { grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .benchmark-analysis-title { grid-row: 1; grid-column: 1; }
  .benchmark-analysis-meta { grid-row: 2; grid-column: 1; justify-content: flex-start; }
  .analysis-summary-column .benchmark-analysis-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (max-width: 900px) { .review-facts { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 1150px) { .contribution-list { grid-template-columns: 1fr; } }
@media (max-width: 720px) { .result-trustbar { align-items: flex-start; flex-direction: column; }.result-trustbar > div { flex-wrap: wrap; } }
@media (max-width: 720px) {
  .trade-review-heading { flex-wrap: wrap; }
  .review-symbol-select { width: 100%; min-width: 0; }
  .contribution-item { grid-template-columns: repeat(3, minmax(0, 1fr)) 18px; }
  .contribution-symbol { grid-column-start: 1; grid-column-end: -1; }
  .contribution-heading { align-items: flex-start; flex-direction: column; gap: 4px; }
}
</style>
