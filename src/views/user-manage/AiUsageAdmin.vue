<template>
  <a-card class="ai-usage-admin" :bordered="false">
    <AiTokenUsage ref="usage" admin />
    <details class="usage-recovery">
      <summary>{{ $t('aiToken.exceptionTools') }}</summary>
      <p>{{ $t('aiToken.recoveryHelp') }}</p>
      <a-alert v-if="error" type="error" :message="$t('aiToken.failed')" show-icon />
      <a-popconfirm :title="$t('aiToken.recoveryConfirm')" @confirm="reconcile">
        <a-button :loading="busy" :disabled="busy">{{ $t('aiToken.reconcile') }}</a-button>
      </a-popconfirm>
    </details>
  </a-card>
</template>

<script>
import AiTokenUsage from '@/components/AiTokenUsage.vue'
import { reconcileTokenUsage } from '@/api/aiTokenBilling'

export default {
  name: 'AiUsageAdmin',
  components: { AiTokenUsage },
  data: () => ({ busy: false, error: false }),
  methods: {
    async reconcile () {
      if (this.busy) return
      this.busy = true
      this.error = false
      try {
        const response = await reconcileTokenUsage()
        if (!response || response.code !== 1) throw new Error('reconcile_failed')
        this.$message.success(this.$t('aiToken.recoveryDone'))
        await this.$refs.usage.load()
      } catch (_) { this.error = true } finally { this.busy = false }
    }
  }
}
</script>

<style scoped lang="less">
.ai-usage-admin { min-width: 0; color: var(--qd-text, #1f2937); background: var(--qd-surface, #fff); }
.usage-recovery { margin-top: 24px; padding-top: 16px; border-top: 1px solid var(--qd-border, #e2e8f0); }
.usage-recovery summary { cursor: pointer; }
.usage-recovery p { margin: 12px 0; color: var(--qd-text-secondary, #5f6b7a); }
.usage-recovery .ant-btn { color: inherit; background: var(--qd-surface, #fff); border-color: var(--qd-border, #e2e8f0); }
</style>
