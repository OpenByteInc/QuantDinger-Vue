<template>
  <section class="recent-fills" :aria-busy="loading">
    <div class="sources">
      <select v-model="selected" :aria-label="tr('account')">
        <option v-for="a in accounts" :key="a.id" :value="a.id">{{ accountLabel(a) }}</option>
      </select>
      <button type="button" :disabled="loading" @click="read">{{ tr(loading?'loading':status==='failed'?'retryPage':'refresh') }}</button>
      <metric-hint :label="tr('fills')" :text="tr('fillsNote')" />
    </div>
    <p v-if="restricted">{{ tr('fillRestricted') }}</p>
    <p v-if="!loading && status!=='ok'" class="warn" role="status">{{ tr(status==='unsupported'?'fillUnsupported':status==='partial'?'fillPartial':'fillFailed') }}</p>
    <p v-else-if="!loading && !items.length" role="status">{{ tr('fillNone') }}</p>
    <div v-if="items.length" class="fill-row columns" aria-hidden="true">
      <span>{{ tr('asset') }}</span><span>{{ tr('date') }}</span><span>{{ tr('quantity') }}</span><span>{{ tr('fillPrice') }}</span>
    </div>
    <PagedRows
      v-if="items.length"
      :key="sequence"
      v-slot="{ items: page }"
      :rows="items"
      :tr="tr"
      :size="10">
      <article v-for="(item,i) in page" :key="i" class="fill-row">
        <div>
          <b>{{ item.symbol }}</b>
          <span class="direction" :class="item.side">{{ tr(item.side==='buy'?'fillBuy':'fillSell') }}</span>
          <small v-if="item.product!=='broker'">{{ tr(item.product==='spot'?'spot':'contracts') }}</small>
        </div>
        <time>{{ stamp(item.time) }}</time>
        <div><small>{{ tr('quantity') }}</small><b>{{ fmt(item.quantity,8) }} {{ item.contracts ? tr('fillLots') : '' }}</b></div>
        <div><small>{{ tr('fillPrice') }}</small><b>{{ fmt(item.price,8) }} {{ item.currency }}</b></div>
      </article>
    </PagedRows>
  </section>
</template>

<script>
import MetricHint from './MetricHint.vue'
import PagedRows from './PagedRows.vue'
import { queryFills } from './platform'

export default {
  name: 'RecentFills',
  components: { PagedRows, MetricHint },
  props: {
    accounts: { type: Array, required: true },
    scope: { type: String, required: true },
    tr: { type: Function, required: true },
    fmt: { type: Function, required: true },
    accountLabel: { type: Function, required: true },
    locale: { type: String, required: true }
  },
  data () {
    return { selected: this.accounts[0].id, sequence: 0, items: [], status: '', loading: false, restricted: false }
  },
  watch: {
    selected () { this.read() },
    accounts (rows) {
      if (rows.length && !rows.some(a => a.id === this.selected)) this.selected = rows[0].id
    }
  },
  created () { this.read() },
  methods: {
    stamp (value) {
      if (!value) return '—'
      if (!/(Z|[+-]\d\d:\d\d)$/.test(value)) return value.replace('T', ' ') + ' · ' + this.tr('fillTime')
      return new Date(value).toLocaleString(this.locale)
    },
    async read () {
      const token = ++this.sequence
      this.items = []
      this.loading = true
      this.restricted = false
      try {
        const result = await queryFills(this.scope, this.selected)
        if (token !== this.sequence) return
        if (result?.code !== 1 || !Array.isArray(result.data?.items)) throw new Error('fills')
        this.items = result.data.items
        this.status = result.data.status
        this.restricted = !!result.data.restricted
      } catch {
        if (token === this.sequence) this.status = 'failed'
      } finally {
        if (token === this.sequence) this.loading = false
      }
    }
  }
}
</script>

<style scoped>
.sources {display:flex;gap:8px;align-items:center;margin-bottom:12px}
.sources select,.sources>button {
  min-width:0;min-height:34px;padding:5px 10px;border-radius:var(--qd-radius-sm,6px);
  background:var(--sheet);color:var(--ink);font:inherit;border:1px solid var(--edge);cursor:pointer
}
.sources select {width:min(290px,100%);text-overflow:ellipsis}
.sources option {color:var(--ink);background:var(--sheet)}
.sources>button {flex-shrink:0}
.sources>button:disabled {opacity:.65;cursor:wait}
.sources>button:enabled:hover,.sources select:hover {border-color:var(--brand)}
.sources :focus-visible {outline:2px solid var(--action);outline-offset:2px}
p {margin:8px 0;line-height:1.5;color:var(--sub);font-size:13px}
.warn {color:color-mix(in srgb,#dc9109 55%,var(--ink))}
.fill-row {
  display:grid;grid-template-columns:1.5fr 1.25fr 1fr 1fr;gap:12px;align-items:center;
  font-variant-numeric:tabular-nums;border-top:1px solid var(--edge);padding:12px 0;overflow-wrap:anywhere
}
.fill-row>* {min-width:0}
.fill-row>:nth-child(n+3) {text-align:end}
.fill-row small,.fill-row time,.columns {font-size:12px;color:var(--sub)}
.fill-row small {display:none}
.fill-row>div:first-child small,.direction {display:inline-block;margin-inline-start:8px}
.direction {font-size:12px;border-radius:5px;padding:2px 6px;color:var(--side);background:color-mix(in srgb,var(--side) 9%,transparent)}
.direction.buy {--side:var(--green)}
.direction.sell {--side:var(--red)}
.columns {border:0;padding:6px 0 10px}
@media (max-width:700px) {
  .sources select,.sources>button {min-height:40px}
  .fill-row {grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 10px}
  .fill-row>div:first-child,.fill-row time {grid-column:1/-1}
  .fill-row>:nth-child(3) {text-align:start}
  .fill-row small {display:block;margin:3px 0}
  .columns {display:none}
}
</style>
