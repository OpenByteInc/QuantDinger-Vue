<template>
  <a-modal
    visible
    centered
    :width="520"
    :mask-closable="false"
    :closable="!submitting"
    :keyboard="!submitting"
    :wrap-class-name="'run-delete-dialog' + (dark ? ' run-delete-dialog--dark' : '')"
    transition-name="fade"
    @cancel="cancel"
  >
    <span slot="title" class="run-delete-heading">
      <span class="run-delete-icon" aria-hidden="true"><a-icon type="delete" /></span>
      {{ $t('trading-assistant.deleteStrategy') }}
    </span>
    <div class="run-delete-target">
      <strong>{{ strategy.strategy_name }}</strong>
      <span>{{ accountLabel }}</span>
      <div v-if="positions.length" class="retained-positions">
        <div><span>{{ $t('strategyCenter.console.currentPositions') }}</span><span>{{ $t('trading-assistant.table.size') }}</span></div>
        <div v-for="row in positions" :key="row.symbol + row.side">
          <strong>{{ row.symbol }}</strong>
          <span>{{ row.side === 'short' ? '−' : '' }}{{ quantity(row.size) }}</span>
        </div>
      </div>
    </div>
    <div aria-live="polite" class="removal-status">
      <template v-if="waiting"><a-icon type="loading" /> {{ $t('strategyV2.deleteWaiting') }}</template>
      <template v-else-if="loading"><a-icon type="loading" /> {{ $t('common.loading') }}</template>
      <template v-else-if="error">{{ $t(error) }}</template>
      <template v-else-if="positions.length">{{ $t('strategyV2.deleteOpenPositions') }}</template>
      <template v-else-if="preview">{{ $t('trading-assistant.messages.deleteConfirm') }}</template>
    </div>
    <div v-if="preview && positions.length && !waiting" class="removal-options">
      <label v-for="choice in choices" :key="choice.key" :class="{ chosen: action === choice.key }">
        <input v-model="action" type="radio" name="position-action" :value="choice.key" :disabled="submitting">
        <span><strong>{{ $t(choice.title) }}</strong>{{ $t(choice.hint) }}</span>
      </label>
    </div>
    <template slot="footer">
      <a-button :disabled="submitting" @click="cancel">{{ $t(waiting ? 'common.close' : 'common.cancel') }}</a-button>
      <a-button v-if="error" @click="refresh">{{ $t('common.refresh') }}</a-button>
      <a-button v-else-if="!waiting" type="danger" :disabled="!ready" :loading="submitting" @click="confirm">
        {{ $t(buttonKey) }}
      </a-button>
    </template>
  </a-modal>
</template>

<script>
import { getStrategyCommandStatus, getStrategyDeletePreview, stopStrategy } from '@/api/strategy'

export default {
  name: 'StrategyDeleteDialog',
  props: {
    strategy: { type: Object, required: true },
    accountLabel: { type: String, default: '' },
    disabled: Boolean,
    dark: Boolean
  },
  data () {
    return { preview: null, action: '', error: '', loading: false, submitting: false, waiting: false }
  },
  computed: {
    positions () { return this.preview?.positions || [] },
    choices () {
      if (this.strategy.execution_mode === 'signal') {
        return [{ key: 'close', title: 'strategyCenter.console.settleVirtualPositions', hint: 'strategyCenter.console.settleVirtualPositionsConfirm' }]
      }
      const choices = [{ key: 'close', title: 'strategyV2.deleteCloseFirst', hint: 'strategyV2.deleteCloseHint' }]
      if (this.preview?.can_keep === true) choices.push({ key: 'keep', title: 'strategyV2.deleteKeep', hint: 'strategyV2.deleteKeepHint' })
      return choices
    },
    ready () {
      return Boolean(!this.disabled && !this.loading && !this.error && !this.waiting && !this.submitting && this.preview &&
        (!this.positions.length || this.choices.some(choice => choice.key === this.action)))
    },
    buttonKey () {
      if (this.action === 'close') return this.strategy.execution_mode === 'signal' ? 'strategyCenter.console.settleVirtualPositions' : 'strategyV2.deleteConfirmClose'
      if (this.action === 'keep') return 'strategyV2.deleteKeep'
      return 'trading-assistant.deleteStrategy'
    }
  },
  mounted () { return this.refresh() },
  beforeDestroy () { this.dispose() },
  methods: {
    quantity (value) {
      return String(value).replace(/(\.\d*?[1-9])0+$|\.0+$/, '$1')
    },
    dispose () {
      this.disposed = true
      clearTimeout(this.timer)
    },
    cancel () {
      if (this.submitting) return
      this.dispose()
      this.$emit('cancel')
    },
    fail (err) {
      const data = err?.response?.data || err
      const reason = data?.data?.close_errors?.[0] || data?.msg || err?.backendMessage
      this.preview = null
      this.waiting = false
      this.error = typeof reason === 'string' && reason.startsWith('strategyV2.') && this.$te(reason) ? reason : 'strategyV2.deleteCheckFailed'
    },
    async refresh () {
      if (this.loading || this.disposed) return
      this.action = ''
      this.error = ''
      this.preview = null
      this.loading = true
      try {
        const res = await getStrategyDeletePreview(this.strategy.id)
        if (this.disposed) return
        const data = res?.data
        if (res?.code !== 1 || !data?.snapshot || !Array.isArray(data.positions) ||
          Number(data.id) !== Number(this.strategy.id)) throw res
        if (data.execution_mode && data.execution_mode !== this.strategy.execution_mode) {
          return this.fail({ msg: 'strategyV2.deleteStateChanged' })
        }
        this.preview = data
      } catch (err) {
        if (!this.disposed) this.fail(err)
      } finally {
        this.loading = false
      }
    },
    async confirm () {
      if (!this.ready || this.disposed) return
      this.submitting = true
      const snapshot = this.preview.snapshot
      if (this.action !== 'close') {
        this.$emit('delete', { keep_positions: this.action === 'keep', delete_snapshot: snapshot })
        return
      }
      try {
        const res = await stopStrategy(this.strategy.id, true, snapshot)
        if (this.disposed) return
        if (res?.code !== 1 || !res?.data?.command_id) throw res
        this.waiting = true
        this.action = ''
        this.$emit('refresh')
        this.poll(res.data.command_id, Date.now() + 60000)
      } catch (err) {
        if (!this.disposed) this.fail(err)
      } finally {
        this.submitting = false
      }
    },
    poll (commandId, deadline) {
      if (this.disposed) return
      this.checkCloseStatus(commandId, deadline).catch(err => {
        if (this.disposed) return
        this.fail(err)
        this.$emit('refresh')
      })
    },
    async checkCloseStatus (commandId, deadline) {
      if (commandId) {
        const res = await getStrategyCommandStatus(this.strategy.id, commandId)
        if (this.disposed) return
        if (res?.code !== 1 || !res.data?.success) throw res
        if (res.data.status === 'stopped') commandId = null
        else if (res.data.status !== 'stopping') throw res
      }
      if (!commandId) {
        await this.refresh()
        if (this.disposed) return
        if (!['strategyV2.deletePendingOrders', 'strategyV2.stopBeforeDelete'].includes(this.error)) {
          this.waiting = false
          this.$emit('refresh')
          return
        }
        this.waiting = true
        this.error = ''
      }
      if (Date.now() >= deadline) return this.fail({ msg: 'strategyV2.deletePendingOrders' })
      this.timer = setTimeout(() => this.poll(commandId, deadline), 2000)
    }
  }
}
</script>

<style lang="less" scoped>
.retained-positions {
  max-height: 20vh;
  overflow: auto;
  border-top: 1px solid var(--sc-border);
  margin-top: 6px;
  padding-top: 4px;
  > div { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding: 3px 0; }
  > div strong, > div span { color: var(--sc-heading); font-size: 13px; font-variant-numeric: tabular-nums; }
}
.removal-status { margin-top: 14px; }
.removal-options {
  display: grid;
  gap: 8px;
  margin-top: 10px;
  label {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 11px 12px;
    border: 1px solid var(--sc-border);
    border-radius: 9px;
    cursor: pointer;
    &:hover, &.chosen { background: var(--sc-surface-muted); border-color: var(--sc-muted); }
    &:has(input:focus-visible) { outline: 2px solid var(--sc-heading); }
  }
  input { flex: none; margin: 4px 0 0; accent-color: var(--sc-heading); cursor: pointer; }
  strong { display: block; margin-bottom: 2px; color: var(--sc-heading); font-size: 14px; }
}
</style>
