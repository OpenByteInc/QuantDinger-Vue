<template>
  <div class="indicator-signal-sound" :class="{ 'indicator-signal-sound--compact': compact }">
    <span>{{ $t(compact ? 'notice.signalSound.shortLabel' : 'notice.signalSound.label') }}</span>
    <a-tooltip :title="$t('notice.signalSound.hint')">
      <a-switch size="small" :checked="enabled" :disabled="!controller" :aria-label="$t('notice.signalSound.label')" @change="changeEnabled" />
    </a-tooltip>
    <button type="button" class="indicator-signal-sound__preview" :disabled="!controller" @click="preview">
      <a-icon type="play-circle" aria-hidden="true" />
      <span>{{ $t('notice.signalSound.preview') }}</span>
    </button>
  </div>
</template>

<script>
import { getIndicatorSignalSound } from '@/utils/indicatorSignalSound'

export default {
  name: 'IndicatorSignalSound',
  props: { compact: Boolean },
  data: () => ({ enabled: false, controller: null, unsubscribe: null }),
  computed: {
    userId () { return this.$store.state.user.info?.id }
  },
  watch: {
    userId: {
      immediate: true,
      handler (id) {
        if (this.unsubscribe) this.unsubscribe()
        this.controller = getIndicatorSignalSound(id)
        this.enabled = false
        this.unsubscribe = this.controller?.subscribe(value => { this.enabled = value })
      }
    }
  },
  beforeDestroy () { if (this.unsubscribe) this.unsubscribe() },
  methods: {
    async changeEnabled (value) {
      if (!this.controller) return
      this.controller.setEnabled(value)
      if (value && !await this.controller.unlock()) this.$message.info(this.$t('notice.signalSound.blocked'))
    },
    async preview () {
      const played = await this.controller?.preview()
      this.$message[played ? 'success' : 'info'](this.$t(`notice.signalSound.${played ? 'played' : 'blocked'}`))
    }
  }
}
</script>

<style scoped>
.indicator-signal-sound {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin: 12px 0;
  font-size: 13px;
  line-height: 20px;
  color: var(--text-secondary, #8c8c8c);
}
.indicator-signal-sound--compact {
  flex-wrap: nowrap;
  margin: 0;
  white-space: nowrap;
}
.indicator-signal-sound__preview {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 28px;
  padding: 0 4px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.indicator-signal-sound__preview .anticon { font-size: 16px; }
.indicator-signal-sound__preview:hover,
.indicator-signal-sound__preview:focus-visible { color: var(--primary-color, #1890ff); }
.indicator-signal-sound__preview:focus-visible {
  outline: 2px solid var(--primary-color, #1890ff);
  outline-offset: 2px;
}
.indicator-signal-sound__preview:disabled { opacity: 0.5; cursor: not-allowed; }
</style>
