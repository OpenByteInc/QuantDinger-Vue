<template>
  <details v-if="report" class="review-health" :class="{ 'has-warning': warning }">
    <summary>
      <strong>{{ $t('runTools.ai') }}</strong> ·
      <span v-if="report.unavailable">{{ $t('runTools.unavailable') }}</span>
      <template v-else>
        <strong v-if="report.failed">{{ $t('runTools.reviewFailures') }} × {{ report.failed }} · </strong>
        {{ $t('runTools.lastPlan') }} <time>{{ stamp(report.lastSuccess) }}</time>
        <span v-if="report.quoteWarning"> · {{ $t('runTools.quoteWarning') }}</span>
        <span v-if="report.lateBars"> · {{ $t('runTools.lateBars') }} × {{ report.lateBars }}</span>
        <span v-if="report.gapMinutes"> · {{ $t('runTools.snapshotGap') }} {{ report.gapMinutes }} {{ $t('runTools.min') }}</span>
      </template>
    </summary>
    <div v-if="!report.unavailable" class="review-info">
      <span>{{ $t('runTools.review') }} · {{ stamp(report.lastReview) }}</span>
      <span v-if="report.failed && report.issue">{{ $t('runTools.review_' + report.issue) }}</span>
      <span v-if="report.quoteWarning">{{ $t('runTools.quoteWarning') }} · {{ stamp(report.quoteWarning) }}</span>
      <span v-if="report.gapMinutes">{{ $t('runTools.snapshotGap') }} · {{ stamp(report.gapStart) }} → {{ stamp(report.gapEnd) }}</span>
      <span v-if="report.leaseLost">{{ $t('runTools.leaseLost') }} · {{ stamp(report.leaseLost) }}</span>
      <span>{{ $t('runTools.broker24') }} · {{ report.brokerFailed }} / {{ report.brokerLimited }} / {{ report.delayed }}</span>
      <span v-if="report.cohort">{{ $t('runTools.comparisonKey') }} · <bdi>{{ report.cohort }}</bdi></span>
    </div>
  </details>
</template>

<script>
export default {
  name: 'InvestmentHealth',
  props: { report: { type: Object, default: null } },
  computed: {
    warning () {
      return this.report && (this.report.failed || this.report.quoteWarning || this.report.lateBars || this.report.unavailable)
    }
  },
  methods: {
    stamp (value) { return value ? new Date(value).toLocaleString(this.$i18n.locale, { hourCycle: 'h23' }) : '—' }
  }
}
</script>

<style scoped>
.review-health { margin-block: 8px; padding: 10px 14px; background: rgba(128, 128, 128, .07); border-radius: 8px; font-size: 13px; line-height: 1.65; overflow-wrap: anywhere; }
.review-health.has-warning { border-inline-start: 3px solid #d68b24; background: rgba(218, 149, 42, .1); }
.review-health summary { cursor: pointer; }
.review-info { display: flex; flex-wrap: wrap; gap: 4px 20px; padding-top: 8px; }
</style>
