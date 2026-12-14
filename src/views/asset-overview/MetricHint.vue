<template>
  <span class="metric-hint" @mouseenter="show" @mouseleave="hover=false" @keydown.esc.stop="dismiss">
    <button
      ref="trigger"
      type="button"
      :class="{ caution }"
      :aria-label="label + ' · ' + text"
      :aria-expanded="visible"
      @click.stop="toggle"
      @blur="dismiss">!</button>
    <span v-if="visible" role="tooltip" :style="placement">{{ text }}</span>
  </span>
</template>

<script>
export default {
  name: 'MetricHint',
  props: {
    label: { type: String, required: true },
    text: { type: String, required: true },
    caution: Boolean
  },
  data () { return { pinned: false, hover: false, placement: {} } },
  computed: { visible () { return this.pinned || this.hover } },
  mounted () {
    window.addEventListener('scroll', this.dismiss, true)
    window.addEventListener('resize', this.dismiss)
    document.addEventListener('pointerdown', this.outside)
  },
  beforeDestroy () { this.cleanup() },
  beforeUnmount () { this.cleanup() },
  methods: {
    cleanup () {
      window.removeEventListener('scroll', this.dismiss, true)
      window.removeEventListener('resize', this.dismiss)
      document.removeEventListener('pointerdown', this.outside)
    },
    outside (event) { if (!this.$el.contains(event.target)) this.dismiss() },
    dismiss () { this.hover = false; this.pinned = false },
    toggle () {
      if (this.pinned) return this.dismiss()
      this.pinned = true
      this.place()
    },
    show () {
      if (window.matchMedia('(hover:hover)').matches) {
        this.hover = true
        this.place()
      }
    },
    place () {
      const box = this.$refs.trigger.getBoundingClientRect()
      const left = Math.max(12, Math.min(window.innerWidth - 292, box.left - 28))
      const below = box.top < window.innerHeight / 2
      this.placement = { left: left + 'px', [below ? 'top' : 'bottom']: (below ? box.bottom + 4 : window.innerHeight - box.top + 4) + 'px' }
    }
  }
}
</script>

<style scoped>
.metric-hint { display:inline-flex; vertical-align:middle; position:relative; font-weight:500 }
.metric-hint button { display:grid; place-items:center; min-height:24px; width:24px; padding:0; border:none; background:none; color:var(--sub); font-size:11px; line-height:1; font-weight:700 }
.metric-hint button::before { content:""; position:absolute; width:14px; height:14px; border:1px solid currentColor; border-radius:50% }
.metric-hint button.caution { color:color-mix(in srgb,#dc9109 78%,var(--ink)) }
.metric-hint button:hover { color:var(--action) }
.metric-hint [role=tooltip] { position:fixed; z-index:3001; width:min(280px,calc(100vw - 24px)); max-height:40vh; overflow:auto; text-align:start; white-space:pre-line; overflow-wrap:anywhere; padding:10px 13px; border-radius:7px; color:var(--ink); background:var(--sheet); border:1px solid var(--edge); box-shadow:0 4px 18px #0002; font-size:13px; line-height:1.65 }
@media (pointer:coarse) { .metric-hint button {width:32px;min-height:32px} }
</style>
