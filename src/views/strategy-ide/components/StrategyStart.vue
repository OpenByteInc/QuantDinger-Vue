<template>
  <section class="strategy-first-run" aria-labelledby="strategy-start-title">
    <div class="start-content">
      <header class="start-intro">
        <div>
          <h1 id="strategy-start-title">{{ $t('strategyIde.onboarding.title') }}</h1>
          <p>{{ $t('strategyIde.onboarding.description') }}</p>
        </div>
        <svg class="start-illustration" viewBox="0 0 340 112" fill="none" aria-hidden="true" focusable="false">
          <path d="M0 22H340M0 56H340M0 90H340M32 0V112M86 0V112M140 0V112M194 0V112M248 0V112M302 0V112" stroke="currentColor" opacity=".15" stroke-dasharray="3 4" />
          <g v-if="portfolio" fill="currentColor">
            <rect
              v-for="(height, n) in weights"
              :key="n"
              :x="n * 23 + 26"
              :y="94 - height"
              :height="height"
              width="14"
              rx="3"
              :opacity="n > 7 ? .85 : .28"
            />
          </g>
          <g v-else stroke="currentColor">
            <g v-for="(bar, n) in candles" :key="n" :transform="'translate(' + (n * 16 + 14) + ' ' + bar[0] + ')'" :opacity="bar[1] > 0 ? .85 : .5">
              <path :d="'M0 -6v' + (Math.abs(bar[1]) + 12)" stroke-width="1.5" />
              <rect x="-4" width="8" :height="Math.abs(bar[1])" rx="1.5" :fill="bar[1] > 0 ? 'currentColor' : 'var(--strategy-surface)'" />
            </g>
          </g>
          <path d="M3 91C57 91 79 52 125 62S181 83 217 60S257 26 303 32" stroke="currentColor" stroke-width="2" />
          <circle cx="303" cy="32" r="11" fill="currentColor" opacity=".18" />
          <circle cx="303" cy="32" r="4.5" fill="currentColor" stroke="var(--strategy-surface)" />
        </svg>
      </header>

      <div class="start-menu">
        <div role="group" :aria-label="$t('strategyIde.onboarding.templateTitle')">
          <button v-for="type in types" :key="type.id" type="button" :aria-pressed="type.id === assetType" @click="$emit('workspace', type.id)">
            <a-icon :type="type.icon" />{{ $t('strategyIde.onboarding.' + type.label) }}
          </button>
        </div>
        <button v-if="templates.length > 3" type="button" class="browse" @click="$emit('browse')">
          {{ $t('strategyIde.onboarding.all') }} ({{ templates.length }}) <a-icon type="right" />
        </button>
      </div>
      <p class="start-hint" aria-live="polite">{{ $t(portfolio ? 'strategyIde.onboarding.portfolioHint' : 'strategyIde.onboarding.singleHint') }}</p>

      <div v-if="loading" class="state" role="status"><a-spin size="small" /> {{ $t('common.loading') }}</div>
      <div v-else-if="failed || !templates.length" class="state" role="status">
        {{ $t(failed ? 'strategyIde.onboarding.failed' : 'strategyIde.onboarding.empty') }}
        <button type="button" @click="$emit('retry')"><a-icon type="reload" /> {{ $t('common.refresh') }}</button>
      </div>
      <div v-else class="examples" :style="{ '--columns': Math.min(templates.length, 3) }">
        <button
          v-for="(item, index) in templates.slice(0, 3)"
          :key="item.key"
          type="button"
          class="example"
          @click="$emit('template', item.key)"
        >
          <span class="example-title">
            <span class="example-icon"><a-icon :type="item.icon" /></span>
            <strong>{{ item.title }}</strong>
          </span>
          <span class="example-copy">{{ item.description }}</span>
          <span class="example-foot">
            <span>{{ templateSummary(item) }}</span>
            <span class="use" :class="{ 'use-first': !index }">
              {{ $t('trading-assistant.template.useTemplate') }} <a-icon type="arrow-right" />
            </span>
          </span>
        </button>
      </div>

      <h2>{{ $t('strategyIde.onboarding.other') }}</h2>
      <div class="other-actions">
        <button type="button" @click="$emit('ai')"><a-icon type="robot" />{{ $t('strategyIde.onboarding.aiTitle') }}</button>
        <button v-if="!portfolio" type="button" @click="$emit('robot')"><a-icon type="control" />{{ $t('strategyIde.robotTemplates') }}</button>
        <button v-if="marketplace" type="button" @click="$emit('market')"><a-icon type="shop" />{{ $t('strategyIde.marketPickerOpen') }}</button>
        <button type="button" @click="$emit('blank')"><a-icon type="code" />{{ $t('strategyIde.onboarding.blankTitle') }}</button>
      </div>
    </div>
  </section>
</template>

<script>
import { extractStrategyRuntimeContractFromCode } from './scriptTemplateCatalog'

const types = [
  { id: 'script', label: 'single', icon: 'line-chart' },
  { id: 'portfolio_strategy', label: 'portfolio', icon: 'appstore' }
]
const candles = [
  [80, 9], [68, 13], [67, -8], [52, 15], [41, 10], [45, -14], [52, 6],
  [38, 12], [43, -19], [61, -10], [60, 12], [49, 9], [47, -12], [32, 19],
  [22, 9], [20, -11], [12, 12], [18, -7]
]
const weights = [17, 25, 20, 34, 29, 37, 32, 42, 52, 63, 71, 80]

export default {
  name: 'StrategyStart',
  props: {
    templates: { type: Array, required: true },
    assetType: { type: String, required: true },
    loading: Boolean,
    failed: Boolean,
    marketplace: Boolean
  },
  data () {
    return { types, candles, weights }
  },
  computed: {
    portfolio () { return this.assetType === 'portfolio_strategy' }
  },
  methods: {
    templateSummary (item) {
      if (!this.portfolio) {
        const { config, hasInstrument, hasProduct } = extractStrategyRuntimeContractFromCode(item.code)
        if (hasInstrument) {
          const product = hasProduct && this.$t(config.market_type === 'swap' ? 'strategyBuilder.swap' : 'strategyBuilder.spot')
          return [config.symbol, product, config.timeframe].filter(Boolean).join(' · ')
        }
      }
      return item.params ? this.$t('trading-assistant.editor.paramsTab') + ' · ' + item.params : ''
    }
  }
}
</script>

<style lang="less" scoped>
.strategy-first-run {
  --accent: var(--primary-color, #1890ff);
  --link: color-mix(in srgb, var(--accent) 72%, var(--strategy-text-primary));
  container-type: inline-size;
  display: flex;
  flex: 1;
  min-height: 0;
  overflow: auto;
  color: var(--strategy-text-primary);
  background: var(--ide-bg, var(--strategy-surface-raised));
}

.start-content {
  width: 90%;
  max-width: 1040px;
  margin: auto;
  padding: 36px 0 56px;
  overflow-wrap: anywhere;
}

.start-intro {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 32px;
  margin-bottom: 28px;
  h1 {
    color: inherit;
    font-size: clamp(24px, 3.2cqi, 32px) !important;
    font-weight: 650;
    line-height: 1.35;
    margin: 0 0 10px;
  }
  p {
    margin: 0;
    font-size: 15px;
    line-height: 1.7;
    color: var(--strategy-text-secondary);
  }
}

.start-illustration {
  flex: none;
  width: 32%;
  color: var(--accent);
  mask-image: linear-gradient(to right, transparent, black 38%, black 94%, transparent);
}

button {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border: 0;
  padding: 0;
  background: none;
  color: inherit;
  text-align: start;
  font: inherit;
  cursor: pointer;
  min-height: 44px;
  &:hover { color: var(--link); }
  &:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 3px;
  }
}

.start-menu {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  border-bottom: 1px solid var(--strategy-border);
  > div {
    display: flex;
    gap: 28px;
    button {
      font-size: 16px;
      font-weight: 600;
      border-bottom: 2px solid transparent;
      margin-bottom: -1px;
      padding-block: 12px;
      &[aria-pressed="true"] { color: var(--link); border-color: var(--accent); }
    }
  }
  .browse { color: var(--strategy-text-secondary); font-size: 13px; gap: 6px; }
  .browse:hover { color: var(--link); }
}

.start-hint {
  margin: 16px 0 18px;
  color: var(--strategy-text-secondary);
  font-size: 14px;
}

.state {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  padding: 28px 12px;
  gap: 12px;
  color: var(--strategy-text-secondary);
  background: var(--strategy-surface);
  border: 1px solid var(--strategy-border);
  border-radius: 12px;
  button { color: var(--link); }
}

.examples {
  display: grid;
  grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
  gap: 16px;
}
.example {
  --tone: var(--accent);
  flex-direction: column;
  align-items: stretch;
  gap: 14px;
  background: var(--strategy-surface);
  padding: 22px;
  border-radius: 12px;
  border: 1px solid var(--strategy-border);
  &:nth-child(2) { --tone: var(--purple-6, #9254de); }
  &:nth-child(3) { --tone: var(--cyan-6, #13a8a8); }
  &:first-child {
    background: linear-gradient(125deg, color-mix(in srgb, var(--accent) 8%, var(--strategy-surface)), var(--strategy-surface));
    border-color: color-mix(in srgb, var(--accent) 45%, var(--strategy-border));
  }
  &:hover, &:focus-visible {
    color: var(--strategy-text-primary);
    border-color: var(--accent);
    .use:not(.use-first) { text-decoration: underline; }
  }
}
.example-title {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 17px;
}
.example-icon {
  display: grid;
  place-items: center;
  flex: 0 0 38px;
  height: 38px;
  font-size: 20px;
  color: color-mix(in srgb, var(--tone) 80%, var(--strategy-text-primary));
  background: color-mix(in srgb, var(--tone) 13%, transparent);
  border-radius: 10px;
}
.example-copy {
  color: var(--strategy-text-secondary);
  font-size: 14px;
  line-height: 1.65;
}
.example-foot {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 6px;
  margin-top: auto;
  color: var(--strategy-text-secondary);
  font-size: 13px;
}
.use {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  margin-inline-start: auto;
  min-height: 36px;
  font-size: 14px;
  font-weight: 600;
  color: var(--link);
}
.use-first {
  border-radius: var(--strategy-radius-control);
  padding: 6px 14px;
  color: white;
  background: color-mix(in srgb, var(--accent) 78%, #000);
}
h2 {
  font-size: 14px;
  color: var(--strategy-text-secondary);
  margin: 32px 0 10px;
  font-weight: 500;
}
.other-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  button {
    font-size: 14px;
    border: 1px solid var(--strategy-border);
    background: var(--strategy-surface);
    border-radius: var(--strategy-radius-panel);
    padding: 8px 16px;
    &:hover { border-color: var(--accent); }
    .anticon { font-size: 17px; color: var(--strategy-text-secondary); }
    &:first-child .anticon { color: var(--link); }
  }
}

@container (max-width: 880px) {
  .start-content { width: 94%; }
  .examples { gap: 10px; }
  .example { padding: 16px; }
  .other-actions button { padding-inline: 12px; }
}
@container (max-width: 720px) {
  .start-content { width: calc(100% - 36px); padding: 24px 0 48px; }
  .start-intro { margin-bottom: 16px; }
  .start-illustration { display: none; }
  .start-menu {
    gap: 8px;
    flex-wrap: wrap;
    > div { gap: 16px; }
    > div button { font-size: 14px; }
    .browse { margin-inline-start: auto; }
  }
  .start-hint { margin-block: 12px; }
  .examples { grid-template-columns: minmax(0, 1fr); }
  .example { gap: 8px; }
  .example-title { font-size: 16px; }
  .example-foot { padding: 0; }
  .other-actions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  h2 { margin-top: 20px; }
}
</style>
