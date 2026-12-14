<template>
  <div class="paged-rows" :aria-busy="busy">
    <div v-if="failed" class="page-status" role="alert">
      {{ tr('journalFailed') }}
      <button type="button" @click="load(requested)">{{ tr('retryPage') }}</button>
    </div>
    <div v-else-if="busy && !events.length" class="page-status" role="status">{{ tr('loading') }}</div>
    <slot v-if="!remote || ready" :items="items" />
    <div v-if="page>1 || hasNext" class="page-controls">
      <button type="button" :disabled="busy || page===1" @click="turn(page-1)">{{ tr('prevPage') }}</button>
      <span aria-live="polite">{{ tr('pageNumber',{page}) }}<template v-if="!remote"> / {{ count }}</template></span>
      <button type="button" :disabled="busy || !hasNext" @click="turn(page+1)">{{ tr('nextPage') }}</button>
    </div>
  </div>
</template>

<script>
import { queryJournal } from './platform'
import { sectionPage } from './pagination.mjs'

export default {
  name: 'PagedRows',
  props: {
    rows: { type: Array, default: () => [] },
    grouped: Boolean,
    size: { type: Number, default: 20 },
    scope: { type: String, default: '' },
    tr: { type: Function, required: true }
  },
  data () {
    return { current: 1, cursors: [null], events: [], ready: false, failed: false, busy: false, requested: 1 }
  },
  computed: {
    remote () { return !!this.scope },
    count () {
      const n = this.grouped ? this.rows.reduce((total, s) => total + s.rows.length, 0) : this.rows.length
      return Math.max(1, Math.ceil(n / this.size))
    },
    page () { return this.remote ? this.current : Math.min(this.current, this.count) },
    hasNext () { return this.remote ? !!this.cursors[this.page] : this.page < this.count },
    items () {
      if (this.remote) return this.events
      const start = (this.page - 1) * this.size
      return this.grouped ? sectionPage(this.rows, start, this.size) : this.rows.slice(start, start + this.size)
    }
  },
  watch: {
    count () { if (!this.remote) this.current = this.page }
  },
  created () { if (this.remote) this.load(1) },
  methods: {
    turn (page) {
      if (this.remote) return this.load(page)
      this.current = page
      this.reveal()
    },
    reveal () {
      this.$nextTick(() => {
        const el = this.$el
        if (el && el.isConnected && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' })
      })
    },
    async load (page) {
      if (this.busy) return
      this.requested = page
      this.busy = true
      this.failed = false
      try {
        const response = await queryJournal(this.scope, this.cursors[page - 1])
        if (response?.code !== 1 || !Array.isArray(response.data?.events)) throw new Error('Invalid journal page')
        this.cursors = [...this.cursors.slice(0, page), response.data.nextCursor]
        this.events = response.data.events
        this.current = page
        if (this.ready) this.reveal()
        this.ready = true
      } catch {
        this.failed = true
      } finally {
        this.busy = false
      }
    }
  }
}
</script>

<style scoped>
.paged-rows {min-width:0;scroll-margin-top:12px}
.page-controls,.page-status {display:flex;align-items:center;justify-content:center;gap:14px;font-size:13px;color:var(--sub);padding:14px 0 2px;flex-wrap:wrap}
.page-controls {border-top:1px solid var(--edge);font-variant-numeric:tabular-nums}
button {background:var(--sheet);color:var(--action);font:inherit;font-weight:500;min-height:34px;border:1px solid var(--edge);border-radius:8px;padding:6px 14px;cursor:pointer}
button:disabled {color:var(--sub);opacity:.5;cursor:default}
button:enabled:hover {border-color:var(--brand);background:var(--wash)}
</style>
