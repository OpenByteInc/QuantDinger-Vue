<template>
  <div v-if="rows.length" class="research-outlooks" :class="{ compact }">
    <article v-for="item in rows" :key="item.key">
      <span>
        <ResearchText :value="$t('fastAnalysis.view.' + item.key)" />
        <template v-if="item.key === 'short_term' && timeframe"> · {{ timeframe }}</template>
      </span>
      <div>
        <strong v-if="item.label" :class="item.label">{{ $t('fastAnalysis.view.' + item.label) }}</strong>
        <span v-if="item.valuation" class="valuation">{{ $t('fastAnalysis.view.' + item.valuation) }}</span>
      </div>
      <p v-if="!compact && item.rationale"><ResearchText :value="item.rationale" /></p>
    </article>
  </div>
</template>

<script>
import { ResearchText } from '@/utils/researchNote'

export default {
  name: 'ResearchOutlooks',
  components: { ResearchText },
  props: {
    rows: { type: Array, required: true },
    timeframe: { type: String, default: '' },
    compact: Boolean
  }
}
</script>

<style scoped lang="less">
.research-outlooks {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--report-border, var(--qd-border-soft));
  overflow-wrap: anywhere;
  article { flex: 1 1 180px; min-width: 0; }
  article > span, .valuation { color: var(--report-header-muted, var(--qd-text-muted)); font-size: 12px; }
  article > div { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; }
  strong { color: var(--report-text, var(--qd-text)); font-size: 16px; }
  .bullish { color: var(--report-bullish, var(--qd-positive)); }
  .bearish { color: var(--report-bearish, var(--qd-negative)); }
  p { margin: 4px 0 0; line-height: 1.65; font-size: 13px; }
  &.compact { margin: 0 0 12px; padding: 0; border: 0; gap: 8px; }
  &.compact strong { font-size: 13px; }
}
</style>
