<template>
  <div class="review-list" :class="{ 'review-public': published }">
    <div v-if="!credits" class="review-controls">
      <label class="review-search">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
        <input
          v-model="query"
          type="search"
          maxlength="100"
          :placeholder="placeholder"
          :aria-label="placeholder"
          @keydown.enter.prevent="request(1)"
        >
      </label>
      <div class="review-options" role="group" :aria-label="$t('runTools.planHistory')">
        <button
          v-for="option in options"
          :key="option || 'all'"
          type="button"
          :aria-pressed="option === kind ? 'true' : 'false'"
          @click="filter(option)"
        >{{ label(option) }}</button>
      </div>
    </div>
    <nav v-if="count && !published" class="review-pager" :aria-label="credits ? $t('runTools.creditHistory') : $t('runTools.planHistory')">
      <span role="status">{{ $t('runTools.historyRange', { start: start + 1, end: start + visible.length, total: count }) }}</span>
      <div class="review-navigation">
        <button type="button" :aria-label="$t('runTools.prevPage')" :disabled="busy || current <= 1" @click="request(current - 1)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>
        </button>
        <bdi dir="ltr">{{ current }} / {{ pages }}</bdi>
        <button type="button" :aria-label="$t('runTools.nextPage')" :disabled="busy || current >= pages" @click="request(current + 1)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
        </button>
      </div>
    </nav>
    <p v-if="error" role="alert" class="review-message">{{ $t('runTools.error') }}</p>
    <p v-else-if="!visible.length" role="status" class="review-message">
      {{ busy ? $t('runTools.loading') : kind || query.trim() ? $t('runTools.historyNoMatch') : $t('runTools.empty') }}
    </p>
    <slot v-else-if="credits" name="charges"/>
    <template v-else>
      <article v-for="entry in visible" :key="rowKey(entry)" class="review-entry">
        <button type="button" class="review-toggle" :aria-expanded="isOpen(entry) ? 'true' : 'false'" @click="toggle(entry)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
          <slot name="summary" :entry="entry"/>
        </button>
        <div v-if="isOpen(entry)" class="review-body"><slot name="details" :entry="entry"/></div>
      </article>
    </template>
    <RecordPager
      v-if="published"
      :current="current"
      :total="count"
      :page-size="pageSize"
      :label="$t('runTools.decisions')"
      @change="turnPage"/>
  </div>
</template>

<script>
import RecordPager from './RecordPager.vue'

export default {
  name: 'HistoryList',
  components: { RecordPager },
  props: {
    names: { type: Object, default: () => ({}) },
    rows: { type: Array, required: true },
    published: Boolean,
    credits: Boolean,
    busy: Boolean,
    error: Boolean,
    page: { type: Number, default: 1 },
    pageSize: { type: Number, default: 10 },
    total: { type: Number, default: 0 }
  },
  data () {
    return { query: '', kind: '', localPage: 1, opened: null }
  },
  computed: {
    placeholder () { return this.published ? this.$t('runTools.publicSearch') : this.$t('runTools.historySearch') },
    options () {
      const actions = ['', 'rebalance', 'hold', 'exit']
      return this.published ? [...actions, ...['failed', 'discarded'].filter(key => this.rows.some(row => row.action === key))] : [...actions, 'learning', 'failed', 'discarded']
    },
    matches () {
      if (!this.published) return this.rows
      const text = this.query.trim().toLowerCase()
      return this.rows.filter(entry => {
        if (this.kind && this.kind !== entry.action) return false
        if (!text) return true
        const trigger = entry.trigger === 'retry' ? 'retryReview' : entry.trigger
        const fields = [this.label(entry.action), this.label(trigger), entry.factor && this.label(entry.factor),
          ...entry.changes.map(change => change.symbol)]
        const details = entry.analysis
        if (details) {
          fields.push(details.outlook, details.lesson, ...details.reasons.flat(),
            ...details.orders.map(order => order.symbol), ...details.watch.map(pair => pair[0]),
            ...details.levels.map(pair => pair[0]))
        }
        return fields.some(value => typeof value === 'string' && (value.toLowerCase().includes(text) ||
          (typeof this.names?.[value] === 'string' && this.names[value].toLowerCase().includes(text))))
      })
    },
    count () { return this.published ? this.matches.length : this.total },
    pages () { return Math.ceil(this.count / this.pageSize) },
    current () { return this.published ? Math.min(this.localPage, this.pages || 1) : this.page },
    start () { return (this.current - 1) * this.pageSize },
    visible () { return this.published ? this.matches.slice(this.start, this.start + this.pageSize) : this.rows }
  },
  watch: {
    query () { this.request(1, true) }
  },
  methods: {
    turnPage (page) {
      this.request(page)
      this.$nextTick(() => this.$el.scrollIntoView({ block: 'start' }))
    },
    label (key) {
      if (key === 'learning') return this.$t('runTools.learning')
      if (key === 'failed') return this.$t('runTools.planFailed')
      if (key === 'discarded') return this.$t('runTools.expiredPlan')
      return key ? this.$t('runTools.' + key) : this.$t('runTools.historyAll')
    },
    filter (value) {
      if (value === this.kind) return
      this.kind = value
      this.request(1)
    },
    request (page, typing = false) {
      this.opened = null
      if (this.published) this.localPage = page
      else this.$emit('request', { page, query: this.query.trim(), action: this.kind, typing })
    },
    rowKey (entry) { return (entry.ref || '') + entry.at },
    isOpen (entry) {
      if (this.opened === null) return this.current === 1 && this.visible[0] === entry
      return this.opened.includes(this.rowKey(entry))
    },
    toggle (entry) {
      const keys = this.visible.filter(row => this.isOpen(row)).map(row => this.rowKey(row))
      const key = this.rowKey(entry)
      this.opened = keys.includes(key) ? keys.filter(value => value !== key) : [...keys, key]
    }
  }
}
</script>

<style scoped>
.review-list {
  --hairline: var(--rule, var(--line));
  --ink: var(--heading, var(--text, var(--v2-text)));
  font-size: 14px;
  font-variant-numeric: tabular-nums;
  min-width: 0;
}
.review-list svg { width: 17px; height: 17px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.review-controls, .review-options, .review-search, .review-pager, .review-navigation { display: flex; align-items: center; gap: 10px; }
.review-controls { flex-wrap: wrap; margin-block: 14px 8px; }
.review-search { flex: 1 1 250px; min-width: 0; padding-inline: 11px; border: 1px solid var(--hairline); border-radius: 9px; color: var(--muted); margin: 0; }
.review-search:focus-within { border-color: var(--ink); }
.review-search input { min-width: 0; width: 100%; margin: 0; height: 36px; padding: 0; font: inherit; outline: none; border: 0; background: transparent; color: var(--ink); }
.review-search input::placeholder { color: var(--muted); }
.review-options { flex-wrap: wrap; gap: 4px; }
.review-list button { display: inline-flex; justify-content: center; align-items: center; cursor: pointer; color: var(--muted); background: transparent; border: 1px solid transparent; border-radius: 8px; font: inherit; font-size: 13px; line-height: 1.45; padding: 6px 10px; min-height: 34px; }
.review-list button:focus-visible { outline: 2px solid currentColor; outline-offset: 1px; }
.review-list button:hover:not(:disabled), .review-options button[aria-pressed="true"] { background: var(--chip); color: var(--ink); }
.review-options button[aria-pressed="true"] { font-weight: 600; border-color: var(--hairline); }
.review-pager { justify-content: space-between; flex-wrap: wrap; font-size: 13px; color: var(--muted); padding-block: 6px 12px; }
.review-navigation { color: var(--ink); font-weight: 500; }
.review-navigation button { border-color: var(--hairline); width: 34px; padding: 0; color: inherit; }
.review-navigation button:disabled { cursor: default; opacity: .4; }
[dir="rtl"] .review-navigation svg { transform: scaleX(-1); }
.review-entry, .review-message { border-top: 1px solid var(--hairline); }
.review-message { color: var(--muted); padding: 28px 0; margin: 0; text-align: center; }
.review-list .review-toggle { width: 100%; justify-content: flex-start; text-align: start; padding: 14px 4px; gap: 10px; font-size: 14px; color: var(--ink); }
.review-toggle svg { color: var(--muted); }
.review-toggle[aria-expanded="true"] svg { transform: rotate(180deg); }
.review-body { padding-inline: 31px 6px; padding-bottom: 18px; line-height: 1.7; overflow-wrap: anywhere; }
.review-public { scroll-margin-block-start: 20px; }
.review-public .review-controls { margin: 18px 0; justify-content: space-between; }
.review-public .review-search { max-width: 440px; background: var(--page); }
.review-public .review-options { gap: 2px; }
.review-public .review-options button[aria-pressed="true"] { color: var(--panel); background: var(--text); border-color: var(--text); }
.review-public .review-toggle { padding-block: 17px; font-size: 15px; }
.review-public .review-body { padding-bottom: 20px; }
@media (max-width: 640px) {
  .review-public .review-search { max-width: none; }
  .review-public .review-options { width: 100%; flex-wrap: nowrap; overflow-x: auto; }
  .review-public .review-options button { flex: none; }
  .review-public .review-controls { margin-block: 12px; }
  .review-options { gap: 2px; }
  .review-list button { padding-inline: 8px; min-height: 40px; }
  .review-search input { height: 40px; font-size: 16px; }
  .review-navigation button { width: 40px; }
  .review-list .review-toggle { padding-inline: 0; }
  .review-body { padding-inline: 0; }
}
</style>
