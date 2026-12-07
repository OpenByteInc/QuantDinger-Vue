<template>
  <a-tooltip :trigger="['hover', 'focus', 'click']" :overlay-style="{ maxWidth: '360px' }">
    <span slot="title" class="evolution-info-copy">{{ text }}</span>
    <button type="button" class="evolution-info" :aria-label="$t('evolutionAi.detailsFor', { name: label })"><a-icon type="info-circle" /></button>
  </a-tooltip>
</template>

<script>
export default {
  name: 'EvolutionInfo',
  props: { label: { type: String, required: true }, text: { type: String, required: true } }
}
</script>

<style scoped>
.evolution-info { display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 4px; background: transparent; color: var(--evo-muted); cursor: pointer; font-size: 14px; vertical-align: middle; }
.evolution-info:hover, .evolution-info:focus-visible { color: var(--evo-accent); background: var(--evo-surface); }
.evolution-info:focus-visible { outline: 2px solid var(--evo-accent); outline-offset: 2px; }
.evolution-info-copy { line-height: 1.7; white-space: pre-line; overflow-wrap: anywhere; }
</style>
