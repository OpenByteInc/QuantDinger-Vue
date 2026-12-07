<template>
  <section class="backtest-experiment" :class="{ 'is-dark': isDark }" :aria-busy="pending || running">
    <h4>{{ proposal.title }}</h4>
    <div v-for="(value, name) in proposal.changes" :key="name" class="experiment-change">
      <code>{{ name }}</code><span>{{ proposal.current[name] }} → <strong>{{ value }}</strong></span>
    </div>
    <p>{{ proposal.hypothesis }}</p>
    <details><summary>{{ $t('backtestChat.experimentPlan') }}</summary><p>{{ proposal.validation }}</p><p>{{ $t('backtestChat.experimentScope') }}</p></details>
    <div v-if="result" class="experiment-result">
      <span>{{ $t('backtestChat.experimentComplete') }}</span>
      <p>{{ $t('backtestChat.experimentReturn') }} <strong>{{ delta(result.comparison && result.comparison.returnDelta) }}</strong> · {{ $t('backtestChat.experimentDrawdown') }} <strong>{{ delta(result.comparison && result.comparison.drawdownDelta) }}</strong></p>
      <p class="experiment-scope">{{ $t('backtestChat.experimentScope') }}</p>
      <div class="experiment-actions">
        <button type="button" :disabled="disabled" @click="$emit('analyze', jobId)">{{ $t('backtestChat.experimentAnalyze') }}</button>
        <button type="button" :disabled="disabled" @click="$emit('open', result)">{{ $t('backtestChat.experimentOpen') }}</button>
      </div>
    </div>
    <div v-else class="experiment-actions">
      <template v-if="running">
        <span role="status"><a-icon type="loading" spin /> {{ $t('backtestChat.experimentRunning') }}</span>
        <button type="button" :disabled="pending" @click="cancel">{{ $t('backtestChat.experimentCancel') }}</button>
      </template>
      <span v-else-if="jobId && status === 'cancelled'">{{ $t('backtestChat.experimentCancelled') }}</span>
      <a-popconfirm
        v-else-if="!jobId || status === 'failed'"
        placement="topLeft"
        :overlay-class-name="'experiment-confirm' + (isDark ? ' is-dark' : '')"
        :title="$t('backtestChat.experimentConfirm')"
        :ok-text="$t(status === 'failed' ? 'backtestChat.experimentRetry' : 'backtestChat.experimentStart')"
        :cancel-text="$t('backtestChat.experimentCancel')"
        @confirm="start">
        <span><button type="button" :disabled="disabled || pending || !reportId">{{ $t(status === 'failed' ? 'backtestChat.experimentRetry' : 'backtestChat.experimentStart') }}</button></span>
      </a-popconfirm>
      <button v-if="pollFailed" type="button" :disabled="pending" @click="jobId ? poll() : restore()">{{ $t('backtestChat.experimentReconnect') }}</button>
    </div>
    <div v-if="error" class="experiment-error" role="alert">
      <p><a-icon type="exclamation-circle" /> {{ $t(error) }}</p>
      <p v-if="error === 'backtestChat.experimentFailed'" class="experiment-error-reason">{{ failureReason }}</p>
      <div v-if="error === 'backtestChat.experimentFailed'" class="experiment-actions">
        <button type="button" :disabled="disabled || pending" @click="$emit('revise', { title: proposal.title, reason: failureReason })">{{ $t('backtestChat.experimentRevise') }}</button>
      </div>
    </div>
  </section>
</template>

<script>
import { startBacktestExperiment, findBacktestExperiment, getStrategyEvolutionJob, cancelStrategyEvolutionJob } from '@/api/strategy'
import { translateStrategyRuntimeError } from '@/utils/strategyRuntimeError'

export default {
  name: 'BacktestExperiment',
  props: { proposal: { type: Object, required: true }, runId: { type: Number, required: true }, comparisonId: { type: Number, default: 0 }, reportId: { type: Number, default: 0 }, disabled: Boolean, isDark: Boolean },
  data: () => ({ jobId: '', status: '', result: null, pending: false, error: '', errorDetail: '', pollFailed: false, timer: null, alive: true }),
  computed: {
    running () { return ['queued', 'running'].includes(this.status) },
    failureReason () {
      const raw = String(this.errorDetail || '').split(/\r?\n/, 1)[0].trim()
      if (!raw || raw === 'backtestChat.experimentFailed') return this.$t('backtestChat.experimentUnknownReason')
      return this.$te(raw) ? this.$t(raw) : translateStrategyRuntimeError(raw, key => this.$t(key))
    },
    request () { return { run_id: this.runId, comparison_run_id: this.comparisonId || 0, report_id: this.reportId, experiment_id: this.proposal.id } }
  },
  mounted () { this.restore() },
  beforeDestroy () { this.alive = false; clearTimeout(this.timer) },
  methods: {
    delta (value) { return Number.isFinite(value) ? this.$t('backtestChat.experimentDelta', { value: (value > 0 ? '+' : '') + value.toFixed(2) }) : '—' },
    async restore () {
      if (!this.reportId) return
      this.pending = true; this.pollFailed = false; this.error = ''
      try {
        const res = await findBacktestExperiment(this.request)
        if (!this.alive) return
        if (res.code !== 1) throw new Error()
        this.jobId = res.data.jobId || ''
        if (this.jobId) await this.poll()
      } catch (_) { if (this.alive) { this.pollFailed = true; this.error = 'backtestChat.experimentConnection' } } finally { if (this.alive) this.pending = false }
    },
    async start () {
      if (this.disabled || this.pending || (this.jobId && this.status !== 'failed') || !this.reportId) return
      this.pending = true; this.error = ''; this.errorDetail = ''
      try {
        const res = await startBacktestExperiment(this.request)
        if (!this.alive) return
        if (res.code !== 1 || !res.data || !res.data.jobId) throw new Error(res.msg || '')
        this.jobId = res.data.jobId
        await this.poll()
      } catch (error) { if (this.alive) { this.error = 'backtestChat.experimentFailed'; this.errorDetail = error.backendMessage || error.message || '' } } finally { if (this.alive) this.pending = false }
    },
    async poll () {
      clearTimeout(this.timer)
      this.pollFailed = false; this.error = ''; this.errorDetail = ''
      try {
        const res = await getStrategyEvolutionJob(this.jobId)
        if (!this.alive) return
        if (res.code !== 1 || !res.data) throw new Error()
        this.status = res.data.status
        this.result = this.status === 'succeeded' ? res.data.result : null
        if (this.status === 'failed') {
          this.error = 'backtestChat.experimentFailed'
          this.errorDetail = res.data.error || (res.data.progress && res.data.progress.error) || ''
        }
        if (this.running) this.timer = setTimeout(() => this.poll(), 2500)
      } catch (_) { if (this.alive) { this.pollFailed = true; this.error = 'backtestChat.experimentConnection' } }
    },
    async cancel () {
      this.pending = true
      try { await cancelStrategyEvolutionJob(this.jobId); if (this.alive) await this.poll() } catch (_) { if (this.alive) this.error = 'backtestChat.experimentConnection' } finally { if (this.alive) this.pending = false }
    }
  }
}
</script>

<style scoped>
.backtest-experiment { margin: 12px 0; padding: 14px; border: 1px solid var(--ra-line); border-radius: 10px; color: var(--ra-text); font-size: 13px; overflow-wrap: anywhere; }
.backtest-experiment h4 { margin: 0 0 10px; color: inherit; font-size: 14px; }
.backtest-experiment p { margin: 10px 0; line-height: 1.65; }
.experiment-change { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 4px 12px; margin: 6px 0; }
.experiment-change strong { color: #ad4e00; font-variant-numeric: tabular-nums; }
.backtest-experiment.is-dark .experiment-change strong { color: #ffc069; }
.backtest-experiment summary { color: var(--ra-muted); cursor: pointer; }
.experiment-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin-top: 12px; }
.experiment-actions button { border: 1px solid var(--ra-line); border-radius: 6px; padding: 5px 10px; background: var(--ra-subtle); color: var(--ra-text); cursor: pointer; }
.experiment-actions button:hover, .experiment-actions a { color: var(--primary-color); }
.experiment-actions button:disabled { opacity: .5; cursor: not-allowed; }
.experiment-actions button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
.experiment-result { border-top: 1px solid var(--ra-line); padding-top: 10px; margin-top: 12px; }
.experiment-scope { color: var(--ra-muted); font-size: 12px; }
.experiment-error { margin-top: 12px; padding: 12px; border-radius: 8px; background: var(--ra-subtle); color: var(--ra-text); font-size: 13px; }
.experiment-error p { margin: 0; }
.experiment-error .experiment-error-reason { margin-top: 8px; }
.experiment-error .anticon { margin-right: 4px; }
</style>

<style>
.experiment-confirm { padding-left: 12px; padding-right: 12px; max-width: 100vw; box-sizing: border-box; }
.experiment-confirm .ant-popover-inner { max-width: min(320px, calc(100vw - 32px)); }
.experiment-confirm.is-dark .ant-popover-inner, .experiment-confirm.is-dark .ant-popover-arrow { background: #242424; border-color: #333; }
.experiment-confirm.is-dark .ant-popover-message { color: #e3e5e8; }
.experiment-confirm.is-dark .ant-btn:not(.ant-btn-primary) { background: #191919; border-color: #444; color: #e3e5e8; }
</style>
