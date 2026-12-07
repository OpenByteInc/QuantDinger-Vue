<template>
  <a-tooltip :title="text" :trigger="['hover', 'focus', 'click']">
    <button type="button" class="meter-help" :aria-label="text"><a-icon type="info-circle" /></button>
  </a-tooltip>
</template>

<script>
export default { name: 'MeterHelp', props: { text: { type: String, required: true } } }
</script>

<style scoped>
.meter-help { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 4px; background: transparent; color: var(--qd-text-secondary, #5f6b7a); cursor: pointer; vertical-align: middle; font-size: 14px; }
.meter-help:hover, .meter-help:focus { color: var(--primary-color, #1890ff); outline: none; }
.meter-help:focus-visible { border-radius: 50%; background: color-mix(in srgb, var(--primary-color, #1890ff) 18%, transparent); }
</style>
