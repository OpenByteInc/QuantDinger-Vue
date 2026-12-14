<template>
  <div class="distribution">
    <div class="ring" :style="{ '--tint': items[0].color, '--arcs': gradient }">
      <div class="center" :style="{ '--tint': (selected || items[0]).color }">
        <strong v-if="selected" class="share" :class="{ compact: pct(selected.weight).length > 7 }">{{ pct(selected.weight) }}</strong>
        <strong v-else>{{ items.length }}</strong>
        <span>{{ selected ? selected.name : groupLabel }}</span>
      </div>
    </div>
    <div class="legend" @keydown.esc="active = null">
      <button
        v-for="item in items"
        :key="item.name"
        :style="{ '--color': item.color, '--light': item.light }"
        :aria-pressed="active === item.name"
        type="button"
        @click="active = active === item.name ? null : item.name">
        <i aria-hidden="true"></i>
        <span>{{ item.name }}</span>
        <b>{{ pct(item.weight) }}</b>
      </button>
    </div>
  </div>
</template>

<script>
export default {
  name: 'AllocationRing',
  props: {
    items: { type: Array, required: true },
    groupLabel: { type: String, required: true },
    pct: { type: Function, required: true }
  },
  data () { return { active: null } },
  computed: {
    selected () { return this.items.find(item => item.name === this.active) },
    gradient () { return 'conic-gradient(' + this.items.map(item => item.arc).join(',') + ')' }
  }
}
</script>

<style scoped>
.distribution {
  display:flex;
  align-items:center;
  gap:clamp(14px,4vw,26px);
  min-height:210px;
  padding-block:10px 4px;
  font-variant-numeric:tabular-nums;
}
.ring {
  position:relative;
  display:grid;
  place-items:center;
  width:38%;
  max-width:172px;
  flex:none;
  aspect-ratio:1;
  container-type:inline-size;
  border-radius:50%;
  background:var(--sheet);
}
.ring::before {
  content:'';
  position:absolute;
  inset:0;
  border-radius:inherit;
  background:linear-gradient(145deg,#ffffff24,transparent 45%,#0434ac14),var(--arcs);
  box-shadow:0 5px 14px color-mix(in srgb,var(--tint) 14%,transparent);
}
.center {
  position:relative;
  display:flex;
  flex-direction:column;
  justify-content:center;
  align-items:center;
  background:radial-gradient(circle,color-mix(in srgb,var(--tint) 7%,var(--sheet)),var(--sheet) 75%);
  border-radius:inherit;
  width:70%;
  aspect-ratio:1;
  gap:3px;
  color:var(--ink);
  box-shadow:0 0 0 1px color-mix(in srgb,var(--sheet) 22%,transparent);
}
.center strong {font-size:26px;font-size:20cqw;line-height:1.1;letter-spacing:-.04em;font-weight:650;color:inherit}
.center .share {font-size:16px;font-size:12.5cqw}
.center .compact {font-size:10cqw}
.center span {max-width:88%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:12px;font-size:clamp(10px,9cqw,13px);color:var(--sub);line-height:1.35}
.legend {flex:1;min-width:0;max-height:212px;overflow:auto;scrollbar-width:thin}
.legend button {
  display:grid;
  grid-template-columns:auto 1fr auto;
  align-items:center;
  gap:9px;
  width:100%;
  min-height:40px;
  padding:6px 8px;
  border:0;
  border-radius:10px;
  background:none;
  font:inherit;
  font-size:13px;
  color:var(--ink);
  text-align:start;
  cursor:pointer;
}
.legend i {width:10px;height:10px;border-radius:50%;background:linear-gradient(145deg,var(--light),var(--color) 80%)}
.legend span {overflow-wrap:anywhere}
.legend b {font-weight:600;white-space:nowrap}
.legend button:focus-visible {outline:2px solid var(--action);outline-offset:-2px}
@media (hover:hover) {
  .legend button:hover {background:var(--ground)}
}
.legend button[aria-pressed=true] {background:color-mix(in srgb,var(--color) 10%,var(--sheet))}
.legend button[aria-pressed=true] i {box-shadow:0 0 0 3px color-mix(in srgb,var(--color) 18%,transparent)}
@media (max-width:360px) {
  .distribution {gap:10px}
  .legend button {font-size:12px;gap:6px;padding-inline:3px}
}
</style>
