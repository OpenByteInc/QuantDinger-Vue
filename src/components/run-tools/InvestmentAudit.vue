<template>
  <div v-if="audit" class="review-audit">
    <div v-if="audit.nearCorrection" class="review-warning">{{ $t('runTools.legacyRevision') }}</div>
    <small v-else-if="audit.policy === 'legacy'">{{ $t('runTools.legacyPlan') }}</small>
    <div v-if="audit.screenRetry" class="review-retry">
      {{ $t('runTools.screenRetry') }} · {{ retryReason(audit.screenRetry) }}
    </div>
    <div v-if="audit.revision" :class="audit.revision.accepted ? 'review-retry' : 'review-warning'">
      <div>{{ $t('runTools.firstPlanRejected') }} · {{ retryReason(audit.revision.reason) }}</div>
      <strong>{{ audit.revision.accepted ? $t('runTools.revisionAccepted') : $t('runTools.revisionFailed') }}</strong>
    </div>
    <div v-for="conflict in audit.conflicts" :key="conflict.symbol" class="review-warning">
      <strong>{{ $t('runTools.issuerWarning') }}</strong> · <bdi>{{ conflict.symbol }} {{ conflict.name }}</bdi> ≠
      <bdi>{{ conflict.mentioned }} {{ conflict.namedSymbol }}</bdi>
    </div>
    <div v-if="audit.timing && audit.timing.early" class="review-warning">
      {{ $t('runTools.earlyTest') }} · {{ audit.timing.elapsedMinutes }} {{ $t('runTools.min') }}
    </div>
    <div v-if="audit.nextTest && !(item.learning && item.learning.test)" class="review-test">{{ $t('runTools.nextTest') }} · {{ audit.nextTest }}</div>
    <div v-if="researchGaps.length" class="review-warning">
      <span v-for="gap in researchGaps" :key="gap.label" class="research-gap">{{ $t('runTools.' + gap.label) }} · {{ gap.count }}</span>
    </div>
    <details v-if="attempts.length || audit.cohort || evidence.length || receipts.length || sessions.count">
      <summary>{{ $t('runTools.reviewBasis') }}</summary>
      <div v-for="attempt in attempts" :key="attempt.id" class="review-group">
        <strong>{{ attempt.label }} · {{ attempt.plan ? attempt.plan.targets.length + '/' + attempt.plan.count : '—' }}</strong>
        <small v-if="attempt.stage"> · <bdi>{{ attempt.stage }}</bdi></small>
        <small v-if="attempt.reason"> · <bdi>{{ attempt.reason }}</bdi></small>
        <template v-if="attempt.plan">
          <div v-if="attempt.plan.outlook">{{ attempt.plan.outlook }}</div>
          <div v-for="(row, index) in attempt.plan.targets" :key="index">
            <bdi>{{ row[0] }} → {{ pct(row[1]) }}</bdi> · {{ row[2] }}
          </div>
          <div v-if="attempt.plan.nextTest && attempt.plan.nextTest !== audit.nextTest">
            {{ $t('runTools.nextTest') }} · {{ attempt.plan.nextTest }}
          </div>
          <div v-if="attempt.plan.verdict || attempt.plan.lesson">{{ attempt.plan.verdict }} · {{ attempt.plan.lesson }}</div>
          <small v-for="(value, field) in attempt.plan.parameters" :key="field" class="review-parameter">
            <bdi>{{ field }} = {{ value == null ? '—' : value }}</bdi>
          </small>
        </template>
        <div v-else>{{ $t('runTools.proposalMissing') }}</div>
      </div>
      <div v-if="audit.account && audit.account.equity != null">{{ $t('runTools.reviewEquity') }} · {{ audit.account.equity.toLocaleString($i18n.locale) }}</div>
      <div v-for="(value, symbol) in weights" :key="symbol"><bdi>{{ symbol }} · {{ value.toFixed(2) }}%</bdi></div>
      <div v-if="sessions.count">
        {{ $t('runTools.asOf') }} · {{ sessions.oldest }} – {{ sessions.newest }}
        <strong v-if="sessions.lagging">{{ $t('runTools.lateBars') }} × {{ sessions.lagging }} · {{ sessions.expected }}</strong>
      </div>
      <div v-if="audit.coverage">{{ $t('runTools.eligibleScope') }} · {{ audit.coverage.eligible }} / {{ audit.coverage.closeOnly }}</div>
      <div v-if="audit.cohort">{{ $t('runTools.comparisonKey') }} · <bdi>{{ audit.cohort }}</bdi> · {{ audit.poolSize }}</div>
      <div v-for="(row, i) in evidence" :key="'e' + i"><bdi>{{ row[0] }} · {{ row[1] }}</bdi> · {{ evidenceStatus(row[2]) }}</div>
      <div v-for="(entry, i) in receipts" :key="'r' + i" class="review-group">
        <bdi>{{ entry.stage }} · {{ entry.time_utc }}</bdi>
        <small v-if="journalRefs(entry)">{{ $t('runTools.memoryInputs') }} · <bdi>{{ journalRefs(entry) }}</bdi></small>
        <div v-for="(source, key) in entry.snapshots" :key="key">
          <bdi>{{ key }} · {{ source.status }} · {{ source.as_of || '—' }} {{ source.history_source }}</bdi>
        </div>
        <details v-if="entry.sha256" class="receipt-hashes">
          <summary>{{ $t('runTools.auditHashes') }} · SHA-256</summary>
          <bdi dir="ltr">↑ {{ entry.sha256 }}</bdi>
          <bdi v-if="entry.reply_sha256" dir="ltr">↓ {{ entry.reply_sha256 }}</bdi>
        </details>
      </div>
    </details>
  </div>
</template>

<script>
export default {
  name: 'InvestmentAudit',
  props: { item: { type: Object, required: true } },
  computed: {
    audit () { return this.item.audit },
    attempts () {
      const { proposal, stage, revision } = this.audit
      if (!proposal && !revision) return []
      const rows = [{ id: 'first', label: this.$t('runTools.firstPlan'), plan: proposal, stage, reason: revision && revision.reason }]
      if (revision) {
        rows.push({ id: 'revision', label: this.$t('runTools.revisedPlan'), plan: revision.proposal, stage: revision.stage })
      }
      return rows
    },
    evidence () { return (this.audit.evidence || []).filter(Array.isArray) },
    researchGaps () {
      return ['researchPending', 'researchMissing', 'researchPaused'].map(label => ({
        label, count: this.evidence.filter(row => this.gapLabel(row[2]) === label).length
      })).filter(gap => gap.count)
    },
    sessions () { return this.audit.sessions || {} },
    receipts () { return this.item.inputReceipts || [] },
    weights () { return (this.audit.account && this.audit.account.weights) || {} }
  },
  methods: {
    gapLabel (status) {
      if (status === 'cooldown') return 'researchPaused'
      if (status === 'pending') return 'researchPending'
      if (['empty', 'disabled', 'unavailable', 'invalid', 'failed', 'timeout', 'stale'].includes(status)) return 'researchMissing'
      return ''
    },
    evidenceStatus (status) {
      const key = this.gapLabel(status)
      return key ? this.$t('runTools.' + key) + ' (' + status + ')' : status
    },
    journalRefs (entry) {
      if (!entry.journal) return ''
      const refs = Object.values(entry.journal).flat().filter(Boolean)
      return [...new Set(refs)].map(id => id.startsWith('trade-') ? id : '#' + id.slice(-8)).join(' · ')
    },
    retryReason (code) {
      switch (code) {
        case 'output_limit': return this.$t('runTools.review_outputLimit')
        case 'below_board_lot': return this.$t('runTools.review_lotSize')
        case 'outside_universe': return this.$t('runTools.review_scope')
        case 'overallocated': return this.$t('runTools.review_budget')
        case 'invalid_target_pct': return this.$t('runTools.invalidTargetWeight')
        case 'invalid_watch':
        case 'invalid_watch_value':
        case 'invalid_level': return this.$t('runTools.invalidWatchSetting')
        default: return this.$t('runTools.review_invalidPlan')
      }
    },
    pct (value) {
      if (value === 'hold') return this.$t('runTools.hold')
      if (typeof value === 'number') return value + '%'
      return value == null ? '—' : JSON.stringify(value)
    }
  }
}
</script>

<style scoped>
.review-audit { font-size: 13px; overflow-wrap: anywhere; line-height: 1.65; }
.review-retry, .review-warning, .review-audit details { padding: 8px 12px; margin-block: 8px; border-radius: 6px; background: var(--chip); }
.review-warning { border-inline-start: 3px solid #d68b24; background: rgba(218, 149, 42, .1); }
.review-parameter { display: block; }
.review-test { margin-top: 8px; }
.review-audit summary { cursor: pointer; font-weight: 600; }
.research-gap { display: inline-block; margin-inline-end: 12px; }
.review-group { border-top: 1px solid var(--rule); margin: 8px 0; padding-top: 6px; }
.review-audit details.receipt-hashes { padding: 0; font-size: 12px; background: transparent; }
.receipt-hashes bdi { display: block; font-family: monospace; user-select: all; }
.review-group > div { margin-block: 4px; }
</style>
