<template>
  <div ref="layout" class="qd-dinger-layout" :class="{ 'qd-dinger-layout--enabled': enabled }" :style="{ '--dinger-ratio': ratio + '%' }">
    <div class="qd-dinger-standard"><slot /></div>
    <template v-if="enabled">
      <div
        class="qd-dinger-divider"
        role="separator"
        tabindex="0"
        aria-orientation="horizontal"
        :aria-label="$t('dinger.resize')"
        :aria-valuenow="ratio"
        :aria-valuemin="30"
        :aria-valuemax="70"
        @pointerdown="startResize"
        @pointermove="moveResize"
        @pointerup="endResize"
        @pointercancel="endResize"
        @keydown.up.stop.prevent="ratio = Math.max(30, ratio - 5)"
        @keydown.down.stop.prevent="ratio = Math.min(70, ratio + 5)"
        @keydown.home.stop.prevent="ratio = 50"
        @dblclick="ratio = 50"
      ><span /></div>
      <dinger-pane :chart="chart" :theme="theme" :context="context" :loading="loading" />
    </template>
  </div>
</template>

<script>
export default {
  name: 'DingerChartLayout',
  components: { DingerPane: () => import('./DingerPane.vue') },
  props: {
    enabled: Boolean,
    chart: { type: Object, default: null },
    theme: { type: String, default: 'light' },
    context: { type: Object, required: true },
    loading: Boolean
  },
  data: () => ({ ratio: 50, resizing: false }),
  methods: {
    startResize (event) {
      if (event.button !== 0) return
      this.resizing = true
      event.currentTarget.setPointerCapture(event.pointerId)
      event.preventDefault()
    },
    moveResize (event) {
      if (!this.resizing) return
      const rect = this.$refs.layout.getBoundingClientRect()
      this.ratio = Math.max(30, Math.min(70, Math.round((event.clientY - rect.top) / rect.height * 100)))
    },
    endResize (event) {
      this.resizing = false
      if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }
}
</script>

<style scoped>
.qd-dinger-layout { flex: 1; min-height: 0; min-width: 0; display: flex; flex-direction: column; overflow: hidden; }
.qd-dinger-standard { flex: 1; min-height: 0; min-width: 0; position: relative; display: flex; flex-direction: column; overflow: hidden; }
.qd-dinger-layout--enabled .qd-dinger-standard { flex: 0 0 var(--dinger-ratio); }
.qd-dinger-layout--enabled ::v-deep .kline-chart-container { height: 100% !important; min-height: 0 !important; max-height: 100% !important; }
.qd-dinger-divider { height: 7px; flex: 0 0 7px; cursor: row-resize; touch-action: none; display: flex; align-items: center; justify-content: center; background: var(--border-color, #33333333); z-index: 3; }
.qd-dinger-divider span { width: 36px; height: 2px; background: #808896; border-radius: 2px; }
.qd-dinger-divider:hover, .qd-dinger-divider:focus-visible { background: var(--primary-color, #1890ff); outline-offset: -2px; }
</style>
