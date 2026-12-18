<template>
  <div class="review-assistant" :class="{ 'is-dark': isDark }">
    <button
      v-show="!open"
      ref="launcher"
      class="review-launcher"
      type="button"
      aria-haspopup="dialog"
      aria-controls="review-ai-dialog"
      :aria-expanded="open ? 'true' : 'false'"
      :aria-busy="loading ? 'true' : 'false'"
      @click="show">
      <a-icon v-if="loading" type="loading" spin />
      <QuantCatIcon v-else />
      <span>{{ copy('title') }}</span>
    </button>
    <section
      v-show="open"
      ref="dialog"
      id="review-ai-dialog"
      class="review-window"
      role="dialog"
      tabindex="-1"
      :aria-label="copy('title')"
      @keydown.esc.stop="minimize">
      <header class="review-header">
        <div class="review-header-title"><a-icon type="code" /><strong>{{ copy('title') }}</strong></div>
        <div class="review-header-actions">
          <a-popover v-model="historyOpen" trigger="click" placement="bottomRight" :overlay-class-name="'review-history-popup' + (isDark ? ' is-dark' : '')">
            <div slot="content" class="review-history">
              <div class="review-history-heading">{{ $t('reviewChat.history') }}</div>
              <div class="review-history-list" :aria-label="$t('reviewChat.history')">
                <button
                  v-for="item in history"
                  :key="item.id"
                  type="button"
                  class="review-history-item"
                  :class="{ 'is-selected': item.id === historyId }"
                  :aria-current="item.id === historyId ? 'true' : undefined"
                  :disabled="loading || historyLoading"
                  @click="selectHistory(item.id)">
                  <a-icon type="message" />
                  <span><time>{{ formatTime(item.created_at) }}</time><small>{{ item.question || $t('reviewChat.days', { days: item.lookback_days }) }}</small></span>
                  <a-icon v-if="item.id === historyId" type="check" />
                </button>
                <p v-if="!history.length" class="review-history-empty">{{ $t('reviewChat.historyEmpty') }}</p>
              </div>
            </div>
            <button type="button" class="review-icon-button" :title="$t('reviewChat.history')" :aria-label="$t('reviewChat.history')" :aria-expanded="historyOpen ? 'true' : 'false'"><a-icon type="history" /></button>
          </a-popover>
          <button
            type="button"
            class="review-icon-button"
            :title="$t('reviewChat.new')"
            :disabled="loading || historyLoading"
            :aria-label="$t('reviewChat.new')"
            @click="newConversation"><a-icon type="plus" /></button>
          <button type="button" class="review-icon-button" :title="$t('reviewChat.minimize')" :aria-label="$t('reviewChat.minimize')" @click="minimize"><a-icon type="close" /></button>
        </div>
      </header>
      <div class="review-context">
        <slot name="context" :busy="loading || historyLoading">
          <a-select
            :value="strategyId"
            show-search
            option-filter-prop="children"
            :disabled="loading"
            :aria-label="$t('reviewChat.strategy')"
            class="review-strategy"
            @change="$emit('select-strategy', $event)">
            <a-select-option v-for="item in strategies" :key="Number(item.id)" :value="Number(item.id)">{{ strategyLabel(item) }}</a-select-option>
          </a-select>
          <a-select v-model="lookbackDays" :disabled="loading || historyLoading" :aria-label="$t('reviewChat.scope')" class="review-scope">
            <a-select-option v-for="days in [7, 30, 90]" :key="days" :value="days">{{ $t('reviewChat.days', { days }) }}</a-select-option>
          </a-select>
          <a-tooltip :title="$t('reviewChat.contextHelp')"><a-icon type="info-circle" tabindex="0" :aria-label="$t('reviewChat.contextHelp')" /></a-tooltip>
        </slot>
      </div>
      <div ref="messages" class="review-messages" :aria-busy="loading || historyLoading">
        <a-spin v-if="historyLoading" />
        <div v-else-if="!messages.length" class="review-welcome">
          <a-icon type="code" />
          <h3>{{ copy('welcome') }}</h3>
          <div class="review-quick-prompts">
            <button v-for="key in (adapter ? adapter.prompts : prompts)" :key="key" type="button" @click="usePrompt(key)">{{ copy('prompt.' + key) }}</button>
          </div>
        </div>
        <article v-for="(message, index) in messages" :key="index" class="review-message" :class="message.role">
          <div class="review-message-role">
            {{ message.role === 'user' ? $t('strategyIde.aiWorkspace.you') : 'AI' }}
            <span v-if="!adapter && message.role === 'assistant'">{{ reviewPeriodLabel(message) }}</span>
            <span v-if="message.role !== 'user' && message.content" class="review-message-badge">{{ $t('strategyIde.aiWorkspace.discussionBadge') }}</span>
          </div>
          <div v-if="message.role === 'user'" class="review-question">{{ message.content }}</div>
          <template v-else>
            <div v-if="message.content" class="review-answer" v-html="markdown(message.content)" />
            <div v-else class="review-notice" role="status"><a-icon type="exclamation-circle" /><span>{{ failureText(message) }}</span></div>
            <details v-for="proposal in message.proposals || []" :key="proposal.id" class="review-proposal">
              <summary>{{ proposal.title }} <span>{{ $t('reviewChat.draft') }}</span></summary>
              <template v-if="proposal.kind === 'rule'">
                <p><code>{{ proposal.location }}</code></p>
                <p v-html="highlightText(proposal.change)" />
              </template>
              <p v-else><code>{{ proposal.parameter }}</code> <span class="review-key-value">{{ proposal.current_value }}</span> → <span class="review-key-value">{{ proposal.proposed_value }}</span></p>
              <p v-if="proposal.value_basis" v-html="highlightText(proposal.value_basis)" />
              <dl>
                <template v-for="field in ['reason', 'risk', 'validation', 'rollback']"><dt :key="field + 'label'">{{ $t('reviewChat.' + field) }}</dt><dd :key="field" v-html="highlightText(proposal[field])" /></template>
              </dl>
              <small>{{ $t('reviewChat.version') }} {{ proposal.source_version_id || '—' }} · {{ proposal.evidence_refs.join(', ') }}</small>
            </details>
            <slot name="experiments" :message="message" :report-id="historyId" :latest="index === messages.length - 1" :busy="loading || historyLoading || unsaved" />
            <slot name="evidence" :message="message">
              <details v-if="message.context || references(message).length" class="review-evidence">
                <summary>{{ $t('reviewChat.evidence') }}<template v-if="message.context"> · {{ $t('reviewChat.version') }} {{ message.context.source_version_id || '—' }}</template></summary>
                <template v-if="message.context">
                  <p v-if="message.context.window">{{ formatTime(message.context.window.start) }} — {{ formatTime(message.context.window.end) }}</p>
                  <p v-if="message.context.coverage">{{ $t('reviewChat.coverage', { included: message.context.coverage.trade_rows_included, total: message.context.coverage.trade_rows_total, logs: message.context.coverage.log_rows_included }) }}</p>
                  <p v-if="message.context.coverage && Array.isArray(message.context.coverage.gaps) && message.context.coverage.gaps.length">{{ $t('reviewChat.gaps') }}: {{ message.context.coverage.gaps.map(gap => $t('strategyReviewV2.gap.' + gap)).join(' · ') }}</p>
                  <code v-if="message.context.source_hash">{{ message.context.source_hash.slice(0, 12) }}</code>
                </template>
                <p v-if="references(message).length" class="review-reference-ids">{{ references(message).join(' · ') }}</p>
              </details>
            </slot>
            <ai-message-footer :usage="message.ai_usage" :content="answerText(message.content)" />
          </template>
        </article>
        <p v-if="loading" class="review-progress" role="status"><a-icon type="loading" spin />{{ $t('reviewChat.working') }}</p>
        <div v-if="error" class="review-notice" role="alert"><a-icon type="exclamation-circle" /><span>{{ $t(error) }}</span></div>
        <ai-usage-receipt compact :usage="failedUsage" />
      </div>
      <footer class="review-input">
        <ai-composer
          ref="composer"
          v-model="draft"
          :placeholder="copy('placeholder')"
          :max-length="6000"
          :loading="loading"
          :disabled="historyLoading"
          :send-disabled="!model || unsaved"
          @submit="send">
          <ai-model-select slot="model" v-model="model" allow-reasoning :reasoning.sync="reasoning" :disabled="loading" />
        </ai-composer>
      </footer>
    </section>
  </div>
</template>

<script>
import AiComposer from '@/components/AiComposer.vue'
import AiModelSelect from '@/components/AiModelSelect.vue'
import AiUsageReceipt from '@/components/AiUsageReceipt.vue'
import AiMessageFooter from '@/components/AiMessageFooter.vue'
import QuantCatIcon from '@/components/QuantCatIcon.vue'
import { getStrategyReviewReport, getStrategyReviewReportHistory } from '@/api/strategy'
import { renderSafeMarkdown, escapeMarkdownHtml } from '@/utils/safeMarkdown'
import { reviewAnswer, reviewReferences } from '@/utils/reviewAnswer'
import { highlightReviewValues } from '@/utils/reviewValueHighlight'

export default {
  name: 'StrategyReviewAssistant',
  components: { AiComposer, AiModelSelect, AiUsageReceipt, AiMessageFooter, QuantCatIcon },
  props: { strategyId: { type: Number, required: true }, strategies: { type: Array, default: () => [] }, isDark: Boolean, adapter: { type: Object, default: null } },
  data: () => ({ open: false, historyOpen: false, loaded: false, unsaved: false, draft: '', model: '', reasoning: '', lookbackDays: 30, messages: [], history: [], historyId: null, loading: false, historyLoading: false, error: '', failedUsage: null, sequence: 0, prompts: ['why', 'adjust', 'risk', 'validate'] }),
  watch: {
    historyLoading (busy) {
      if (busy || !this.open) return
      this.$nextTick(() => {
        const { dialog, composer } = this.$refs
        if (this.open && !this.loading && !this.historyLoading && dialog && dialog.matches(':focus')) composer.focus()
      })
    },
    strategyId () {
      this.sequence++
      this.loading = false
      this.historyLoading = false
      this.loaded = false
      this.history = []
      this.newConversation()
      if (this.open) this.loadHistory(true)
    }
  },
  beforeDestroy () { this.sequence++ },
  methods: {
    copy (key) { return this.$t((this.adapter ? this.adapter.locale : 'reviewChat') + '.' + key) },
    failureText (message) {
      const key = message.error_code
      return key && key.startsWith('backtestChat.') && this.$te(key) ? this.$t(key) : this.copy('unavailable')
    },
    answerText (text) { return reviewAnswer(text).text },
    markdown (text) { return highlightReviewValues(renderSafeMarkdown(this.answerText(text))) },
    highlightText (text) { return highlightReviewValues(escapeMarkdownHtml(reviewAnswer(text).text)) },
    references: reviewReferences,
    reviewPeriodLabel (message) {
      if (message.role !== 'assistant') return ''
      const window = message.context?.window
      const elapsed = window?.start != null && window?.end != null ? window.end - window.start : 0
      const days = elapsed > 0 ? elapsed / 86400 : Number(message.lookback_days)
      const period = Number.isInteger(days) && days > 0 && days <= 365 ? this.$t('reviewChat.days', { days }) : ''
      const timestamp = message.created_at ?? window?.end
      const time = timestamp != null ? this.formatTime(timestamp) : ''
      return [period, time].filter(Boolean).join(' · ')
    },
    strategyLabel (item) {
      const config = item.trading_config && typeof item.trading_config === 'object' ? item.trading_config : {}
      const exchange = item.exchange_config && typeof item.exchange_config === 'object' ? item.exchange_config.exchange_id : ''
      return [item.strategy_name || item.name, item.symbol, config.timeframe, exchange, '#' + item.id].filter(Boolean).join(' · ')
    },
    show () {
      this.open = true
      const history = !this.loaded && !this.historyLoading ? this.loadHistory(true) : null
      this.$nextTick(() => {
        if (!this.open) return
        if (this.historyLoading || this.loading) this.$refs.dialog.focus({ preventScroll: true })
        else this.$refs.composer.focus()
      })
      return history
    },
    minimize () {
      this.historyOpen = false
      this.open = false
      this.$nextTick(() => this.$refs.launcher?.focus({ preventScroll: true }))
    },
    usePrompt (key) { this.draft = this.copy('prompt.' + key); this.$refs.composer.focus() },
    newConversation () { this.historyOpen = false; this.messages = []; this.historyId = null; this.draft = ''; this.error = ''; this.failedUsage = null; this.unsaved = false; this.$nextTick(() => this.$refs.composer.focus()) },
    scroll () { this.$nextTick(() => { const element = this.$refs.messages; if (element) element.scrollTop = element.scrollHeight }) },
    formatTime (value) { const date = new Date(typeof value === 'number' ? value * 1000 : value); return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString(this.$i18n.locale) },
    async loadHistory (restore = false) {
      const seq = this.sequence
      this.historyLoading = true
      if (this.error === 'reviewChat.historyFailed') this.error = ''
      try {
        const res = await (this.adapter ? this.adapter.history : getStrategyReviewReportHistory)(this.strategyId, { limit: 50 })
        if (seq !== this.sequence) return
        if (!res || res.code !== 1) throw new Error('history')
        this.history = Array.isArray(res.data) ? res.data : []
        if (restore && this.history.length) await this.selectHistory(this.history[0].id)
        this.loaded = !this.error
      } catch (err) { if (seq === this.sequence) this.error = 'reviewChat.historyFailed' } finally { if (seq === this.sequence) this.historyLoading = false }
    },
    async selectHistory (id) {
      this.historyOpen = false
      if (!id) { this.sequence++; this.newConversation(); return }
      const seq = ++this.sequence
      this.historyLoading = true
      this.error = ''
      this.failedUsage = null
      try {
        const res = await (this.adapter ? this.adapter.history : getStrategyReviewReportHistory)(this.strategyId, { report_id: id })
        if (seq !== this.sequence) return
        if (!res || res.code !== 1 || !res.data) throw new Error('history')
        const report = res.data
        this.historyId = report.history_id
        this.unsaved = false
        this.lookbackDays = report.lookback_days || 30
        this.messages = Array.isArray(report.conversation) && report.conversation.length ? report.conversation : [{ role: 'assistant', lookback_days: report.lookback_days, created_at: report.generated_at, content: [report.ai && report.ai.summary, ...((report.ai && report.ai.issues) || []).map(item => [item.interpretation, item.proposed_change, item.tradeoff].filter(Boolean).join('\n\n'))].filter(Boolean).join('\n\n'), ai_usage: report.ai_usage }]
        this.scroll()
      } catch (err) { if (seq === this.sequence) this.error = 'reviewChat.historyFailed' } finally { if (seq === this.sequence) this.historyLoading = false }
    },
    async send () {
      if (this.loading || this.historyLoading || this.unsaved || !this.draft.trim() || !this.model) return
      if (this.messages.length >= 40) { this.error = 'reviewChat.limit'; return }
      const seq = ++this.sequence
      const question = this.draft.trim()
      const previous = this.messages.slice()
      this.draft = ''
      this.error = ''
      this.failedUsage = null
      this.loading = true
      this.messages.push({ role: 'user', content: question })
      this.scroll()
      try {
        const res = await (this.adapter ? this.adapter.send : getStrategyReviewReport)(this.strategyId, { message: question, parent_report_id: this.historyId, lookback_days: this.lookbackDays, include_ai: true, model: this.model, reasoning_choice: this.reasoning, language: this.$i18n.locale })
        if (res && res.data && res.data.billing && res.data.billing.remaining != null) this.$root.$emit('credits-updated', res.data.billing.remaining)
        if (seq !== this.sequence) return
        if (!res || res.code !== 1 || !res.data || !res.data.conversation) {
          this.failedUsage = res && (res.ai_usage || (res.data && res.data.ai_usage))
          throw new Error('review')
        }
        this.messages = res.data.conversation
        this.historyId = res.data.history_id
        this.unsaved = !res.data.history_saved
        if (this.unsaved) this.error = 'reviewChat.saveFailed'
        else await this.loadHistory()
        this.scroll()
      } catch (err) {
        if (seq !== this.sequence) return
        this.messages = previous
        this.draft = question
        this.failedUsage = (err.response && err.response.data && err.response.data.ai_usage) || this.failedUsage
        const code = err.response && err.response.data && err.response.data.msg
        this.error = this.adapter && typeof code === 'string' && code.startsWith(this.adapter.locale + '.') && this.$te(code) ? code : 'reviewChat.failed'
      } finally { if (seq === this.sequence) this.loading = false }
    }
  }
}
</script>

<style lang="less" scoped>
@import "../../../components/ai-assistant.less";
.review-assistant { position: fixed; right: 24px; bottom: 24px; width: 0; height: 0; z-index: 100; --ra-bg: #fff; --ra-text: #27303f; --ra-muted: #687384; --ra-line: #e4e7eb; --ra-subtle: #f5f6f7; color: var(--ra-text); font-size: 14px; }
.review-assistant.is-dark { --ra-bg: #191919; --ra-text: #e3e5e8; --ra-muted: #a2a8b0; --ra-line: #333; --ra-subtle: #242424; }
.review-launcher { .ai-assistant-launcher(); position: absolute; right: 0; bottom: 0; white-space: nowrap; }
.review-window { position: absolute; right: 0; bottom: 0; display: flex; flex-direction: column; width: ~"min(460px, calc(100vw - 32px))"; height: ~"min(680px, calc(100dvh - 112px))"; border: 1px solid var(--ra-line); border-radius: 10px; background: var(--ra-bg); box-shadow: 0 8px 32px #0003; overflow: hidden; }
.review-header { display: flex; flex: 0 0 auto; align-items: center; justify-content: space-between; gap: 8px; min-height: 42px; padding: 8px 12px; border-bottom: 1px solid var(--ra-line); background: var(--ra-subtle); }
.review-header > div { display: flex; align-items: center; gap: 8px; min-width: 0; }
.review-header-title { flex-wrap: wrap; }
.review-header strong { font-size: 13px; font-weight: 600; white-space: nowrap; }
.review-header-actions { flex-shrink: 0; gap: 4px !important; }
.review-icon-button { display: inline-flex; flex: 0 0 32px; align-items: center; justify-content: center; width: 32px; height: 32px; margin: 0; padding: 0; border: 0; border-radius: 6px; color: var(--ra-muted); background: transparent; font-size: 14px; line-height: 1; cursor: pointer; }
.review-icon-button:hover:not(:disabled), .review-icon-button[aria-expanded="true"] { color: var(--ra-text); background: var(--ra-bg); }
.review-icon-button:disabled { opacity: 0.4; cursor: not-allowed; }
.review-icon-button ::v-deep .anticon { display: inline-flex; margin: 0; pointer-events: none; }
.review-context { display: flex; flex: 0 0 auto; gap: 8px; align-items: center; padding: 12px; border-bottom: 1px solid var(--ra-line); }
.review-strategy { flex: 1; min-width: 0; }
.review-scope { flex: 0 0 96px; width: 96px; min-width: 96px; max-width: 96px; }
.review-context > i { color: var(--ra-muted); }
.review-messages { flex: 1; min-height: 0; padding: 10px 18px; overflow-y: auto; overscroll-behavior: contain; }
.review-welcome { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100%; gap: 16px; padding: 24px 0; color: var(--ra-muted); text-align: center; }
.review-welcome > .anticon { font-size: 28px; }
.review-welcome h3 { margin: 0; color: var(--ra-text); font-size: 15px; line-height: 1.6; font-weight: 500; }
.review-quick-prompts { .ai-assistant-prompt-grid(); --assistant-prompt-bg: var(--ra-subtle); }
.review-message { max-width: 94%; margin-bottom: 12px; overflow-wrap: anywhere; color: #596579; font-size: 12px; }
.review-message.user { margin-left: auto; }
.review-message-role { margin: 0 2px 4px; color: #8490a2; font-size: 10px; }
.user .review-message-role { text-align: right; }
.review-message-badge { display: inline-flex; align-items: center; margin-left: 5px; padding: 2px 7px; border-radius: 4px; color: #1677ff; background: #e6f4ff; font-size: 10px; font-weight: 500; line-height: 1.4; }
.review-question, .review-answer { padding: 9px 10px; border-radius: 6px; line-height: 1.55; }
.review-question { border: 1px solid color-mix(in srgb, var(--primary-color, #52c41a) 30%, transparent); background: color-mix(in srgb, var(--primary-color, #52c41a) 7%, #fff); white-space: pre-wrap; }
.review-answer { color: inherit; background: #f1f4f8; }
.is-dark .review-message { color: rgba(255, 255, 255, 0.66); }
.is-dark .review-message-role { color: rgba(255, 255, 255, 0.44); }
.is-dark .review-answer { background: #171717; }
.is-dark .review-question { background: color-mix(in srgb, var(--primary-color, #52c41a) 7%, #111); }
.is-dark .review-message-badge { color: color-mix(in srgb, var(--primary-color, #52c41a) 74%, white); background: color-mix(in srgb, var(--primary-color, #52c41a) 14%, transparent); }
.review-answer ::v-deep h1, .review-answer ::v-deep h2, .review-answer ::v-deep h3,
.review-answer ::v-deep h4, .review-answer ::v-deep h5, .review-answer ::v-deep h6 { color: inherit; font-size: 12px; line-height: 1.5; font-weight: 600; margin: 12px 0 6px; }
.review-answer ::v-deep > :first-child { margin-top: 0; }
.review-answer ::v-deep p { margin: 0 0 7px; }
.review-answer ::v-deep > :last-child { margin-bottom: 0; }
.review-answer ::v-deep ul, .review-answer ::v-deep ol { margin: 5px 0 7px; padding-left: 19px; }
.review-answer ::v-deep li { margin: 2px 0; }
.review-answer ::v-deep blockquote { margin: 7px 0; padding: 5px 8px; border-left: 3px solid var(--primary-color, #52c41a); color: var(--ra-muted); background: rgba(82, 196, 26, 0.06); }
.review-answer ::v-deep code { padding: 1px 4px; border-radius: 4px; color: #d46b08; background: rgba(250, 140, 22, 0.1); font: 11px/1.45 'Fira Code', Consolas, monospace; }
.is-dark .review-answer ::v-deep code { color: #ffc069; }
.review-answer ::v-deep pre, .review-answer ::v-deep .qd-markdown-table-wrap { overflow-x: auto; max-width: 100%; }
.review-answer ::v-deep pre { margin: 7px 0; padding: 9px; color: #d9e2f1; background: #1f2430; border-radius: 6px; white-space: pre; }
.review-answer ::v-deep pre code, .is-dark .review-answer ::v-deep pre code { padding: 0; color: inherit; background: transparent; }
.review-answer ::v-deep hr { margin: 8px 0; border: 0; border-top: 1px solid var(--ra-line); }
.review-answer ::v-deep a { color: #1677ff; text-decoration: underline; }
.is-dark .review-answer ::v-deep a { color: #69b1ff; }
.review-answer ::v-deep .qd-markdown-table-wrap { margin: 7px 0; }
.review-answer ::v-deep table { width: 100%; border-collapse: collapse; font-size: 10px; }
.review-answer ::v-deep th, .review-answer ::v-deep td { padding: 5px 6px; border: 1px solid var(--ra-line); text-align: left; }
.review-answer ::v-deep th { background: var(--ra-subtle); }
.review-message ::v-deep .review-key-value { color: #ad4e00; background: rgba(250, 140, 22, 0.09); border-radius: 3px; padding: 0 2px; font-weight: 600; font-variant-numeric: tabular-nums; }
.is-dark .review-message ::v-deep .review-key-value { color: #ffc069; background: rgba(250, 140, 22, 0.12); }
.review-proposal { margin-top: 16px; padding: 12px 16px; border-radius: 12px; background: var(--ra-subtle); }
.review-proposal summary { cursor: pointer; font-weight: 500; }
.review-proposal summary span { margin-left: 8px; color: var(--ra-muted); font-size: 12px; font-weight: 400; }
.review-proposal p { margin-top: 12px; }
.review-proposal dt { margin-top: 12px; color: var(--ra-muted); font-size: 12px; }
.review-proposal dd { margin: 4px 0 0; line-height: 1.7; }
.review-evidence { margin: 16px 0 8px; font-size: 12px; color: var(--ra-muted); }
.review-evidence summary { cursor: pointer; }
.review-evidence p { margin: 8px 0; }
.review-progress { display: flex; gap: 8px; color: var(--ra-muted); }
.review-notice { display: flex; align-items: baseline; gap: 8px; padding: 12px; border-radius: 8px; background: var(--ra-subtle); color: var(--ra-text); font-size: 13px; line-height: 1.6; }
.review-notice > .anticon { flex-shrink: 0; color: var(--ra-muted); }
.review-input { flex: 0 0 auto; padding: 10px; }
.is-dark ::v-deep .ant-select-selection { background: var(--ra-subtle); border-color: var(--ra-line); color: var(--ra-text); }
.is-dark ::v-deep .ant-select-arrow { color: var(--ra-muted); }
button:focus-visible, summary:focus-visible { outline: 2px solid var(--primary-color, #52c41a); outline-offset: 3px; }
@media (max-width: 480px) { .review-assistant { right: 12px; bottom: 12px; } .review-launcher { right: 4px; bottom: 4px; } .review-window { width: calc(100vw - 24px); height: calc(100dvh - 88px); } .review-messages { padding: 12px 16px; } }
</style>

<style lang="less">
.review-history-popup {
  --rh-bg: #fff; --rh-text: #27303f; --rh-muted: #687384; --rh-line: #e4e7eb; --rh-hover: #f5f6f7;
  &.is-dark { --rh-bg: #242424; --rh-text: #e3e5e8; --rh-muted: #a2a8b0; --rh-line: #3b3b3b; --rh-hover: #303030; }
  .ant-popover-inner { background: var(--rh-bg) !important; border: 1px solid var(--rh-line); border-radius: 10px; box-shadow: 0 8px 24px #0003; }
  .ant-popover-inner-content { padding: 8px; color: var(--rh-text); }
  .ant-popover-arrow { display: none; }
  .review-history { width: 272px; max-width: calc(100vw - 56px); }
  .review-history-heading { padding: 4px 8px 12px; color: var(--rh-text); font-size: 13px; font-weight: 600; }
  .review-history-list { max-height: 280px; overflow-y: auto; overscroll-behavior: contain; }
  .review-history-item { display: flex; align-items: center; gap: 12px; width: 100%; padding: 10px 8px; border: 0; border-radius: 6px; color: var(--rh-text); background: transparent; text-align: left; cursor: pointer; }
  .review-history-item > span { display: flex; flex: 1; flex-direction: column; gap: 2px; }
  .review-history-item time { font-size: 13px; }
  .review-history-item small, .review-history-item > .anticon { color: var(--rh-muted); font-size: 12px; }
  .review-history-item:hover, .review-history-item.is-selected { background: var(--rh-hover); }
  .review-history-item:focus-visible { outline: 2px solid var(--primary-color, #52c41a); outline-offset: -2px; }
  .review-history-item:disabled { opacity: 0.5; cursor: not-allowed; }
  .review-history-empty { padding: 24px 8px; margin: 0; color: var(--rh-muted); text-align: center; font-size: 13px; }
}
</style>
