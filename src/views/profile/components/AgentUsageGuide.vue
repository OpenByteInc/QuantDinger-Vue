<template>
  <section class="agent-guide" :class="{ 'theme-dark': isDarkTheme }" :aria-label="$t('agentConnect.guideTitle')">
    <div class="guide-columns">
      <div class="guide-instructions">
        <header class="guide-heading">
          <span class="guide-eyebrow">{{ $t('agentConnect.guideEyebrow') }}</span>
          <h2 class="guide-title">
            {{ $t('agentConnect.guideTitle') }}
            <a-tooltip placement="top" :title="$t('agentConnect.cost')">
              <a-icon class="guide-info" type="info-circle" :aria-label="$t('agentConnect.cost')" />
            </a-tooltip>
          </h2>
          <p>{{ $t('agentConnect.guideIntro') }}</p>
        </header>
        <ol class="guide-steps">
          <li v-for="(step, index) in ['authorize', 'connect', 'ask']" :key="step">
            <span class="step-number" aria-hidden="true">{{ index + 1 }}</span>
            <div><h3>{{ $t('agentConnect.' + step + 'Title') }}</h3><p>{{ $t('agentConnect.' + step + 'Text') }}</p></div>
          </li>
        </ol>
      </div>
      <div class="prompt-panel">
        <div class="prompt-heading">
          <div>
            <span class="prompt-eyebrow">{{ $t('agentConnect.promptEyebrow') }}</span>
            <h3>{{ $t('agentConnect.promptTitle') }}</h3>
          </div>
          <span>{{ $t('agentConnect.promptHint') }}</span>
        </div>
        <div class="prompt-choices" role="group" :aria-label="$t('agentConnect.promptTitle')">
          <button v-for="kind in ['setup', 'research', 'strategy']" :key="kind" type="button" :aria-pressed="selected === kind" @click="selected = kind">
            {{ $t('agentConnect.' + kind + 'Label') }}
          </button>
        </div>
        <textarea
          ref="promptText"
          class="prompt-text"
          :value="prompt"
          :aria-label="$t('agentConnect.promptTitle')"
          readonly
          spellcheck="false"
        />
        <div class="prompt-footer">
          <span class="copy-feedback" role="status" aria-live="polite">{{ feedback ? $t(feedback) : $t('agentConnect.noToken') }}</span>
          <a-button class="prompt-copy" icon="copy" :loading="copying" @click="copyPrompt">{{ $t('agentConnect.copyPrompt') }}</a-button>
        </div>
      </div>
    </div>
  </section>
</template>

<script>
export default {
  name: 'AgentUsageGuide',
  props: { isDarkTheme: { type: Boolean, default: false } },
  data () {
    return { selected: 'setup', instance: window.location.origin, feedback: '', copying: false }
  },
  computed: {
    prompt () { return this.$t('agentConnect.' + this.selected + 'Prompt', { instance: this.instance }) }
  },
  watch: {
    selected () { this.feedback = '' },
    '$i18n.locale' () { this.feedback = '' }
  },
  methods: {
    async copyPrompt () {
      if (this.copying) return
      this.copying = true
      this.feedback = ''
      const selection = this.selected
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(this.prompt)
        } else {
          this.$refs.promptText.focus()
          this.$refs.promptText.select()
          if (!document.execCommand('copy')) throw new Error('Clipboard unavailable')
        }
        if (!this._isDestroyed && selection === this.selected) this.feedback = 'agentConnect.copied'
      } catch (_) {
        if (!this._isDestroyed) {
          this.$refs.promptText.focus()
          this.$refs.promptText.select()
          this.feedback = 'agentConnect.copyFailed'
        }
      } finally {
        if (!this._isDestroyed) this.copying = false
      }
    }
  }
}
</script>

<style lang="less" scoped>
.agent-guide {
  --guide-text: #1f2937;
  --guide-secondary: #667085;
  --guide-border: #e4e9f0;
  --guide-surface: #f7f9fc;
  --guide-active: #fff;
  --guide-accent: var(--primary-color, #3151ed);
  color: var(--guide-text);
  margin: -4px 0 16px;
  padding: 16px;
  border: 1px solid var(--guide-border);
  border-radius: 12px;
  background: var(--guide-surface);
  &.theme-dark {
    --guide-text: #f1f3f5;
    --guide-secondary: #a8b0bb;
    --guide-border: rgba(255, 255, 255, 0.12);
    --guide-surface: #191b1f;
    --guide-active: #24272c;
  }
  h2, h3, p { margin: 0; }
  h2, h3 { color: var(--guide-text); font-weight: 600; }
  .guide-heading { display: block; }
  .guide-eyebrow, .prompt-eyebrow { display: block; color: var(--guide-accent); font-size: 10px; font-weight: 600; letter-spacing: 0.12em; line-height: 16px; }
  .guide-heading h2 { margin-top: 2px; font-size: 18px; line-height: 24px; letter-spacing: -0.01em; }
  .guide-title { display: flex; align-items: center; gap: 6px; }
  .guide-info { color: var(--guide-accent); font-size: 14px; cursor: help; }
  .guide-heading p { margin-top: 2px; color: var(--guide-secondary); font-size: 12px; line-height: 18px; }
  .guide-columns { display: grid; grid-template-columns: minmax(0, 0.82fr) minmax(0, 1.18fr); gap: 16px; margin-top: 0; align-items: start; }
  .guide-instructions { padding: 0 4px 0 0; }
  .guide-steps { position: relative; list-style: none; margin: 18px 0 0; padding: 0; display: grid; gap: 12px; }
  .guide-steps::before { content: ''; position: absolute; top: 14px; bottom: 14px; left: 12px; width: 1px; background: var(--guide-border); }
  .guide-steps li { position: relative; display: flex; gap: 12px; }
  .step-number { position: relative; z-index: 1; flex: 0 0 24px; height: 24px; border: 1px solid var(--guide-border); background: var(--guide-active); border-radius: 50%; text-align: center; line-height: 22px; font-variant-numeric: tabular-nums; color: var(--guide-accent); font-size: 12px; font-weight: 600; }
  .guide-steps h3, .prompt-heading h3 { font-size: 14px; line-height: 24px; }
  .guide-steps p { font-size: 12px; line-height: 18px; color: var(--guide-secondary); margin-top: 2px; }
  .prompt-panel { min-width: 0; padding: 14px; border: 1px solid var(--guide-border); border-radius: 10px; background: var(--guide-active); box-shadow: 0 6px 18px rgba(16, 24, 40, 0.04); }
  .prompt-heading { display: flex; align-items: flex-end; justify-content: space-between; flex-wrap: wrap; gap: 4px 12px; }
  .prompt-heading > span { color: var(--guide-secondary); font-size: 12px; }
  .prompt-heading h3 { margin-top: 1px; }
  .prompt-choices { display: inline-flex; flex-wrap: wrap; gap: 2px; margin: 10px 0 8px; padding: 3px; border: 1px solid var(--guide-border); border-radius: 7px; background: var(--guide-surface); }
  .prompt-choices button { font: inherit; font-size: 12px; line-height: 18px; padding: 4px 9px; border: 0; border-radius: 5px; color: var(--guide-secondary); background: transparent; cursor: pointer; }
  .prompt-choices button[aria-pressed="true"] { color: var(--guide-text); background: var(--guide-active); box-shadow: 0 1px 3px rgba(16, 24, 40, 0.12); font-weight: 500; }
  .prompt-choices button:hover { color: var(--guide-accent); }
  .prompt-choices button:focus-visible, summary:focus-visible, .prompt-text:focus-visible { outline: 2px solid var(--guide-accent); outline-offset: 2px; }
  .prompt-text { width: 100%; height: 132px; padding: 10px 12px; border: 1px solid var(--guide-border); border-radius: 7px; background: var(--guide-surface); color: var(--guide-text); font: 12px/19px Consolas, 'SFMono-Regular', monospace; resize: none; display: block; scrollbar-gutter: stable; }
  .prompt-footer { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 8px; }
  .copy-feedback { color: var(--guide-secondary); font-size: 12px; line-height: 20px; }
  .prompt-copy { border-color: var(--guide-border); color: var(--guide-text); }
  .prompt-copy:hover, .prompt-copy:focus { border-color: var(--guide-accent); color: var(--guide-accent); }
  @media (max-width: 700px) {
    padding: 14px;
    .guide-columns { grid-template-columns: minmax(0, 1fr); gap: 14px; }
    .guide-heading { display: block; }
    .prompt-panel { padding: 12px; }
    .prompt-text { height: 144px; }
    .prompt-footer { flex-wrap: wrap; }
  }
}
</style>
