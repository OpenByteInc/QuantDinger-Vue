<template>
  <main class="research-tasks">
    <header class="research-tasks__header">
      <a-button icon="arrow-left" @click="$emit('close')">{{ $t('researchTask.back') }}</a-button>
      <strong>{{ $t('researchTask.title') }}</strong>
      <a-button icon="plus" :disabled="pending" @click="newTask">{{ $t('researchTask.new') }}</a-button>
    </header>
    <div class="research-tasks__history">
      <a-select
        :value="task ? task.id : undefined"
        :disabled="pending"
        allow-clear
        :placeholder="$t('researchTask.history')"
        :aria-label="$t('researchTask.history')"
        @change="selectTask">
        <a-select-option v-for="item in history" :key="item.id" :value="item.id">{{ $t('researchTask.' + item.status) }} · {{ item.request.goal }}</a-select-option>
      </a-select>
      <a-button icon="reload" :loading="loading" :aria-label="$t('researchTask.reconnect')" @click="refresh" />
    </div>
    <div class="research-tasks__body" aria-live="polite">
      <p v-if="error" class="research-tasks__error" role="alert">{{ $t(error) }}</p>
      <template v-if="task">
        <div class="research-tasks__goal"><span>#{{ task.request.run_id }}</span><h3>{{ task.request.goal }}</h3></div>
        <div class="research-tasks__progress">
          <span><a-icon :type="active ? 'loading' : task.status === 'completed' ? 'check-circle' : 'info-circle'" /> {{ $t('researchTask.' + task.status) }}<template v-if="active"> · {{ $t('researchTask.' + state.phase) }}</template></span>
          <a-button v-if="active" size="small" :loading="pending" @click="cancel">{{ $t('researchTask.cancel') }}</a-button>
        </div>
        <p v-if="state.error" class="research-tasks__error" role="alert">{{ $t(state.error) }}</p>
        <p v-if="state.outcome" class="research-tasks__muted">{{ $t('researchTask.' + state.outcome) }}</p>
        <details v-if="state.final_report && state.report" class="research-tasks__initial">
          <summary>{{ $t('researchTask.initial') }}</summary>
          <div class="research-answer" v-html="markdown(answer(state.report))" />
        </details>
        <article v-if="state.report || state.final_report" class="research-answer" v-html="markdown(answer(state.final_report || state.report))" />
        <section v-if="state.proposal" class="research-tasks__proposal">
          <span class="research-tasks__muted">{{ $t('researchTask.proposal') }}</span>
          <h4>{{ state.proposal.title }}</h4>
          <div v-for="(value, name) in state.proposal.changes" :key="name" class="research-tasks__change"><code>{{ name }}</code><span>{{ state.proposal.current[name] }} → <strong>{{ value }}</strong></span></div>
          <p>{{ state.proposal.hypothesis }}</p>
        </section>
        <section v-if="state.result" class="research-tasks__result">
          <h4>{{ $t('researchTask.result') }}</h4>
          <p>{{ $t('backtestChat.experimentReturn') }} <strong>{{ delta(state.result.comparison && state.result.comparison.returnDelta) }}</strong> · {{ $t('backtestChat.experimentDrawdown') }} <strong>{{ delta(state.result.comparison && state.result.comparison.drawdownDelta) }}</strong></p>
          <p class="research-tasks__muted">{{ $t('backtestChat.experimentScope') }}</p>
          <div class="research-tasks__links">
            <router-link :to="{ path: '/strategy-ide', query: { tab: 'script', sourceId: state.result.sourceId } }">{{ $t('researchTask.openDraft') }} <a-icon type="arrow-right" /></router-link>
            <router-link :to="{ path: '/backtest-center', query: { mode: 'portfolio', sourceId: state.result.sourceId } }">{{ $t('researchTask.openBacktest') }} <a-icon type="arrow-right" /></router-link>
          </div>
        </section>
        <ai-usage-receipt v-if="task.ai_usage" :usage="task.ai_usage" />
        <template v-else><ai-usage-receipt v-for="(report, index) in [state.report, state.final_report].filter(Boolean)" :key="index" :usage="report.ai_usage" /></template>
      </template>
      <div v-else class="research-tasks__welcome">
        <a-icon type="experiment" />
        <h2>{{ $t('researchTask.heading') }}</h2>
        <p>{{ $t('researchTask.intro') }}</p>
        <div class="research-tasks__prompts"><button v-for="key in ['why', 'risk', 'costs', 'improve']" :key="key" type="button" @click="goal = $t('researchTask.' + key)">{{ $t('researchTask.' + key) }}</button></div>
      </div>
    </div>
    <section v-if="!task" class="research-tasks__compose">
      <a-select
        v-model="runId"
        show-search
        option-filter-prop="children"
        :placeholder="$t('researchTask.baseline')"
        :aria-label="$t('researchTask.baseline')"
        :loading="loading">
        <a-select-option v-for="run in runs" :key="run.id" :value="Number(run.id)">#{{ run.id }} · {{ run.strategy_name }} · {{ run.start_date }} — {{ run.end_date }}</a-select-option>
      </a-select>
      <p v-if="!loading && !error && !runs.length">{{ $t('researchTask.noRuns') }}</p>
      <div class="research-tasks__options">
        <a-checkbox v-model="validate">{{ $t('researchTask.validate') }}</a-checkbox>
        <label>{{ $t('researchTask.budget') }} <a-input-number v-model="budget" :min="1" :max="10000" :aria-label="$t('researchTask.budget')" /></label>
      </div>
      <p class="research-tasks__muted">{{ $t('researchTask.scope') }}</p>
      <ai-composer
        v-model="goal"
        :placeholder="$t('researchTask.placeholder')"
        :send-label="$t('researchTask.start')"
        :send-disabled="!runId || !model || !budget"
        :max-length="4000"
        :loading="pending"
        @submit="start">
        <template #model><ai-model-select v-model="model" :reasoning.sync="reasoning" allow-reasoning :disabled="pending" /></template>
      </ai-composer>
    </section>
  </main>
</template>

<script>
import AiComposer from '@/components/AiComposer.vue'
import AiModelSelect from '@/components/AiModelSelect.vue'
import AiUsageReceipt from '@/components/AiUsageReceipt.vue'
import { getStrategyBacktestHistory } from '@/api/strategy'
import { listResearchTasks, getResearchTask, startResearchTask, cancelResearchTask } from '@/api/researchTasks'
import { renderSafeMarkdown } from '@/utils/safeMarkdown'
import { reviewAnswer } from '@/utils/reviewAnswer'
import { highlightReviewValues } from '@/utils/reviewValueHighlight'

export default {
  name: 'ResearchTasks',
  components: { AiComposer, AiModelSelect, AiUsageReceipt },
  data: () => ({ history: [], runs: [], task: null, runId: undefined, goal: '', model: '', reasoning: '', budget: 200, validate: false, loading: false, pending: false, error: '', timer: null, alive: true, sequence: 0, submission: null }),
  computed: {
    state () { return (this.task && this.task.state) || {} },
    active () { return this.task && ['queued', 'running', 'waiting'].includes(this.task.status) }
  },
  mounted () { this.refresh() },
  beforeDestroy () { this.alive = false; this.sequence++; clearTimeout(this.timer) },
  methods: {
    markdown (text) { return highlightReviewValues(renderSafeMarkdown(reviewAnswer(text).text)) },
    answer (report) { const messages = (report && report.conversation) || []; return (messages[messages.length - 1] || {}).content || '' },
    delta (value) { return Number.isFinite(value) ? this.$t('backtestChat.experimentDelta', { value: (value > 0 ? '+' : '') + value.toFixed(2) }) : '—' },
    newTask () { if (this.pending) return; this.sequence++; clearTimeout(this.timer); this.task = null; this.error = ''; this.submission = null },
    async refresh () {
      this.loading = true; this.error = ''
      try {
        const [history, runs] = await Promise.all([listResearchTasks(), getStrategyBacktestHistory({ limit: 100 })])
        if (!this.alive) return
        this.history = history.data || []; this.runs = (runs.data || []).filter(run => run.status === 'success')
        if (this.task) await this.selectTask(this.task.id)
      } catch (_) { if (this.alive) this.error = 'researchTask.connection' } finally { if (this.alive) this.loading = false }
    },
    async selectTask (id) {
      if (!id) { this.newTask(); return }
      clearTimeout(this.timer)
      const sequence = ++this.sequence
      try {
        const response = await getResearchTask(id)
        if (!this.alive || sequence !== this.sequence) return
        if (response.code !== 1) throw new Error()
        this.task = response.data; this.error = ''
        if (this.active) this.timer = setTimeout(() => this.selectTask(id), 3000)
      } catch (_) { if (this.alive && sequence === this.sequence) this.error = 'researchTask.connection' }
    },
    async start () {
      if (this.pending || !this.runId || !this.goal.trim() || !this.model) return
      this.pending = true; this.error = ''
      const data = { run_id: this.runId, goal: this.goal, model: this.model, reasoning_choice: this.reasoning, budget: this.budget, validate: this.validate, language: this.$i18n.locale }
      const fingerprint = JSON.stringify(data)
      if (!this.submission || this.submission.fingerprint !== fingerprint) this.submission = { fingerprint, key: crypto.randomUUID() }
      try {
        const response = await startResearchTask(data, this.submission.key)
        if (!this.alive) return
        if (response.code !== 1) throw new Error(response.msg)
        this.task = response.data
        this.history = [this.task, ...this.history.filter(item => item.id !== this.task.id)]
        await this.selectTask(this.task.id)
      } catch (error) { if (this.alive) this.error = this.$te(error.backendMessage || error.message) ? error.backendMessage || error.message : 'researchTask.connection' } finally { if (this.alive) this.pending = false }
    },
    async cancel () {
      if (!this.task || this.pending) return
      const id = this.task.id
      this.pending = true
      try { await cancelResearchTask(id); if (this.alive && this.task && this.task.id === id) await this.selectTask(id) } catch (_) { if (this.alive) this.error = 'researchTask.connection' } finally { if (this.alive) this.pending = false }
    }
  }
}
</script>

<style scoped lang="less">
@import '../../../components/ai-assistant.less';
.research-tasks {
  --rt-bg: #fff; --rt-subtle: #f5f7fa; --rt-line: #e2e8f0; --rt-text: #27303f; --rt-muted: #7b8798;
  display: flex; flex-direction: column; flex: 1; min-width: 0; min-height: 0; height: 100%; overflow: auto; background: var(--rt-bg); color: var(--rt-text); border-radius: 12px;
  &__header, &__history, &__options, &__progress, &__links { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  &__header { padding: 14px 18px; border-bottom: 1px solid var(--rt-line); strong { flex: 1; } }
  &__history { padding: 12px 18px; .ant-select { flex: 1; min-width: 0; } }
  &__body { flex: 1; min-height: 160px; overflow: auto; padding: 16px 24px 28px; }
  &__welcome { max-width: 660px; margin: 16px auto; text-align: center; > .anticon { font-size: 28px; color: var(--rt-muted); } h2 { margin: 18px 0 12px; color: inherit; font-size: 22px; } > p { color: var(--rt-muted); } }
  &__prompts { .ai-assistant-prompt-grid(); margin-top: 28px; }
  &__compose { flex-shrink: 0; padding: 12px 18px 18px; border-top: 1px solid var(--rt-line); > .ant-select { width: 100%; } }
  &__options { margin: 12px 0 8px; justify-content: space-between; font-size: 12px; label { display: inline-flex; align-items: center; gap: 8px; } .ant-input-number { width: 84px; } }
  &__muted { color: var(--rt-muted); font-size: 12px; }
  &__error { border-left: 3px solid #d89614; background: var(--rt-subtle); padding: 12px; line-height: 1.7; }
  &__goal { span { color: var(--rt-muted); font-size: 12px; } h3 { font-size: 17px; color: inherit; line-height: 1.6; } }
  &__progress { justify-content: space-between; font-size: 13px; padding: 12px 0; border-bottom: 1px solid var(--rt-line); margin-bottom: 18px; }
  &__proposal, &__result { padding: 16px; margin-top: 16px; border: 1px solid var(--rt-line); border-radius: 10px; h4 { color: inherit; } p { line-height: 1.7; margin-top: 10px; } }
  &__change { display: flex; justify-content: space-between; gap: 12px; padding: 6px 0; code { overflow-wrap: anywhere; } }
  &__initial { margin-bottom: 18px; summary { color: var(--rt-muted); cursor: pointer; } }
  ::v-deep .ant-select-selection, ::v-deep .ant-input-number { background: var(--rt-bg); border-color: var(--rt-line); color: var(--rt-text); }
  ::v-deep .ant-checkbox-wrapper { color: var(--rt-text); }
  ::v-deep .ant-btn { background: var(--rt-bg); border-color: var(--rt-line); color: var(--rt-text); }
}
.research-answer { font-size: 14px; line-height: 1.85; overflow-wrap: anywhere; color: var(--rt-text); ::v-deep h1, ::v-deep h2, ::v-deep h3, ::v-deep h4 { color: inherit; font-size: 1.1em; margin: 18px 0 10px; } ::v-deep pre, ::v-deep .qd-markdown-table-wrap { overflow-x: auto; max-width: 100%; } ::v-deep pre { background: var(--rt-subtle); padding: 12px; border-radius: 8px; } }
@media (max-width: 600px) { .research-tasks { &__body { padding: 12px; } &__header { padding: 10px; gap: 6px; strong { font-size: 12px; } } &__welcome { margin: 20px auto; } &__compose { padding: 10px; } } }
</style>
<style>
body.dark .research-tasks, body.realdark .research-tasks { --rt-bg: #191919; --rt-subtle: #242424; --rt-line: #353535; --rt-text: #e5e5e5; --rt-muted: #9da5b2; }
</style>
