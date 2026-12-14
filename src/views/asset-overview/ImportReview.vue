<template>
  <div class="batch">
    <label v-if="picture && !rows.length" class="drop" @dragover.prevent @drop.prevent="drop">
      <span>{{ image ? image.name : tr('uploadShot') }}</span>
      <small>PNG / JPEG · ≤ 15 MB</small>
      <input type="file" accept="image/jpeg,image/png" @change="$emit('file', $event)" />
    </label>
    <template v-if="image">
      <p>{{ tr('maskHint') }}</p>
      <label class="approve"><input type="checkbox" :checked="consent" @change="$emit('approve', $event.target.checked)" />{{ tr('consent') }}</label>
      <button type="button" class="read" :disabled="!consent || busy" @click="$emit('read')">{{ tr(busy ? 'readingShot' : 'screenshot') }}</button>
    </template>
    <div v-if="!picture && !rows.length" class="sheet">
      <label>{{ tr('upload') }}<input type="file" accept=".csv,.xlsx" @change="$emit('file', $event)" /></label>
      <p>{{ tr('format') }}</p>
    </div>
    <template v-if="rows.length">
      <b>{{ tr('review') }} · {{ rows.length }}</b>
      <p v-if="picture">{{ tr('verifyShot') }}</p>
      <p v-if="!picture">{{ tr('priceTip') }}</p>
      <article v-for="(r,i) in rows" :key="i">
        <div class="item">
          <b>{{ i+1 }}<template v-if="!picture"> · {{ r.symbol || '—' }}</template></b>
          <select v-if="picture" :value="r.market || ''" required :aria-label="tr('market')" @change="edit(i,'market',$event)">
            <option disabled value="">{{ tr('market') }}</option>
            <option v-for="market in options('market')" :key="market" :value="market">{{ tr(market) }}</option>
          </select>
          <select v-if="picture" :value="r.side" :aria-label="tr('side')" @change="edit(i,'side',$event)">
            <option v-for="side in choices.side" :key="side" :value="side">{{ tr(side) }}</option>
          </select>
          <span v-if="preview[i].issueKey" role="alert">{{ tr(preview[i].issueKey) }}</span>
          <button type="button" :aria-label="tr('delete')+' '+(i+1)" @click="$emit('remove',i)">×</button>
        </div>
        <div class="inputs" :class="{ shot: picture }">
          <label v-for="k in fields(r)" :key="k">
            {{ tr(picture && k==='cost'?'buyPrice':k) }}{{ picture && k==='cost' && r.currency ? ' · '+r.currency : '' }}
            <select v-if="choices[k]" :value="r[k] || ''" required @change="edit(i,k,$event)">
              <option disabled value="">—</option>
              <option v-for="option in options(k)" :key="option" :value="option">{{ k==='currency' ? option : tr(option) }}</option>
            </select>
            <input v-else :value="r[k]" :inputmode="numeric.includes(k)?'decimal':'text'" @input="edit(i,k,$event)" />
          </label>
        </div>
      </article>
      <button type="button" class="again" @click="$emit('reset')">{{ tr(picture ? 'uploadShot' : 'upload') }}</button>
    </template>
  </div>
</template>

<script>
import { markets, currencies } from './analytics.mjs'

export default {
  name: 'ImportReview',
  props: {
    tr: { type: Function, required: true },
    rows: { type: Array, required: true },
    preview: { type: Array, required: true },
    image: { type: File, default: null },
    consent: Boolean,
    busy: Boolean,
    picture: Boolean
  },
  emits: ['file', 'approve', 'read', 'remove', 'edit', 'reset'],
  data () {
    return { numeric: ['cost', 'quantity', 'price'], choices: { market: markets, currency: currencies, side: ['long', 'short'] } }
  },
  methods: {
    options (key) {
      return this.picture && key === 'market' ? ['USStock', 'HKStock', 'CNStock', 'Crypto'] : this.choices[key]
    },
    fields (r) {
      const fields = ['market', 'symbol', 'quantity', 'currency', 'cost', 'side']
      if (!this.picture) return [...fields, 'price', 'group', 'sector']
      return ['symbol', 'quantity', 'cost', ...(r.market === 'Crypto' && !r.symbol?.includes('/') ? ['currency'] : [])]
    },
    drop (event) {
      if (!this.busy) this.$emit('file', { target: { files: event.dataTransfer.files } })
    },
    edit (i, key, event) { this.$emit('edit', i, key, event.target.value) }
  }
}
</script>

<style scoped>
.batch {display:grid;gap:10px;min-width:0;overflow-wrap:anywhere;color:var(--ink);line-height:1.55}
.drop {position:relative;display:flex;align-items:center;justify-content:center;flex-direction:column;border:1px dashed var(--brand);background:var(--wash);color:var(--action);min-height:94px;padding:12px;border-radius:9px;font-size:15px;font-weight:600}
.drop:focus-within {outline:2px solid var(--action);outline-offset:2px}
.drop input {position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}
small,p {font-size:13px;color:var(--sub);margin:0;font-weight:400}
.sheet input {display:block;margin:6px 0}
.approve,.item {display:flex;align-items:center;gap:8px;cursor:pointer}
.approve input {flex-shrink:0;width:17px;height:17px}
button {background:none;border:0;color:var(--action);cursor:pointer;font:inherit;min-height:38px}
.read {background:var(--brand);color:var(--qd-on-primary,#fff);border-radius:7px}
.read:disabled {opacity:.5;cursor:default}
article {background:var(--ground);border-radius:8px;padding:0 12px 12px}
.item {flex-wrap:wrap;min-height:44px}
.item span {color:var(--red);font-size:12px}
.item select {color:var(--action);background:var(--sheet);font:inherit;border:1px solid var(--edge);border-radius:6px;min-height:32px}
.item button {margin-inline-start:auto;font-size:22px;width:38px;flex-shrink:0}
.inputs {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 12px}
.shot label:first-child {grid-column:1/-1}
.item select {max-width:45%}
@media(min-width:560px){.shot {grid-template-columns:1fr .8fr 1.2fr}.shot label:first-child {grid-column:auto}}
.inputs label {display:grid;gap:4px;font-size:13px;color:var(--sub);min-width:0}
.inputs input,.inputs select,.sheet input {color:var(--ink);border:1px solid var(--edge);border-radius:6px;padding:6px 8px;width:100%;min-width:0;min-height:38px;background:var(--sheet);font-size:14px}
@media(max-width:520px){.inputs input,.inputs select {font-size:16px}.inputs {gap:8px}}
</style>
