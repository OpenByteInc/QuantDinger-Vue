<template>
  <section class="agent-task-card" aria-live="polite">
    <div class="agent-task-card__head">
      <button type="button" class="agent-task-card__toggle" :aria-expanded="expanded" @click="expanded = !expanded">
        <a-icon :type="active ? 'loading' : state.error || hasFailedSteps ? 'exclamation-circle' : task && task.status === 'completed' ? 'check-circle' : 'clock-circle'" />
        <span>{{ $t('researchTask.' + displayStatus) }}</span>
        <span v-if="state.events && state.events.length" class="agent-task-card__count">{{ $t('researchTask.steps', { count: state.events.length }) }}</span>
        <a-icon :type="expanded ? 'up' : 'down'" />
      </button>
      <a-button v-if="active || awaitingApproval" size="small" :loading="pending" @click="stop">{{ $t('researchTask.cancel') }}</a-button>
      <a-button v-if="error" size="small" icon="reload" @click="refresh">{{ $t('researchTask.reconnect') }}</a-button>
    </div>
    <ol v-if="expanded && state.events && state.events.length" class="agent-task-card__steps">
      <li v-for="(event, index) in state.events" :key="index">
        <a-icon :type="event.status === 'completed' ? 'check' : event.status === 'failed' ? 'exclamation-circle' : active ? 'loading' : 'clock-circle'" />
        {{ $t('researchTask.tool.' + event.skill) }}
      </li>
    </ol>
    <p v-if="error || state.error || hasFailedSteps" class="agent-task-card__error" role="alert">{{ $t(error || state.error || 'researchTask.partial') }}</p>
    <div v-if="awaitingApproval && state.proposal" class="agent-task-card__proposal">
      <strong>{{ state.proposal.title }}</strong>
      <div v-for="(value, name) in state.proposal.changes" :key="name" class="agent-task-card__change">
        <code>{{ name }}</code><span>{{ (state.proposal.current || {})[name] }} → <strong>{{ value }}</strong></span>
      </div>
      <p>{{ state.proposal.hypothesis }}</p>
      <small>{{ $t('researchTask.confirmScope') }}</small>
      <a-button type="primary" :loading="pending" @click="approve">{{ $t('researchTask.approve') }}</a-button>
    </div>
    <div v-if="state.result" class="agent-task-card__result">
      <strong>{{ $t('researchTask.result') }}</strong>
      <p>{{ $t('backtestChat.experimentReturn') }} {{ delta(state.result.comparison && state.result.comparison.returnDelta) }} · {{ $t('backtestChat.experimentDrawdown') }} {{ delta(state.result.comparison && state.result.comparison.drawdownDelta) }}</p>
      <router-link :to="{ path: '/strategy-ide', query: { sourceId: state.result.sourceId, tab: 'script' } }">{{ $t('researchTask.openDraft') }} <a-icon type="arrow-right" /></router-link>
    </div>
  </section>
</template>

<script>
import { getResearchTask, cancelResearchTask, approveResearchTask } from '@/api/researchTasks'

export default {
  name: 'AgentTaskCard',
  props: { taskId: { type: String, required: true } },
  data: () => ({ task: null, expanded: false, pending: false, error: '', timer: null, alive: true, sequence: 0, settledKey: '' }),
  computed: {
    state () { return (this.task && this.task.state) || {} },
    hasFailedSteps () { return (this.state.events || []).some(event => event.status === 'failed') },
    displayStatus () { return this.task && this.task.status === 'completed' && this.hasFailedSteps ? 'partialStatus' : (this.task ? this.task.status : 'queued') },
    active () { return this.task && ['queued', 'running', 'waiting'].includes(this.task.status) },
    awaitingApproval () { return this.task && this.task.status === 'approval' }
  },
  watch: { taskId () { this.sequence++; this.task = null; this.expanded = false; this.refresh() } },
  mounted () { this.refresh() },
  beforeDestroy () { this.alive = false; this.sequence++; clearTimeout(this.timer) },
  methods: {
    delta (value) { return Number.isFinite(value) ? this.$t('backtestChat.experimentDelta', { value: (value > 0 ? '+' : '') + value.toFixed(2) }) : '—' },
    async refresh () {
      clearTimeout(this.timer)
      const sequence = ++this.sequence
      try {
        const response = await getResearchTask(this.taskId)
        if (!this.alive || sequence !== this.sequence) return
        if (response.code !== 1) throw new Error()
        this.task = response.data; this.error = ''
        if (this.state.failure) this.$emit('answer', '')
        else if (this.state.answer) this.$emit('answer', this.state.answer)
        if (this.task.ai_usage) this.$emit('usage', this.task.ai_usage)
        const usage = this.task.ai_usage
        if (!this.active && usage && !usage.pending) {
          const key = this.taskId + ':' + usage.charged_credits
          if (key !== this.settledKey) { this.settledKey = key; this.$emit('settled') }
        }
        if (this.active || this.awaitingApproval) this.timer = setTimeout(() => this.refresh(), this.awaitingApproval ? 10000 : 2500)
      } catch (_) { if (this.alive && sequence === this.sequence) this.error = 'researchTask.connection' }
    },
    async approve () { const token = this.state.approval_token; await this.act(id => approveResearchTask(id, token)) },
    async stop () { await this.act(cancelResearchTask) },
    async act (operation) {
      if (this.pending) return
      const id = this.taskId
      this.pending = true
      try { await operation(id); if (this.alive && id === this.taskId) await this.refresh() } catch (_) { if (this.alive) this.error = 'researchTask.connection' } finally { if (this.alive) this.pending = false }
    }
  }
}
</script>

<style scoped lang="less">
.agent-task-card {
  margin: 12px 0 0; padding: 8px 0 0; border-top: 1px solid var(--qd-border-soft, #e2e8f0);
  color: var(--qd-text, #27303f); font-size: 13px; line-height: 1.6;
  &__head { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
  &__toggle { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; min-height: 32px; padding: 4px 0; border: 0; background: transparent; color: var(--qd-text-muted, #687384); font: inherit; cursor: pointer; text-align: left; }
  &__toggle:hover { color: var(--qd-text, #27303f); }
  &__toggle:focus-visible { outline: 2px solid var(--primary-color, #3154e8); outline-offset: 4px; border-radius: 4px; }
  &__count { font-variant-numeric: tabular-nums; }
  &__steps { list-style: none; padding: 0 0 0 20px; margin: 4px 0 8px; color: var(--qd-text-muted, #687384); li { display: flex; align-items: center; gap: 8px; padding: 4px 0; } }
  &__error { margin: 4px 0 8px; color: var(--qd-text-muted, #687384); }
  &__proposal, &__result { border-top: 1px solid var(--qd-border-soft, #e2e8f0); padding-top: 12px; margin-top: 12px; small { display: block; margin-bottom: 10px; color: var(--qd-text-muted, #7b8798); } }
  &__change { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; padding: 8px 0; code { overflow-wrap: anywhere; } }
  .ant-btn:not(.ant-btn-primary) { background: var(--qd-panel, #fff); color: inherit; border-color: var(--qd-border-soft, #e2e8f0); }
}
</style>
