<template>
  <div class="result-empty" :class="'result-empty--' + mode">
    <div class="empty-hero-card">
      <span class="empty-orbit" aria-hidden="true"><a-icon :type="icons[mode]" /></span>
      <h3>{{ heading }}</h3>
      <p>{{ description }}</p>
      <div class="empty-checks"><slot name="checks"></slot></div>
    </div>
    <div v-if="$slots.default" class="empty-preview-grid"><slot></slot></div>
    <section v-if="$slots.recent" class="recent-runs">
      <button type="button" class="recent-runs__title" @click="$emit('history')">
        <a-icon type="history" />{{ historyTitle }}<a-icon type="arrow-right" />
      </button>
      <slot name="recent"></slot>
    </section>
  </div>
</template>

<script>
const icons = { portfolio: 'line-chart', factor: 'experiment', evolution: 'branches' }

export default {
  name: 'WorkspaceIntro',
  props: {
    mode: { type: String, required: true, validator: mode => mode in icons },
    heading: { type: String, required: true },
    description: { type: String, required: true },
    historyTitle: { type: String, default: '' }
  },
  data () { return { icons } }
}
</script>
