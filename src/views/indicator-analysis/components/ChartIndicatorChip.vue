<template>
  <div class="chart-indicator-chip" :class="{ 'chart-indicator-chip--dark': isDark, 'chart-indicator-chip--compact': compact, 'chart-indicator-chip--hidden': !visible }">
    <button type="button" class="chart-indicator-chip__label" :title="label" @click="$emit('settings')">{{ label }}</button>
    <button
      v-if="visibilityControl"
      type="button"
      class="chart-indicator-chip__action"
      :title="$t(visible ? 'indicatorIde.editor.hideIndicator' : 'indicatorIde.editor.showIndicator')"
      :aria-label="$t(visible ? 'indicatorIde.editor.hideIndicator' : 'indicatorIde.editor.showIndicator')"
      @click.stop="$emit('visibility')">
      <a-icon :type="visible ? 'eye' : 'eye-invisible'" />
    </button>
    <button type="button" class="chart-indicator-chip__action" :title="$t('indicatorIde.editor.settings')" :aria-label="$t('indicatorIde.editor.settings')" @click.stop="$emit('settings')">
      <a-icon type="setting" />
    </button>
    <button type="button" class="chart-indicator-chip__action" :title="$t('indicatorIde.editor.deleteIndicator')" :aria-label="$t('indicatorIde.editor.deleteIndicator')" @click.stop="$emit('remove')">
      <a-icon type="close" />
    </button>
  </div>
</template>

<script>
export default {
  name: 'ChartIndicatorChip',
  props: {
    label: { type: String, required: true },
    isDark: { type: Boolean, default: false },
    compact: { type: Boolean, default: false },
    visible: { type: Boolean, default: true },
    visibilityControl: { type: Boolean, default: false }
  }
}
</script>

<style scoped lang="less">
.chart-indicator-chip {
  --chip-text: #434651;
  --chip-muted: #7b8492;
  --chip-surface: #f7f9fc;
  --chip-hover: #e9edf3;
  --chip-border: #e2e8f0;

  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 2px;
  height: 30px;
  max-width: 100%;
  padding: 0 3px 0 8px;
  border: 1px solid var(--chip-border);
  border-radius: 6px;
  background: var(--chip-surface);
  color: var(--chip-text);
  white-space: nowrap;
  pointer-events: auto;

  &--dark {
    --chip-text: #c5cad3;
    --chip-muted: #929aa7;
    --chip-surface: #1d1f22;
    --chip-hover: #30343b;
    --chip-border: #30343b;
  }

  &__label,
  &__action {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 24px;
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: 4px;
    background: transparent;
    box-shadow: none;
    color: inherit;
    font-family: inherit;
    font-size: 12px;
    line-height: 20px;
    cursor: pointer;

    &:focus-visible {
      outline: 2px solid var(--primary-color, #1890ff);
      outline-offset: 1px;
    }
  }

  &__label {
    display: block;
    min-width: 0;
    max-width: 200px;
    margin-right: 4px;
    overflow: hidden;
    font-weight: 500;
    text-align: start;
    text-overflow: ellipsis;
    white-space: nowrap;

    &:hover { color: var(--primary-color, #1890ff); }
  }

  &__action {
    flex: 0 0 24px;
    width: 24px;
    color: var(--chip-muted);

    &:hover { background: var(--chip-hover); color: var(--chip-text); }
  }

  &--hidden .chart-indicator-chip__label { opacity: 0.55; }

  &--compact {
    height: 22px;
    padding: 0 4px;
    border-color: transparent;
    border-radius: 4px;
    background: transparent;

    &:hover { background: var(--chip-surface); border-color: var(--chip-border); }

    .chart-indicator-chip__label,
    .chart-indicator-chip__action { height: 20px; font-size: 10px; }
    .chart-indicator-chip__action { flex-basis: 16px; width: 16px; }
  }
}
</style>
