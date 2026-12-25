<template>
  <nav v-if="total" class="record-pager" :aria-label="label">
    <span role="status">{{ $t('runTools.historyRange', { start, end, total }) }}</span>
    <div v-if="pages > 1" class="record-nav">
      <button type="button" :disabled="current <= 1" :aria-label="$t('runTools.prevPage')" @click="$emit('change', current - 1)">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>
      </button>
      <template v-for="n in numbers">
        <span v-if="n < 0" :key="'skip' + n" aria-hidden="true">…</span>
        <button v-else :key="n" type="button" :aria-current="n === current ? 'page' : null" @click="n !== current && $emit('change', n)">{{ n }}</button>
      </template>
      <button type="button" :disabled="current >= pages" :aria-label="$t('runTools.nextPage')" @click="$emit('change', current + 1)">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
      </button>
    </div>
  </nav>
</template>

<script>
export default {
  name: 'RecordPager',
  props: {
    label: { type: String, required: true },
    current: { type: Number, required: true },
    total: { type: Number, required: true },
    pageSize: { type: Number, default: 10 }
  },
  computed: {
    pages () { return Math.ceil(this.total / this.pageSize) },
    start () { return (this.current - 1) * this.pageSize + 1 },
    end () { return Math.min(this.current * this.pageSize, this.total) },
    numbers () {
      if (this.pages <= 5) return Array.from({ length: this.pages }, (_, i) => i + 1)
      const mid = Math.max(3, Math.min(this.current, this.pages - 2))
      return [1, mid === 3 ? 2 : -1, mid, mid === this.pages - 2 ? this.pages - 1 : -2, this.pages]
    }
  }
}
</script>

<style scoped>
.record-pager, .record-nav { display: flex; align-items: center; flex-wrap: wrap; }
.record-pager { justify-content: space-between; gap: 8px; padding-block: 12px; color: var(--muted); font-size: 13px; border-top: 1px solid var(--line); }
.record-nav { gap: 4px; color: var(--text); }
.record-nav button { display: grid; place-items: center; min-width: 34px; min-height: 34px; color: inherit; font: inherit; font-weight: 550; padding: 0; cursor: pointer; border: 1px solid transparent; border-radius: 8px; background: transparent; }
.record-nav button[aria-label] { border-color: var(--line); }
.record-nav button:hover:not(:disabled):not([aria-current]) { background: var(--chip); }
.record-nav button[aria-current="page"] { color: var(--panel); background: var(--text); }
.record-nav button:disabled { opacity: .4; cursor: default; }
.record-nav button:focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }
.record-nav svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
[dir="rtl"] .record-nav svg { transform: scaleX(-1); }
@media (max-width: 680px) {
  .record-pager { justify-content: center; }
  .record-pager > span { width: 100%; text-align: center; }
  .record-nav button { min-width: 38px; min-height: 40px; }
}
</style>
