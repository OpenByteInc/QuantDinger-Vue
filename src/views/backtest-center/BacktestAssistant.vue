<template>
  <strategy-review-assistant
    ref="assistant"
    :key="runId + ':' + comparisonId"
    :strategy-id="runId"
    :adapter="adapter"
    :is-dark="isDark">
    <template #context="{ busy }">
      <div class="backtest-review-context">
        <div class="backtest-review-current">
          <a-icon type="experiment" />
          <span :title="label(currentRun)">{{ label(currentRun) }}</span>
          <a-tooltip :title="$t('backtestChat.contextHelp')">
            <button type="button" class="backtest-context-help" :aria-label="$t('backtestChat.contextInfo')"><a-icon type="info-circle" /></button>
          </a-tooltip>
        </div>
        <a-popover v-model="compareOpen" trigger="click" placement="bottomRight" :overlay-class-name="'backtest-compare-popup' + (isDark ? ' is-dark' : '')">
          <div slot="content" class="backtest-compare-picker">
            <div class="backtest-compare-heading">
              {{ $t('backtestChat.compareAction') }}
              <a-tooltip :title="$t('backtestChat.compareHelp')"><button type="button" class="backtest-context-help" :aria-label="$t('backtestChat.compareHelp')"><a-icon type="info-circle" /></button></a-tooltip>
            </div>
            <a-select
              v-model="comparisonId"
              allow-clear
              show-search
              option-filter-prop="children"
              :disabled="busy"
              :placeholder="$t('backtestChat.compare')"
              :aria-label="$t('backtestChat.compare')"
              @change="changeComparison">
              <a-select-option v-for="item in comparisonRuns" :key="Number(item.id)" :value="Number(item.id)">{{ label(item) }}</a-select-option>
            </a-select>
          </div>
          <span class="backtest-compare-anchor"><button
            type="button"
            class="backtest-compare-button"
            :disabled="busy"
            :class="{ 'is-selected': comparisonId }"
            :aria-expanded="compareOpen ? 'true' : 'false'"
            :title="comparisonId ? label(comparisonRuns.find(item => Number(item.id) === comparisonId) || { id: comparisonId }) : undefined">
            <a-icon type="swap" />{{ $t('backtestChat.compareAction') }}<span v-if="comparisonId"> #{{ comparisonId }}</span>
          </button></span>
        </a-popover>
      </div>
    </template>
    <template #experiments="{ message, reportId, latest, busy }">
      <backtest-experiment
        v-for="proposal in latest ? (message.experiments || []) : []"
        :key="reportId + ':' + proposal.id"
        :proposal="proposal"
        :run-id="runId"
        :comparison-id="comparisonId || 0"
        :report-id="reportId || 0"
        :is-dark="isDark"
        :disabled="busy"
        @analyze="continueResearch($event, reportId)"
        @revise="reviseExperiment"
        @open="$emit('open-experiment', $event)" />
    </template>
    <template #evidence="{ message }">
      <details v-if="message.context" class="backtest-review-evidence">
        <summary>{{ $t('reviewChat.evidence') }}</summary>
        <div v-for="item in message.context.runs" :key="item.run_id">
          <p>#{{ item.run_id }} · {{ item.start }} — {{ item.end }}</p>
          <p>{{ $t(item.source_available ? 'backtestChat.frozenSource' : 'backtestChat.sourceMissing') }}<template v-if="item.source_truncated"> · {{ $t('backtestChat.sourceTruncated') }}</template></p>
          <p>{{ $t('backtestChat.coverage', { included: item.coverage.closedTrades.included, total: item.coverage.closedTrades.total == null ? '—' : item.coverage.closedTrades.total }) }}</p>
          <p v-if="item.coverage.closedTrades.sampled">{{ $t('backtestChat.sampled') }}</p>
        </div>
        <p v-if="message.context.differences.length">{{ $t('backtestChat.differences') }}: {{ message.context.differences.map(key => $t('backtestChat.field.' + key)).join(' · ') }}</p>
      </details>
    </template>
  </strategy-review-assistant>
</template>

<script>
import StrategyReviewAssistant from '@/views/strategy-center/components/StrategyReviewAssistant.vue'
import BacktestExperiment from './BacktestExperiment.vue'
import { reviewBacktest, getBacktestReviewHistory } from '@/api/strategy'

export default {
  name: 'BacktestAssistant',
  components: { StrategyReviewAssistant, BacktestExperiment },
  props: { runId: { type: Number, required: true }, runs: { type: Array, default: () => [] }, currentRun: { type: Object, required: true }, isDark: Boolean },
  data: () => ({ comparisonId: undefined, compareOpen: false, research: null }),
  computed: {
    comparisonRuns () { return this.runs.filter(item => Number(item.id) !== this.runId && item.status === 'success') },
    adapter () {
      const comparison = this.comparisonId || 0
      return {
        locale: 'backtestChat',
        prompts: ['why', 'trades', 'adjust', 'compare'],
        send: (id, data) => reviewBacktest({ ...data, ...(this.research && this.research.reportId === data.parent_report_id ? { research_job_id: this.research.jobId } : {}), parent_report_id: data.parent_report_id || 0, run_id: id, comparison_run_id: comparison }),
        history: (id, params) => getBacktestReviewHistory({ ...params, run_id: id, comparison_run_id: comparison })
      }
    }
  },
  watch: { runId () { this.comparisonId = undefined; this.compareOpen = false; this.research = null } },
  methods: {
    label (item) { return ['#' + (item.id || this.runId), item.strategy_name || item.name, item.market, item.timeframe].filter(Boolean).join(' · ') },
    changeComparison () { this.compareOpen = false; this.research = null; this.$nextTick(() => this.$refs.assistant.show()) },
    continueResearch (jobId, reportId) {
      this.research = { jobId, reportId }
      this.$refs.assistant.draft = this.$t('backtestChat.experimentFollowup')
      this.$nextTick(() => this.$refs.assistant.$refs.composer.focus())
    },
    reviseExperiment ({ title, reason }) {
      this.research = null
      this.$refs.assistant.draft = this.$t('backtestChat.experimentRevisePrompt', { title, reason })
      this.$nextTick(() => this.$refs.assistant.$refs.composer.focus())
    }
  }
}
</script>

<style scoped>
.backtest-review-context { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; }
.backtest-review-current { flex: 1; min-width: 0; display: flex; align-items: center; gap: 4px; font-size: 12px; }
.backtest-review-current > span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.backtest-context-help { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; width: 24px; height: 28px; padding: 0; border: 0; background: transparent; color: inherit; cursor: help; }
.backtest-compare-anchor { display: inline-flex; flex-shrink: 0; }
.backtest-compare-button { display: inline-flex; align-items: center; gap: 4px; flex-shrink: 0; height: 32px; padding: 0 8px; border: 1px solid var(--ra-line); border-radius: 6px; color: var(--ra-muted); background: transparent; font-size: 12px; cursor: pointer; }
.backtest-compare-button:hover, .backtest-compare-button.is-selected { color: var(--primary-color); background: var(--ra-subtle); }
.backtest-compare-button:disabled { opacity: .5; cursor: not-allowed; }
.backtest-compare-button:focus-visible, .backtest-context-help:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
.backtest-review-evidence { margin: 12px 0 8px; color: var(--ra-muted); font-size: 11px; }
.backtest-review-evidence summary { cursor: pointer; }
.backtest-review-evidence p { margin: 6px 0; }
</style>

<style>
.backtest-compare-picker { width: min(300px, calc(100vw - 64px)); }
.backtest-compare-heading { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; font-size: 13px; }
.backtest-compare-picker .ant-select { width: 100%; }
.backtest-compare-popup.is-dark .ant-popover-inner, .backtest-compare-popup.is-dark .ant-popover-arrow { background: #242424; border-color: #333; }
.backtest-compare-popup.is-dark .ant-popover-inner-content, .backtest-compare-popup.is-dark .ant-select-selection { color: #e3e5e8; }
.backtest-compare-popup.is-dark .ant-select-selection { background: #191919; border-color: #333; }
.backtest-compare-popup.is-dark .ant-select-arrow { color: #a2a8b0; }
</style>
