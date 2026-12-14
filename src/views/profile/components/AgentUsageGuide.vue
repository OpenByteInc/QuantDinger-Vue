<template>
  <section class="agent-guide" :aria-label="$t('agentConnect.title')">
    <div class="guide-instructions">
      <div class="guide-modes" role="group" :aria-label="$t('agentConnect.title')">
        <button type="button" :aria-pressed="!cli" @click="cli = false">
          <a-icon type="api" aria-hidden="true" /> MCP
        </button>
        <button type="button" :aria-pressed="cli" @click="cli = true">
          <a-icon type="code" aria-hidden="true" /> CLI
        </button>
      </div>
      <h2 class="guide-title">
        {{ $t(cli ? 'agentConnect.cliTitle' : 'agentConnect.guideTitle') }}
        <a-tooltip v-if="!cli" placement="top" :title="$t('agentConnect.cost')">
          <button type="button" class="guide-info" :aria-label="$t('agentConnect.cost')">
            <a-icon type="info-circle" />
          </button>
        </a-tooltip>
      </h2>
      <p>{{ $t(cli ? 'agentConnect.cliIntro' : 'agentConnect.guideIntro') }}</p>
      <ol class="guide-steps">
        <li v-for="(step, index) in steps" :key="step">
          <span class="step-number" aria-hidden="true">{{ index + 1 }}</span>
          <div>
            <h3>{{ $t('agentConnect.' + step + 'Title') }}</h3>
            <p>
              {{ $t('agentConnect.' + step + 'Text') }}
              <a v-if="step === 'cliInstall'" href="https://pypi.org/project/quantdinger-cli/" target="_blank" rel="noopener noreferrer">PyPI ↗</a>
            </p>
          </div>
        </li>
      </ol>
    </div>
    <div class="prompt-panel" :key="cli ? 'cli' : 'mcp'">
      <div class="prompt-heading">
        <h3>{{ $t(panelTitle) }}</h3>
        <span v-if="cli" dir="ltr">{{ instance }}</span>
        <span v-else>{{ $t('agentConnect.promptHint') }}</span>
      </div>
      <div class="prompt-editor">
        <div class="prompt-choices" role="group" :aria-label="$t(panelTitle)">
          <template v-if="cli">
            <button v-for="kind in ['PowerShell', 'Bash', 'examples']" :key="kind" type="button" :aria-pressed="shell === kind" @click="shell = kind">
              {{ kind === 'examples' ? $t('agentConnect.cliExamples') : kind }}
            </button>
          </template>
          <template v-else>
            <button v-for="kind in ['setup', 'research', 'strategy']" :key="kind" type="button" :aria-pressed="selected === kind" @click="selected = kind">
              {{ $t('agentConnect.' + kind + 'Label') }}
            </button>
          </template>
        </div>
        <textarea
          ref="promptText"
          class="prompt-text"
          :dir="cli ? 'ltr' : 'auto'"
          :class="{ 'cli-text': cli }"
          :value="prompt"
          :aria-label="$t(panelTitle)"
          readonly
          spellcheck="false"
        />
      </div>
      <div class="prompt-footer">
        <span class="copy-feedback" role="status" aria-live="polite">
          <a-icon :type="feedbackIcon" aria-hidden="true" />
          {{ $t(feedback || (cli ? 'agentConnect.cliHint' : 'agentConnect.noToken')) }}
        </span>
        <a-button :loading="copying" icon="copy" @click="copyPrompt">{{ $t(cli ? 'agentConnect.cliCopy' : 'agentConnect.copyPrompt') }}</a-button>
      </div>
    </div>
  </section>
</template>

<script>
function cliCommands (shell, origin) {
  if (shell === 'examples') {
    return [
      'qd capabilities --json',
      'qd market kline BTC/USDT --interval 1h --limit 5 --json',
      'qd portfolio positions --overview',
      'qd strategy list',
      'qd backtest history'
    ].join('\n')
  }

  const install = 'python -m pip install -U quantdinger-cli'
  const address = /^(?:https:\/\/(?:[a-z0-9._-]+|\[[a-f0-9:]+\])|http:\/\/(?:localhost|127\.\d+\.\d+\.\d+|\[::1\]))(?::\d+)?$/i.test(origin)
    ? origin
    : null
  if (shell === 'PowerShell') {
    return [
      install,
      address
        ? "$env:QUANTDINGER_BASE_URL = '" + address + "'"
        : "$env:QUANTDINGER_BASE_URL = Read-Host 'QUANTDINGER_BASE_URL (HTTPS)'",
      'qd health',
      'if ($LASTEXITCODE -eq 0) {',
      "  $env:QUANTDINGER_AGENT_TOKEN = [Net.NetworkCredential]::new('', (Read-Host 'QUANTDINGER_AGENT_TOKEN' -AsSecureString)).Password",
      '  qd whoami',
      '}'
    ].join('\n')
  }
  return [
    install,
    address
      ? "export QUANTDINGER_BASE_URL='" + address + "'"
      : "read -rp 'QUANTDINGER_BASE_URL (HTTPS): ' QUANTDINGER_BASE_URL </dev/tty && export QUANTDINGER_BASE_URL",
    "if qd health && read -rsp 'QUANTDINGER_AGENT_TOKEN: ' QUANTDINGER_AGENT_TOKEN </dev/tty; then",
    '  echo',
    '  export QUANTDINGER_AGENT_TOKEN',
    '  qd whoami',
    'fi'
  ].join('\n')
}

export default {
  name: 'AgentUsageGuide',
  props: {
    initialCli: { type: Boolean, default: false }
  },
  data () {
    return {
      cli: this.initialCli,
      shell: /Windows/i.test(navigator.userAgent) ? 'PowerShell' : 'Bash',
      selected: 'setup',
      instance: window.location.origin,
      feedback: '',
      copying: false
    }
  },
  computed: {
    feedbackIcon () {
      if (!this.feedback) return 'lock'
      return this.feedback === 'agentConnect.copyFailed' ? 'exclamation-circle' : 'check-circle'
    },
    panelTitle () { return this.cli ? 'agentConnect.cliCommands' : 'agentConnect.promptTitle' },
    steps () {
      return this.cli ? ['authorize', 'cliInstall', 'cliVerify'] : ['authorize', 'connect', 'ask']
    },
    prompt () {
      if (this.cli) return cliCommands(this.shell, this.instance)
      return this.$t('agentConnect.' + this.selected + 'Prompt', { instance: this.instance })
    }
  },
  watch: {
    initialCli (value) { this.cli = value },
    prompt () { this.feedback = '' },
    '$i18n.locale' () { this.feedback = '' }
  },
  methods: {
    async copyPrompt () {
      if (this.copying) return
      this.copying = true
      this.feedback = ''
      const text = this.prompt
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(text)
        } else {
          this.$refs.promptText.focus()
          this.$refs.promptText.select()
          if (!document.execCommand('copy')) throw new Error('Clipboard unavailable')
        }
        if (!this._isDestroyed && text === this.prompt) {
          this.feedback = this.cli ? 'agentConnect.cliCopied' : 'agentConnect.copied'
        }
      } catch (_) {
        if (!this._isDestroyed && text === this.prompt) {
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
  display: grid;
  grid-template-columns: minmax(0, 43fr) minmax(0, 57fr);
  gap: 28px;
  padding-bottom: 22px;
  border-bottom: 1px solid var(--agent-line);

  h2, h3, p { margin: 0; color: inherit; }
  h2, h3 { font-weight: 600; }
  h3 { font-size: 14px; line-height: 22px; }
  p { margin-top: 3px; font-size: 13px; line-height: 1.55; text-wrap: pretty; color: var(--agent-secondary); }
  a { color: var(--agent-accent); white-space: nowrap; }
  button:not(.ant-btn) { border: none; background: transparent; cursor: pointer; color: var(--agent-secondary); }
  button:not(.ant-btn):hover { color: var(--agent-text); }
  button:focus-visible, a:focus-visible, textarea:focus-visible {
    outline: 2px solid var(--agent-accent);
    outline-offset: -2px;
  }

  .guide-modes {
    display: inline-flex;
    padding: 3px;
    gap: 2px;
    background: var(--agent-subtle);
    border-radius: 8px;

    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      min-width: 88px;
      height: 30px;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 500;
    }

    button[aria-pressed="true"] {
      background: var(--agent-raised);
      color: var(--agent-text);
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
      font-weight: 600;
    }
  }

  .guide-title { margin-top: 16px; font-size: 17px; line-height: 24px; }
  .guide-info { width: 22px; height: 22px; padding: 0; font-size: 14px; vertical-align: middle; }
  .guide-steps { margin: 18px 0 0; padding: 0; list-style: none; }
  .guide-steps li { display: flex; gap: 12px; position: relative; }
  .guide-steps li:not(:last-child) { padding-bottom: 14px; }
  .guide-steps li:not(:last-child)::before {
    content: '';
    position: absolute;
    top: 26px;
    bottom: 4px;
    inset-inline-start: 11px;
    width: 1px;
    background: var(--agent-line);
  }
  .step-number {
    flex: 0 0 23px;
    height: 23px;
    border-radius: 50%;
    border: 1px solid var(--agent-line);
    background: var(--agent-subtle);
    font-size: 12px;
    font-weight: 600;
    line-height: 21px;
    text-align: center;
  }

  .prompt-panel { min-width: 0; display: flex; flex-direction: column; gap: 10px; }
  .prompt-heading, .prompt-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px 12px;
  }
  .prompt-heading { min-height: 36px; flex-wrap: wrap; }
  .prompt-heading h3 { font-size: 15px; }
  .prompt-heading span, .copy-feedback {
    color: var(--agent-secondary);
    font-size: 12px;
    line-height: 18px;
    overflow-wrap: anywhere;
  }
  .prompt-editor {
    flex: 1;
    display: flex;
    flex-direction: column;
    border: 1px solid var(--agent-line);
    border-radius: 9px;
    overflow: hidden;
    background: var(--agent-inset);
  }
  .prompt-choices {
    display: flex;
    flex-wrap: wrap;
    gap: 0 20px;
    padding: 0 14px;
    background: var(--agent-subtle);
    border-bottom: 1px solid var(--agent-line);
    button {
      position: relative;
      padding: 9px 0;
      font-size: 13px;
      line-height: 20px;
    }
    button[aria-pressed="true"] { color: var(--agent-text); font-weight: 600; }
    button[aria-pressed="true"]::after {
      content: '';
      position: absolute;
      inset: auto 0 -1px;
      height: 2px;
      background: var(--primary-color, #1890ff);
    }
  }
  .prompt-text {
    display: block;
    width: 100%;
    flex: 1 0 186px;
    border: 0;
    resize: none;
    background: transparent;
    color: var(--agent-text);
    padding: 12px 14px;
    font: inherit;
    font-size: 13px;
    line-height: 21px;
    overflow-wrap: anywhere;
    scrollbar-width: thin;
    overscroll-behavior: contain;
  }
  .cli-text { font: 12px/19px Consolas, 'SFMono-Regular', monospace; text-align: left; }
  .copy-feedback .anticon { margin-inline-end: 3px; }
  .prompt-footer .ant-btn { flex-shrink: 0; }
  @media (min-width: 801px) and (max-height: 780px) {
    padding-bottom: 16px;
    .guide-title { margin-top: 12px; }
    .guide-steps { margin-top: 14px; }
    .guide-steps li:not(:last-child) { padding-bottom: 10px; }
    .prompt-panel { gap: 8px; }
  }
  @media (max-width: 800px) {
    grid-template-columns: minmax(0, 1fr);
    gap: 18px;
    padding-bottom: 18px;
    .prompt-heading { min-height: 0; }
    .prompt-choices { gap: 0 14px; padding: 0 12px; }
    .prompt-footer { flex-wrap: wrap; }
    .prompt-footer .ant-btn { margin-inline-start: auto; }
    .prompt-text { flex-basis: 210px; }
    .guide-modes button { height: 34px; }
  }
}
</style>
