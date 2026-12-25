<template>
  <section v-show="!inline || blocked" class="forthright-unlock" :class="{ 'is-dark': isDark, 'is-unlocked': phase === 'unlocked' }">
    <div class="unlock-summary">
      <a-icon :type="phase === 'unlocked' ? 'check-circle' : 'safety-certificate'" class="unlock-icon" />
      <div class="unlock-copy">
        <strong>{{ $t(phase === 'unlocked' ? 'brokerAccounts.forthright.unlocked' : 'brokerAccounts.forthright.unlockTitle') }}</strong>
        <p v-if="phase === 'unlocked'">{{ $t('brokerAccounts.forthright.authorizationRecorded') }}</p>
        <p v-else>{{ $t(phase === 'verify' ? 'brokerAccounts.forthright.secondAuthRequired' : 'brokerAccounts.forthright.unlockHelp') }}</p>
      </div>
      <a-button :loading="busy" @click="unlock('')">{{ $t(phase === 'unlocked' ? 'brokerAccounts.forthright.reverify' : 'brokerAccounts.forthright.unlock') }}</a-button>
    </div>
    <input
      v-if="!inline || phase !== 'unlocked'"
      v-model="password"
      type="password"
      autocomplete="off"
      class="unlock-password"
      :aria-label="$t('brokerAccounts.forthright.oncePassword')"
      :placeholder="$t('brokerAccounts.forthright.oncePassword')"
      :disabled="busy"
      maxlength="256"
      @keydown.enter.prevent="unlock('')"
    />
    <p v-if="password" class="unlock-save">{{ $t('brokerAccounts.forthright.saveTradePassword') }}</p>
    <form v-if="phase === 'verify'" class="unlock-controls" @submit.prevent="unlock(code)">
      <label :for="`forthright-sms-${credentialId}`">{{ $t('brokerAccounts.forthright.smsCode') }}</label>
      <div class="unlock-entry">
        <a-input
          :id="`forthright-sms-${credentialId}`"
          ref="smsInput"
          v-model="code"
          :disabled="busy"
          :max-length="12"
          inputmode="numeric"
          autocomplete="one-time-code"
          :placeholder="$t('brokerAccounts.forthright.smsCode')"
        />
        <a-button type="primary" html-type="submit" :loading="busy" :disabled="!code.trim()">{{ $t('brokerAccounts.forthright.verify') }}</a-button>
      </div>
    </form>
    <p v-if="message" class="unlock-error" role="alert">{{ message }}</p>
  </section>
</template>
<script>
import { broker } from '@/api/broker'
import { startVisiblePolling } from '@/utils/visiblePolling'
export default {
  name: 'ForthrightUnlock',
  props: { inline: Boolean, credentialId: { type: Number, required: true }, refreshVersion: { type: Number, default: 0 }, isDark: Boolean },
  data () { return { code: '', password: '', blocked: false, busy: false, checking: false, requestId: 0, message: '', phase: 'idle' } },
  watch: {
    blocked (value) { this.$emit('blocked', value) },
    credentialId () {
      this.requestId++
      this.code = ''; this.password = ''; this.blocked = false; this.message = ''; this.phase = 'idle'; this.busy = false; this.checking = false
      if (this.restore) this.restore()
    },
    refreshVersion () { this.restore() }
  },
  mounted () {
    this.restore()
    this.stopPolling = startVisiblePolling(() => this.restore(), {
      enabled: () => !this.busy && !this.checking && this.$el?.getClientRects().length > 0
    })
  },
  beforeDestroy () { this.requestId++; this.stopPolling?.(); this.code = ''; this.password = '' },
  methods: {
    async restore () {
      if (this.busy) return
      const selectedId = this.credentialId
      const requestId = ++this.requestId
      this.checking = true
      try {
        const res = await broker.forthright.authorization({ credential_id: selectedId })
        if (this.credentialId !== selectedId || requestId !== this.requestId) return
        if (!res.success || !res.data) throw new Error('brokerAccounts.accountLoadFailed')
        const phase = res.data.state === 'verified' ? 'unlocked' : res.data.state === 'needs_sms' ? 'verify' : 'idle'
        if (phase !== this.phase) {
          this.code = ''
          this.message = ''
          this.password = ''
        }
        this.phase = phase
        this.blocked = phase === 'verify' || (phase === 'idle' && Boolean(res.data.checked_at))
      } catch (error) {
        if (this.credentialId === selectedId && requestId === this.requestId) this.message = this.$t('brokerAccounts.accountLoadFailed')
      } finally { if (requestId === this.requestId) this.checking = false }
    },
    async unlock (smsCode) {
      if (this.busy) return
      const selectedId = this.credentialId
      const requestId = ++this.requestId
      this.checking = false
      this.busy = true
      this.message = ''
      try {
        const input = { credential_id: selectedId, smsCode: smsCode.trim() }
        if (!input.smsCode && this.password) {
          input.tradePassword = this.password
          input.saveTradePassword = true
        }
        this.password = ''
        this.code = ''
        const res = await broker.forthright.unlock(input)
        if (!res.success) throw new Error(res.error || 'brokerAccounts.orderFailed')
        if (this.credentialId !== selectedId || requestId !== this.requestId) return
        this.code = ''
        const state = res.data?.authorization?.state || 'verified'
        this.phase = state === 'verified' ? 'unlocked' : state === 'needs_sms' ? 'verify' : 'idle'
        this.blocked = state !== 'verified'
      } catch (error) {
        if (this.credentialId !== selectedId || requestId !== this.requestId) return
        const key = error.response?.data?.error || error.message || 'brokerAccounts.orderFailed'
        this.blocked = true
        if (key === 'brokerAccounts.forthright.secondAuthRequired' || key === 'brokerAccounts.forthright.smsRejected') {
          if (smsCode) this.message = this.$t('brokerAccounts.forthright.smsRejected')
          this.phase = 'verify'
          this.$nextTick(() => this.$refs.smsInput?.focus())
        } else {
          this.phase = 'idle'
          this.message = this.$t(key)
        }
      } finally { if (requestId === this.requestId) this.busy = false }
    }
  }
}
</script>
<style scoped>
.unlock-save { margin: 6px 0 0; font-size: 13px; line-height: 1.5; color: var(--unlock-muted); overflow-wrap: anywhere; }
.unlock-password { width: 100%; box-sizing: border-box; padding: 8px 10px; border-radius: 6px; border: 1px solid var(--unlock-border); color: inherit; background: transparent; margin: 10px 0 0; font-size: 13px; }
.forthright-unlock { --unlock-border: #e8e8e8; --unlock-muted: #707070; --unlock-text: #262626; color: var(--unlock-text); margin: 20px 0; padding: 18px 20px; border: 1px solid var(--unlock-border); border-radius: 10px; background: transparent; }
.forthright-unlock.is-dark { --unlock-border: #303030; --unlock-muted: #999; --unlock-text: rgba(255, 255, 255, .9); }
.unlock-summary { display: flex; align-items: center; gap: 12px; }
.unlock-icon { font-size: 22px; color: var(--primary-color, #3157ff); }
.is-unlocked .unlock-icon { color: #52a66c; }
.unlock-copy { flex: 1; min-width: 0; }
.unlock-copy strong { color: var(--unlock-text); font-size: 14px; font-weight: 600; }
.unlock-copy p { margin: 5px 0 0; color: var(--unlock-muted); font-size: 12px; line-height: 1.6; }
.unlock-controls { margin: 18px 0 0 34px; max-width: 420px; }
.unlock-controls label { display: block; margin-bottom: 8px; font-size: 12px; color: var(--unlock-muted); }
.unlock-entry { display: flex; gap: 10px; }
.unlock-entry input { flex: 1; min-width: 0; height: 38px; border-radius: 6px; letter-spacing: 2px; }
.unlock-entry button { height: 38px; border-radius: 6px; }
.unlock-error { margin: 12px 0 0 34px; color: #d95d5d; font-size: 12px; line-height: 1.6; }
@media (max-width: 600px) {
  .forthright-unlock { padding: 14px; }
  .unlock-summary { flex-wrap: wrap; }
  .unlock-summary > button { margin-left: 34px; }
  .unlock-controls { margin-left: 0; }
}
</style>
