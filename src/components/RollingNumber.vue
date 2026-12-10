<template>
  <span class="rolling-number" :aria-label="text">
    <span
      v-for="(cell, index) in cells"
      :key="index"
      class="rolling-number__cell"
      :class="{ 'rolling-number__digit': /[0-9]/.test(cell.character) }"
      aria-hidden="true"
    >
      <span :key="cell.key" class="rolling-number__pair" :class="{ 'is-up': cell.direction > 0, 'is-down': cell.direction < 0 }">
        <span v-if="cell.direction" class="rolling-number__old">{{ cell.previous }}</span>
        <span class="rolling-number__current">{{ cell.character }}</span>
      </span>
    </span>
  </span>
</template>

<script>
import { numberCells } from '@/utils/rollingNumber.mjs'

export default {
  name: 'RollingNumber',
  props: {
    text: { type: String, required: true },
    value: { type: Number, default: null },
    contextKey: { type: String, default: '' }
  },
  data: () => ({ cells: [], previousText: '', previousValue: null, previousContext: '', revision: 0 }),
  computed: {
    snapshot () { return [this.text, this.value, this.contextKey] }
  },
  watch: {
    snapshot: {
      immediate: true,
      handler () {
        const animate = this.previousContext === this.contextKey && !document.hidden
        this.revision += 1
        this.cells = numberCells(this.text, this.previousText, this.value, this.previousValue, animate).map((cell, index) => {
          const previous = this.cells[index]
          return animate && previous?.character === cell.character ? previous : { ...cell, key: this.revision }
        })
        this.previousText = this.text
        this.previousValue = this.value
        this.previousContext = this.contextKey
      }
    }
  }
}
</script>

<style scoped>
.rolling-number { display: inline-flex; align-items: baseline; vertical-align: bottom; white-space: nowrap; font-variant-numeric: tabular-nums; line-height: 1.15; }
.rolling-number__cell { display: inline-block; position: relative; overflow: hidden; height: 1.15em; }
.rolling-number__digit { width: 1ch; text-align: center; }
.rolling-number__pair, .rolling-number__current { display: block; }
.rolling-number__old { position: absolute; inset: 0; }
.is-up { --roll-from: 100%; --roll-to: -100%; }
.is-down { --roll-from: -100%; --roll-to: 100%; }
.is-up .rolling-number__current, .is-down .rolling-number__current { animation: roll-in 220ms cubic-bezier(.2,.7,.2,1) both; }
.is-up .rolling-number__old, .is-down .rolling-number__old { animation: roll-out 220ms cubic-bezier(.2,.7,.2,1) both; }
@keyframes roll-in { from { transform: translateY(var(--roll-from)); opacity: .25; } to { transform: translateY(0); opacity: 1; } }
@keyframes roll-out { from { transform: translateY(0); opacity: 1; } to { transform: translateY(var(--roll-to)); opacity: 0; } }
@media (prefers-reduced-motion: reduce) {
  .rolling-number__current { animation: none !important; }
  .rolling-number__old { display: none; }
}
</style>
