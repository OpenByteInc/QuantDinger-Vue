<template>
  <section class="scenario">
    <div class="controls">
      <h2>{{ tr('scenarioTitle') }}</h2>
      <div class="fields">
        <label>{{ tr('market') }}
          <select v-model="selected">
            <option value="">{{ tr('allMarkets') }}</option>
            <option v-for="k in available" :key="k" :value="k">{{ tr(k) }}</option>
          </select>
        </label>
        <label>{{ tr('shock') }}
          <input v-model.number="shock" type="number" min="-100" max="500" step="any" />
        </label>
      </div>
      <div class="presets">
        <button v-for="value in [-10,-5,5,10]" :key="value" type="button" :aria-pressed="shock===value" @click="shock=value">{{ signed(value) }}%</button>
      </div>
      <p>{{ tr('scenarioNote') }}</p>
    </div>
    <div class="result" aria-live="polite">
      <span>{{ tr('impact') }} · {{ ccy }}</span>
      <strong :class="tint(summary.total)">{{ amount(summary.total) }}</strong>
      <p v-if="invalid">{{ tr('shockRange') }}</p>
      <p v-else-if="!summary.rows.length">{{ tr('noExposure') }}</p>
      <template v-else>
        <ul>
          <li v-for="row in summary.rows" :key="row.market">
            <span>{{ tr(row.market) }}</span>
            <span v-if="!hidden" class="track" aria-hidden="true"><i :class="tint(row.value)" :style="{width:row.width+'%'}"></i></span>
            <b :class="tint(row.value)">{{ amount(row.value) }}</b>
          </li>
        </ul>
        <p>{{ tr('scenarioCoverage', {count:summary.count}) }}<span v-if="incomplete || summary.skipped"> · {{ tr('partialScenario') }}</span></p>
      </template>
    </div>
    <div class="pairs">
      <h2>{{ tr('matrix') }} · {{ tr('lastMonth') }}</h2>
      <template v-if="pairs.rows.length">
        <p>{{ tr('pairGuide') }}</p>
        <div v-for="pair in pairs.rows" :key="pair.left+'|'+pair.right" class="pair">
          <span>{{ symbol(pair.left) }} / {{ symbol(pair.right) }}</span>
          <span>{{ tr(pair.value > 0.3 ? 'together' : pair.value < -0.3 ? 'opposite' : 'weak') }}</span>
          <b>{{ pair.value.toFixed(2) }}</b>
        </div>
      </template>
      <p v-else-if="comparison.length < 2">{{ tr('needPair') }}</p>
      <p v-else-if="pairs.samples < 20">{{ tr('waitingPair', { count:pairs.samples }) }}</p>
      <p v-else>{{ tr('noMovement') }}</p>
    </div>
  </section>
</template>

<script>
import { markets, shockSummary, correlationPairs } from './analytics.mjs'

export default {
  name: 'RiskScenario',
  props: {
    positions: { type: Array, required: true },
    comparison: { type: Array, required: true },
    history: { type: Array, required: true },
    paper: Boolean,
    hidden: Boolean,
    incomplete: Boolean,
    ccy: { type: String, required: true },
    tr: { type: Function, required: true },
    money: { type: Function, required: true },
    tint: { type: Function, required: true }
  },
  data () { return { selected: '', shock: -10 } },
  computed: {
    available () { return markets.filter(k => k !== 'Cash' && this.positions.some(r => r.market === k && !!r.paper === this.paper)) },
    invalid () { return !Number.isFinite(this.shock) || this.shock < -100 || this.shock > 500 },
    summary () { return shockSummary(this.positions, this.paper, this.selected, this.shock) },
    pairs () { return correlationPairs(this.history, this.comparison) }
  },
  watch: {
    available (value) { if (!value.includes(this.selected)) this.selected = '' }
  },
  methods: {
    signed (value) { return value > 0 ? '+' + value : value },
    symbol (name) {
      const i = name.indexOf(':')
      return name.slice(i + 1) + ' · ' + this.tr(name.slice(0, i))
    },
    amount (value) {
      const text = this.money(value)
      return !this.hidden && text !== '—' && value > 0 ? '+' + text : text
    }
  }
}
</script>

<style scoped>
.scenario {display:grid;grid-template-columns:minmax(260px,2fr) minmax(300px,3fr);gap:20px 32px;color:var(--ink);font-size:14px}
.scenario h2 {margin:0;font-size:16px;color:var(--ink);line-height:1.45;font-weight:600}
.fields {display:grid;grid-template-columns:1.4fr 1fr;gap:12px;margin:16px 0 10px}
label,.result>span,p {font-size:13px;color:var(--sub);line-height:1.55;min-width:0}
input,select,button {display:block;box-sizing:border-box;min-width:0;width:100%;padding:0 10px;border:1px solid var(--edge);border-radius:7px;background:var(--sheet);color:var(--ink);font:inherit;min-height:38px;margin-top:5px}
button,select {cursor:pointer}
.presets {display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
button {font-size:13px;min-height:34px;padding:0;margin:0}
button[aria-pressed=true],button:hover {background:var(--wash);color:var(--action);border-color:var(--action)}
p {margin:12px 0 0}
.result {padding:18px 22px;background:var(--ground);border-radius:10px;min-width:0}
.result strong {display:block;font-size:26px;font-weight:600;line-height:1.4;overflow-wrap:anywhere}
.plus {color:var(--green)}
.minus {color:var(--red)}
ul {margin:12px 0 0;padding:0;list-style:none}
li,.pair {display:flex;align-items:center;justify-content:space-between;gap:14px;padding:5px 0;font-size:13px}
li>span:first-child {width:7em;overflow-wrap:anywhere}
.track {height:5px;flex:1;background:var(--edge);border-radius:3px}
i {display:block;border-radius:3px;background:currentColor;height:100%}
b {min-width:6em;text-align:end;font-weight:600;overflow-wrap:anywhere}
.pairs {grid-column:1/-1;border-block:1px solid var(--edge);padding:18px 0}
.pairs p {margin-top:6px}
.pair {gap:8px;padding:10px 0;border-bottom:1px solid var(--edge)}
.pair span:first-child {flex:1;overflow-wrap:anywhere}
.pair span+span {color:var(--sub)}
.pair b {min-width:3em}
@container (max-width:670px) {
  .scenario {grid-template-columns:minmax(0,1fr);gap:16px}
  .result {padding:14px}
  .fields {grid-template-columns:minmax(0,1.4fr) minmax(0,1fr)}
}
</style>
