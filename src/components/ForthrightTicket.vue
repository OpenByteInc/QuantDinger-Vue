<template>
  <section class="fd-ticket">
    <ForthrightUnlock
      :credential-id="Number(credentialId)"
      :refresh-version="authVersion"
      :is-dark="isDark"
      inline
      @blocked="$emit('blocked', $event)"
    />
    <details>
      <summary>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 7h4m5 0h9M3 17h9m5 0h4" />
          <circle cx="9.5" cy="7" r="2.5" /><circle cx="14.5" cy="17" r="2.5" />
        </svg>
        <strong>{{ label('ticket.settings') }}</strong>
        <span class="fd-summary">{{ strategy(kind) }} · {{ label(sessionKey) }} · {{ ['DAY', 'GTD', 'GTC'][validity] }}</span>
      </summary>
      <div class="fd-terms" :class="{ 'is-paired': (market === 'HKStock' && kind !== '9') || validity !== '0' }">
        <label>{{ label('ticket.method') }}
          <select v-model="kind" :disabled="busy" @change="values = {}">
            <option v-for="(item, index) in strategies" :key="item" :value="String(index)">{{ strategy(index) }}</option>
          </select>
        </label>
        <label v-if="market === 'HKStock' && kind !== '9'">{{ label('orderType') }}
          <select v-model="code" :disabled="busy">
            <option value="">{{ label(orderType) }}</option>
            <option :value="orderType === 'limit' ? 'ALO' : 'AO'">{{ label('ticket.auction') }} · {{ label(orderType) }}</option>
            <option v-if="orderType === 'limit'" value="ELO">{{ label('ticket.enhanced') }}</option>
          </select>
        </label>
        <label>{{ label('tradeSession') }}
          <select v-model="session" :disabled="busy">
            <option value="0">{{ label('ticket.regular') }}</option>
            <option v-if="market === 'HKStock'" value="2">{{ label('ticket.darkSession') }}</option>
            <option v-if="market === 'USStock'" value="1">{{ label('extended') }}</option>
            <option v-if="market === 'USStock'" value="3">{{ label('overnight') }}</option>
          </select>
        </label>
        <label>{{ label('ticket.validity') }}
          <select v-model="validity" :disabled="busy">
            <option value="0">{{ label('ticket.day') }}</option>
            <option value="1">GTD</option>
            <option value="2">GTC</option>
          </select>
        </label>
        <label v-if="validity !== '0'">{{ label('ticket.until') }}
          <input v-model="until" type="date" :disabled="busy" />
        </label>
      </div>
      <div v-if="fields.length" class="fd-terms fd-parameters" :class="{ 'is-paired': fields.length === 4 }">
        <label v-for="key in fields" :key="key">{{ caption(key) }}
          <select v-if="key === 'buy_type' || key === 'sell_type'" v-model="values[key]" :disabled="busy">
            <option v-for="(name, index) in priceTypes" :key="name" :value="String(index)">{{ label('ticket.' + name) }}</option>
          </select>
          <input
            v-else
            v-model="values[key]"
            :type="key.endsWith('_time') || key.endsWith('_type') ? 'text' : 'number'"
            :disabled="busy"
            step="any"
            min="0"
            :placeholder="key.endsWith('_time') ? 'HH:mm:ss' : ''"
          />
        </label>
      </div>
      <p v-if="kind !== '0'">{{ label('reviewHint') }}</p>
      <div class="fd-tools">
        <button type="button" class="fd-access" :disabled="busy" :aria-pressed="!!accessText" @click="access">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 4 5v6c0 5 4 9 8 11 4-2 8-6 8-11V5zM8 12l3 3 5-6" /></svg>
          {{ label('restrictions') }}
        </button>
        <div class="fd-history" role="group" :aria-label="label('ticket.records')">
          <span>{{ label('ticket.records') }}</span>
          <button type="button" :disabled="busy" :aria-pressed="!!rows && !historical" @click="load(false)">{{ label('today') }}</button>
          <button type="button" :disabled="busy" :aria-pressed="!!rows && historical" @click="load(true)">{{ label('history') }}</button>
        </div>
      </div>
      <p v-if="accessText">{{ accessText }}</p>
      <p v-if="error" role="alert">{{ error }}</p>
      <p v-if="pending" role="status">…</p>
      <p v-else-if="rows && !rows.length">{{ label('ticket.emptyOrders') }}</p>
      <div v-for="record in rows" :key="record.strategy_relation_id" class="fd-record">
        <strong>{{ record.product_code }} · {{ strategy(record.strategy_type) }}</strong>
        <div>{{ record.trade_date }} · {{ record.side }} {{ record.order_qty }} × {{ record.order_price }} · {{ record.strategy_stage }}</div>
        <small>#{{ record.strategy_relation_id }}</small>
        <button v-if="!historical && record.strategy_relation_id" type="button" :disabled="busy" @click="cancel(record)">{{ label('cancelNative') }}</button>
      </div>
    </details>
  </section>
</template>

<script>
import ForthrightUnlock from '@/views/broker-accounts/components/ForthrightUnlock.vue'
import { fdCall, inputs, previewText, restrictionText, stockOptions, strategies } from '@/utils/forthrightDesk'

export default {
  name: 'ForthrightTicket',
  components: { ForthrightUnlock },
  props: {
    credentialId: { type: [Number, String], required: true },
    market: { type: String, required: true },
    orderType: { type: String, required: true },
    isDark: Boolean,
    disabled: Boolean
  },
  data () {
    return {
      authVersion: 0,
      strategies,
      kind: '0',
      values: {},
      session: '0',
      pending: false,
      rows: null,
      historical: false,
      error: '',
      accessText: '',
      priceTypes: ['lastTrade', 'bid', 'ask'],
      code: '',
      validity: '0',
      until: ''
    }
  },
  computed: {
    sessionKey () { return ['ticket.regular', 'extended', 'ticket.darkSession', 'overnight'][this.session] },
    fields () { return inputs[this.kind] },
    busy () { return this.disabled || this.pending }
  },
  watch: {
    orderType () { this.code = '' },
    kind () { this.code = '' }
  },
  methods: {
    refreshAuthorization () { this.authVersion++ },
    async access () {
      this.pending = true
      this.error = ''
      this.rows = null
      this.accessText = ''
      try {
        this.accessText = restrictionText(await fdCall('restrictions', this.credentialId), this.$t.bind(this))
      } catch {
        this.error = this.label('unavailable')
      } finally {
        this.pending = false
      }
    },
    label (key) { return this.$t('brokerAccounts.forthright.' + key) },
    strategy (index) {
      const id = strategies[index]
      return !id || ['OCO', 'TWAP', 'VWAP'].includes(id) ? (id || '—') : this.label(id)
    },
    caption (name) {
      if (!/^(slo|spo)_/.test(name)) return this.label('ticket.' + (name === 'algo_end_time' ? 'end_time' : name))
      return this.label(name.startsWith('slo') ? 'down' : 'up') + ' · ' + this.label(name.includes('trigger') ? 'trigger' : 'price')
    },
    async preview (payload) {
      if (this.pending) throw new Error('brokerAccounts.invalidOrder')
      payload.stockOptions = stockOptions(this.kind, this.values, this.session, this)
      const quote = await fdCall('preview', this.credentialId, payload)
      const t = this.$t.bind(this)
      const summary = previewText(quote, payload.side, t)
      if (quote.maximum != null && payload.quantity > quote.maximum) throw new Error(summary)
      const lines = [this.strategy(this.kind)]
      if (this.code) lines.push(this.code)
      if (this.session !== '0') lines.push(this.label(this.sessionKey))
      if (this.validity !== '0') lines.push((this.validity === '1' ? 'GTD ' : 'GTC ') + this.until)
      for (const [key, value] of Object.entries(payload.stockOptions.fields || {})) {
        const text = key === 'buy_type' || key === 'sell_type' ? this.label('ticket.' + this.priceTypes[value]) : value
        lines.push(this.caption(key) + ' ' + text)
      }
      return lines.join(' · ') + '\n' + summary + (this.kind === '0' ? '' : '\n' + this.label('reviewHint'))
    },
    async load (history) {
      this.pending = true
      this.error = ''
      this.accessText = ''
      this.historical = history
      this.rows = null
      try {
        this.rows = await fdCall('strategy-orders', this.credentialId, { history: history ? '1' : '0' })
      } catch {
        this.error = this.label('unavailable')
      } finally {
        this.pending = false
      }
    },
    async cancel (row) {
      const title = this.label('cancelNative')
      const message = '#' + this.credentialId + ' · ' + row.product_code + ' · ' + row.strategy_relation_id
      const accepted = await new Promise(resolve => this.$confirm({ title, content: message, onOk: () => resolve(true), onCancel: () => resolve(false) }))
      if (!accepted || this.busy || !this.$el?.isConnected) return
      this.pending = true
      try {
        await fdCall('strategy-orders/cancel', this.credentialId, {
          strategy_relation_id: row.strategy_relation_id, trade_date: row.trade_date
        })
        await this.load(false)
      } catch {
        this.error = this.label('executionUnknown')
      } finally {
        this.pending = false
      }
    }
  }
}
</script>

<style scoped>
.fd-ticket {
  --fd-ink: var(--qtc-text, var(--v2-text));
  --fd-secondary: var(--qtc-muted, var(--v2-muted));
  --fd-field: var(--qtc-muted-bg, var(--v2-surface-2));
  --fd-line: var(--qtc-border, var(--v2-line));
  --fd-accent: var(--primary-color, var(--v2-brand));
  --fd-wash: color-mix(in srgb, var(--fd-accent) 11%, transparent);
  font-size: 12px;
  padding: 4px 0;
  min-width: 0;
  grid-column: 1 / -1;
  color: var(--fd-ink);
  container-type: inline-size;
}
.fd-ticket details[open] { max-height: 38vh; overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; }
.fd-ticket summary, .fd-tools, .fd-history, .fd-ticket button { display: flex; align-items: center; }
.fd-ticket summary { cursor: pointer; gap: 8px; min-height: 36px; padding: 4px 2px; list-style: none; line-height: 1.45; }
.fd-ticket summary::-webkit-details-marker { display: none; }
.fd-ticket summary strong { font-size: 13px; font-weight: 600; }
.fd-ticket svg { flex-shrink: 0; width: 16px; height: 16px; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; fill: none; }
.fd-ticket summary svg { color: var(--fd-accent); }
.fd-summary { margin-inline-start: auto; text-align: end; color: var(--fd-secondary); }
.fd-ticket summary::after { content: ''; height: 6px; width: 6px; flex: none; border: solid var(--fd-secondary); border-width: 0 1.5px 1.5px 0; transform: rotate(45deg); margin: -3px 4px 0; }
.fd-ticket details[open] summary::after { transform: rotate(225deg); margin-top: 3px; }
.fd-ticket details[open] .fd-summary { visibility: hidden; }
.fd-terms { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin: 3px 0 12px; }
.fd-terms.is-paired { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.fd-parameters { grid-template-columns: repeat(2, minmax(0, 1fr)); }
@container (min-width: 620px) {
  .fd-terms.is-paired { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
.fd-terms label { display: grid; align-content: end; gap: 5px; min-width: 0; color: var(--fd-secondary); font-weight: 400; margin: 0; }
.fd-ticket input, .fd-ticket select, .fd-ticket button { font: inherit; min-width: 0; border-radius: 7px; box-sizing: border-box; }
.fd-ticket input, .fd-ticket select { width: 100%; color: var(--fd-ink); font-size: 13px; font-weight: 500; background: var(--fd-field); height: 36px; padding: 0 9px; border: 1px solid var(--fd-line); }
.fd-ticket select { cursor: pointer; appearance: none; padding-inline-end: 26px; background-image: linear-gradient(45deg,transparent 50%,var(--fd-secondary) 50%),linear-gradient(135deg,var(--fd-secondary) 50%,transparent 50%); background-position: right 14px center,right 10px center; background-size: 4px 4px; background-repeat: no-repeat; }
.fd-ticket select:dir(rtl) { background-position: left 10px center,left 14px center; }
.fd-ticket option { color: CanvasText; background: Canvas; }
.fd-ticket :focus-visible { outline: 2px solid var(--fd-accent); outline-offset: -2px; }
.fd-tools { justify-content: space-between; flex-wrap: wrap; gap: 6px; }
.fd-history { gap: 2px; color: var(--fd-secondary); }
.fd-history span { margin-inline-end: 6px; }
.fd-ticket button { gap: 5px; cursor: pointer; padding: 0 9px; color: var(--fd-secondary); min-height: 30px; background: transparent; border: 0; font-weight: 500; }
.fd-ticket .fd-access { color: var(--fd-accent); padding-inline: 3px; }
.fd-history button { background: var(--fd-field); }
.fd-ticket button[aria-pressed="true"], .fd-ticket button:enabled:hover { color: var(--fd-accent); background: var(--fd-wash); }
.fd-ticket :disabled { opacity: .6; cursor: default; }
.fd-record { padding: 8px 0; overflow-wrap: anywhere; line-height: 1.7; border-top: 1px solid var(--fd-line); }
.fd-record button { color: var(--fd-accent); margin-top: 6px; }
.fd-ticket p { font-size: 12px; color: var(--fd-secondary); margin: 8px 0; line-height: 1.6; overflow-wrap: anywhere; }
.fd-ticket [role="alert"] { color: var(--down, #e45555); }
@container (max-width: 470px) {
  .fd-terms { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .fd-terms:not(.is-paired, .fd-parameters) label:first-child { grid-column: 1 / -1; }
  .fd-terms label:only-child { grid-column: 1 / -1; }
  .fd-ticket input, .fd-ticket select { height: 40px; }
  .fd-ticket button { min-height: 36px; }
  .fd-ticket summary strong { flex-shrink: 0; }
  .fd-summary { font-size: 11px; }
  .fd-history { margin-inline-start: auto; }
}
</style>
