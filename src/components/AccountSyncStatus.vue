<template>
  <div class="account-sync-status" role="status" aria-live="polite">
    <span v-if="loading">{{ $t('tradeSync.syncing') }}</span>
    <span v-else-if="failed">{{ $t(updatedAt ? 'tradeSync.failed' : 'tradeSync.unavailable') }}</span>
    <span v-else-if="!updatedAt">{{ $t('tradeSync.waiting') }}</span>
    <time v-if="updatedAt" :datetime="new Date(updatedAt).toISOString()">{{ $t('tradeSync.' + scope, { time: new Date(updatedAt).toLocaleTimeString() }) }}</time>
  </div>
</template>
<script>
export default {
  name: 'AccountSyncStatus',
  props: { updatedAt: { type: Number, default: 0 }, loading: Boolean, failed: Boolean, scope: { type: String, default: 'positions' } }
}
</script>
<style scoped>
.account-sync-status { display: flex; flex-wrap: wrap; gap: 4px 12px; padding: 4px 12px; font-size: 11px; line-height: 1.5; color: var(--text-secondary, var(--text-3, #768396)); }
</style>
