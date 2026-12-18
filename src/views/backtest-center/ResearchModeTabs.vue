<template>
  <nav class="workspace-navigation" :aria-label="$t('backtest-center.title')">
    <a-radio-group
      class="workspace-mode-tabs"
      data-testid="research-mode-switch"
      :value="value"
      :disabled="disabled"
      @change="$emit('input', $event.target.value)">
      <a-radio-button value="portfolio">{{ $t('strategyV2.backtest.mode.portfolio') }}</a-radio-button>
      <a-radio-button value="factor">{{ $t('strategyV2.backtest.mode.factor') }}</a-radio-button>
      <a-radio-button value="evolution">{{ $t('strategyEvolution.tab') }}</a-radio-button>
    </a-radio-group>
  </nav>
</template>

<script>
export default {
  name: 'ResearchModeTabs',
  props: {
    value: { type: String, required: true },
    disabled: Boolean
  }
}
</script>
