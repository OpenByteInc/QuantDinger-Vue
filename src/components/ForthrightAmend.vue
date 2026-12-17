<template>
  <span class="fd-amend">
    <button type="button" :disabled="pending" @click="open">{{ label('amend') }}</button>
    <dialog ref="modal" :aria-label="label('amend')" @cancel="cancel">
      <strong>{{ label('amend') }} · {{ row.symbol }} · {{ label(row.side) }}</strong>
      <small>#{{ credentialId }} · {{ row.id || row.order_id }}</small>
      <p>{{ row.quantity || row.qty }} × {{ row.limit_price }} {{ row.currency }}</p>
      <label>{{ label('quantityLabel') }}<input v-model="quantity" type="number" min="0" step="any" :disabled="review" /></label>
      <label>{{ label('price') }}<input v-model="price" type="number" min="0" step="any" :disabled="review" /></label>
      <p v-if="review">→ {{ quantity }} × {{ price }} {{ row.currency }}</p>
      <p v-if="error" role="alert">{{ error }}</p>
      <div>
        <button type="button" :disabled="pending" @click="$refs.modal.close()">{{ $t('brokerAccounts.cancel') }}</button>
        <button type="button" :disabled="pending || !valid || !!error" @click="submit">{{ pending ? '…' : $t(review ? 'brokerAccounts.confirm' : 'brokerAccounts.forthright.amend') }}</button>
      </div>
    </dialog>
  </span>
</template>

<script>
import { fdCall } from '@/utils/forthrightDesk'

export default {
  name: 'ForthrightAmend',
  props: {
    row: { type: Object, required: true },
    credentialId: { type: [Number, String], required: true }
  },
  emits: ['changed'],
  data () {
    return { price: '', quantity: '', review: false, pending: false, error: '', identity: '' }
  },
  computed: {
    key () { return [this.credentialId, this.row.id || this.row.order_id, this.row.quantity, this.row.limit_price, this.row.filled_qty].join('|') },
    valid () {
      const quantity = Number(this.quantity)
      const original = Number(this.row.quantity || this.row.qty)
      return this.identity === this.key && Number(this.price) > 0 && quantity > Number(this.row.filled_qty || 0) &&
        (this.row.market !== 'Futures' || (quantity <= original && Number.isInteger(quantity))) &&
        (quantity !== original || Number(this.price) !== Number(this.row.limit_price))
    }
  },
  methods: {
    label (key) { return this.$t('brokerAccounts.forthright.' + key) },
    cancel (event) { if (this.pending) event.preventDefault() },
    open () {
      this.quantity = this.row.quantity || this.row.qty
      this.price = this.row.limit_price
      this.identity = this.key
      this.review = false
      this.error = ''
      this.$refs.modal.showModal()
    },
    async submit () {
      if (this.pending || !this.valid) return
      if (!this.review) {
        this.review = true
        return
      }
      this.pending = true
      try {
        await fdCall('amend', this.credentialId, { order_id: String(this.row.id || this.row.order_id), quantity: Number(this.quantity), price: Number(this.price) })
        this.$refs.modal?.close()
        this.$emit('changed')
      } catch (error) {
        const code = error?.response?.data?.error || error?.message
        this.error = code && this.$te(code) ? this.$t(code) : this.label('executionUnknown')
      } finally {
        this.pending = false
      }
    }
  }
}
</script>

<style scoped>
.fd-amend button { color: inherit; background: transparent; border: none; padding: 6px; cursor: pointer; }
.fd-amend button:disabled { opacity: .5; }
.fd-amend dialog { margin: auto; color: CanvasText; background: Canvas; border: none; border-radius: 14px; padding: 20px; width: min(340px, 90vw); white-space: normal; text-align: start; }
.fd-amend dialog::backdrop { background: rgb(0 0 0 / 40%); }
.fd-amend small { display: block; margin-top: 6px; overflow-wrap: anywhere; }
.fd-amend label { display: grid; gap: 4px; margin: 12px 0; }
.fd-amend input { color: inherit; padding: 9px; background: transparent; border: 1px solid currentColor; border-radius: 8px; }
.fd-amend dialog div { display: flex; justify-content: space-between; margin-top: 12px; }
.fd-amend dialog button { padding: 10px 15px; border: 1px solid currentColor; border-radius: 8px; }
</style>
