<template>
  <div v-if="usage || hasContent" class="ai-message-footer">
    <AiUsageReceipt compact :usage="usage" />
    <a-tooltip v-if="hasContent" :title="$t('common.copy')">
      <button
        type="button"
        class="ai-message-footer__copy"
        :aria-label="$t('common.copy')"
        :aria-disabled="copying"
        :aria-busy="copying"
        @click="copyContent">
        <a-icon :type="copying ? 'loading' : 'copy'" />
      </button>
    </a-tooltip>
  </div>
</template>

<script>
import AiUsageReceipt from './AiUsageReceipt.vue'
import { copyText } from '@/utils/clipboard'

export default {
  name: 'AiMessageFooter',
  components: { AiUsageReceipt },
  props: {
    usage: { type: Object, default: null },
    content: { type: String, default: '' }
  },
  data: () => ({ copying: false }),
  computed: {
    hasContent () { return Boolean(this.content.trim()) }
  },
  methods: {
    async copyContent () {
      if (!this.hasContent || this.copying) return
      this.copying = true
      try {
        await copyText(this.content)
        this.$message.success(this.$t('common.copySuccess'))
      } catch (_) {
        this.$message.error(this.$t('common.copyFailed'))
      } finally {
        this.copying = false
      }
    }
  }
}
</script>

<style scoped>
.ai-message-footer {
  --amf-text: var(--qd-text, #27303f);
  --amf-muted: var(--qd-text-secondary, #667085);
  --amf-hover: var(--qd-surface-subtle, #f1f4f8);
  display: flex;
  align-items: center;
  gap: 4px 8px;
  margin-top: 8px;
  color: var(--amf-muted);
}
.ai-message-footer > .ai-usage-receipt { flex: 0 1 auto; min-width: 0; color: inherit; }
.ai-message-footer__copy {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font-size: 16px;
  cursor: pointer;
}
.ai-message-footer__copy:hover,
.ai-message-footer__copy:focus-visible {
  color: var(--amf-text);
  background: var(--amf-hover);
}
.ai-message-footer__copy:focus-visible {
  outline: 2px solid var(--primary-color, #1890ff);
  outline-offset: 2px;
}
.ai-message-footer__copy[aria-disabled="true"] { cursor: wait; }
@media (pointer: coarse) {
  .ai-message-footer__copy { width: 40px; height: 40px; }
}
</style>

<style>
body.dark .ai-message-footer,
body.realdark .ai-message-footer,
.theme-dark .ai-message-footer,
.is-dark .ai-message-footer,
.custom-factor-modal--dark .ai-message-footer {
  --amf-text: var(--qd-text, #e8eaed);
  --amf-muted: var(--qd-text-secondary, #aab1bc);
  --amf-hover: var(--qd-surface-subtle, #242424);
}
</style>
