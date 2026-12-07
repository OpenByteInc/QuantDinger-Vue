<template>
  <div v-if="usage" class="ai-usage-receipt" :class="{ 'ai-usage-receipt--compact': compact }" role="status">
    <span v-if="!compact">{{ tokenLabel }}</span>
    <span v-if="!compact">{{ $t('aiToken.receiptCredits', { count: credits }) }}</span>
    <span v-if="!compact && usage.pending">{{ $t('aiToken.receiptPending') }}</span>
    <a-popover :trigger="compact ? ['hover', 'focus', 'click'] : 'click'" :visible="detailsVisible" overlay-class-name="ai-usage-popover" :title="$t('aiToken.details')" @visibleChange="detailsVisible = $event">
      <template slot="content">
        <div v-for="bucket in buckets" :key="bucket" class="ai-usage-popover__row">
          <span>{{ $t('aiToken.' + bucket) }}</span>
          <strong>{{ format(usage[bucket + '_tokens']) }}</strong>
        </div>
        <div class="ai-usage-popover__calls">{{ $t('aiToken.receiptCalls', { count: usage.calls }) }}</div>
        <p v-if="!usage.usage_complete">{{ $t('aiToken.receiptIncomplete') }}</p>
      </template>
      <button type="button" :aria-label="compact ? tokenLabel + ' · ' + $t('aiToken.details') : $t('aiToken.details')" :aria-expanded="detailsVisible" @keydown.esc="detailsVisible = false">{{ compact ? tokenLabel : $t('aiToken.details') }}</button>
    </a-popover>
    <span v-if="compact">{{ $t('aiToken.receiptCredits', { count: credits }) }}</span>
    <span v-if="compact && usage.pending">{{ $t('aiToken.receiptPending') }}</span>
  </div>
</template>

<script>
import { formatAiCredits } from '@/utils/aiUsageDisplay'

export default {
  name: 'AiUsageReceipt',
  props: { usage: { type: Object, default: null }, compact: { type: Boolean, default: false } },
  data: () => ({ buckets: ['input', 'output', 'cache_read', 'cache_write'], detailsVisible: false }),
  computed: {
    tokenLabel () { return this.usage.usage_complete ? this.$t('aiToken.receiptTokens', { count: this.tokenCount }) : this.$t('aiToken.receiptUnknown') },
    tokenCount () { return this.usage.usage_complete ? this.format(this.usage.total_tokens) : this.$t('aiToken.receiptUnknown') },
    credits () { return formatAiCredits(this.usage.charged_credits, this.$i18n && this.$i18n.locale) }
  },
  methods: {
    format (value) { return value == null ? '—' : Number(value).toLocaleString() }
  }
}
</script>

<style scoped>
.ai-usage-receipt { display: flex; flex-wrap: wrap; gap: 6px 14px; align-items: center; margin: 10px 0; font-size: 12px; line-height: 1.6; color: var(--text-secondary, #667085); font-variant-numeric: tabular-nums; }
.ai-usage-receipt button { padding: 0; border: 0; background: transparent; color: var(--primary-color, #3154e8); cursor: pointer; font: inherit; }
.ai-usage-receipt button:focus-visible { outline: 2px solid currentColor; outline-offset: 3px; }
.ai-usage-receipt--compact { gap: 4px 12px; margin: 0; color: var(--qd-text-muted, var(--text-secondary, #667085)); }
.ai-usage-receipt--compact button { color: inherit; text-decoration: underline dotted; text-underline-offset: 4px; }
.ai-usage-receipt--compact button:hover { color: var(--qd-text, inherit); }
</style>

<style lang="less">
.ai-usage-popover {
  --ai-usage-surface: #fff;
  --ai-usage-text: #1f2937;
  --ai-usage-secondary: #5f6b7a;
  --ai-usage-border: #e2e8f0;
  max-width: calc(100vw - 24px);
  .ant-popover-inner {
    background: var(--ai-usage-surface) !important;
    border: 1px solid var(--ai-usage-border);
  }
  .ant-popover-title {
    color: var(--ai-usage-text);
    border-bottom-color: var(--ai-usage-border);
    font-weight: 600;
  }
  .ant-popover-inner-content {
    color: var(--ai-usage-secondary);
    min-width: 220px;
    max-width: 320px;
    font-size: 13px;
    line-height: 1.7;
    p { margin: 10px 0 0; }
  }
  &__row {
    display: flex;
    justify-content: space-between;
    gap: 24px;
    padding: 3px 0;
    strong { color: var(--ai-usage-text); font-weight: 500; font-variant-numeric: tabular-nums; }
  }
  &__calls { margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--ai-usage-border); }
  &[class*='ant-popover-placement-top'] .ant-popover-arrow {
    border-right-color: var(--ai-usage-surface);
    border-bottom-color: var(--ai-usage-surface);
  }
  &[class*='ant-popover-placement-bottom'] .ant-popover-arrow {
    border-top-color: var(--ai-usage-surface);
    border-left-color: var(--ai-usage-surface);
  }
  &[class*='ant-popover-placement-left'] .ant-popover-arrow {
    border-top-color: var(--ai-usage-surface);
    border-right-color: var(--ai-usage-surface);
  }
  &[class*='ant-popover-placement-right'] .ant-popover-arrow {
    border-bottom-color: var(--ai-usage-surface);
    border-left-color: var(--ai-usage-surface);
  }
}
body.dark .ai-usage-popover,
body.realdark .ai-usage-popover {
  --ai-usage-surface: #1c1c1c;
  --ai-usage-text: #e8eaed;
  --ai-usage-secondary: #aab1bc;
  --ai-usage-border: #303030;
}
</style>
