<template>
  <section class="returns">
    <div class="month-bar">
      <div class="month-buttons">
        <button :aria-label="tr('previousMonth')" :disabled="offset<=-12" @click="offset--">‹</button>
        <strong>{{ monthName }}</strong>
        <button :aria-label="tr('nextMonth')" :disabled="offset>=0" @click="offset++">›</button>
        <button v-if="offset" @click="offset=0">{{ tr('thisMonth') }}</button>
      </div>
      <div class="result">
        {{ tr('coveredGain') }} · USD
        <b :class="tone(month.gain)">{{ amount(month.gain) }}</b>
      </div>
    </div>
    <div class="totals">
      <span>{{ tr('recordedDays') }} {{ month.coverage }}</span>
      <span>{{ tr('upDays') }} {{ month.positive }}</span>
      <span>{{ tr('downDays') }} {{ month.negative }}</span>
      <span v-if="paper && month.count">{{ tr('sampleAccounts') }} {{ month.covered }}/{{ month.count }}</span>
    </div>
    <div class="dates">
      <span v-for="day in weekdays" :key="day" class="weekday">{{ day }}</span>
      <span v-for="n in month.blanks" :key="'pad'+n"></span>
      <div v-for="d in month.days" :key="d.date" :class="['day',tone(d.gain),{current:d.today, future:d.future}]" :aria-current="d.today?'date':undefined">
        <span>{{ d.date }}<sup v-if="d.sinceSample">*</sup></span>
        <b v-if="!d.future" :title="amount(d.gain)">{{ amount(d.gain) }}</b>
      </div>
    </div>
    <p v-if="startTime">* {{ tr('firstDayGain', { time: startTime }) }}</p>
    <p v-else-if="!month.coverage">{{ tr('noDailyData') }}</p>
  </section>
</template>

<script>
import { monthlyReturns } from './calendar.mjs'

export default {
  name: 'ReturnCalendar',
  props: {
    history: { type: Array, required: true },
    now: { type: Number, required: true },
    paper: Boolean,
    paperHistory: { type: Array, default: () => [] },
    liveMonth: { type: Object, default: null },
    locale: { type: String, required: true },
    tr: { type: Function, required: true }
  },
  data () { return { offset: 0 } },
  computed: {
    month () { return this.offset === 0 && this.liveMonth ? this.liveMonth : monthlyReturns(this.history, this.now, this.offset, false, null, this.paperHistory) },
    startTime () {
      const first = this.month.days.find(d => d.sinceSample)
      return first ? new Date(first.sampleAt * 1000).toISOString().slice(11, 16) : ''
    },
    monthName () {
      return new Date(this.month.start * 1000).toLocaleDateString(this.locale, { year: 'numeric', month: 'long', timeZone: 'UTC' })
    },
    weekdays () {
      const format = new Intl.DateTimeFormat(this.locale, { weekday: 'short', timeZone: 'UTC' })
      return Array.from({ length: 7 }, (_, i) => format.format(Date.UTC(2024, 0, i + 1)))
    },
    format () {
      return new Intl.NumberFormat(this.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'exceptZero' })
    }
  },
  methods: {
    tone (v) { return v > 0 ? 'gain' : v < 0 ? 'loss' : '' },
    amount (v) { return v == null ? '—' : this.format.format(v) }
  }
}
</script>

<style scoped>
.month-bar,.month-buttons,.totals,.result {display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.month-bar {justify-content:space-between;margin:16px 0}
.month-buttons strong {min-width:104px;text-align:center;font-size:16px}
.month-buttons button {border:1px solid var(--edge);border-radius:6px;background:var(--sheet);color:var(--ink);min-width:32px;height:32px;cursor:pointer}
.month-buttons button:disabled {opacity:.4;cursor:default}
.month-buttons button:enabled:hover {border-color:var(--brand);color:var(--action)}
.totals,.result,.weekday {color:var(--sub);font-size:13px}
.result b {font-size:20px}
.totals {gap:6px 18px}
.dates {display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;margin:16px 0}
.weekday {text-align:center;padding-bottom:4px}
.day {background:var(--ground);border:1px solid transparent;border-radius:6px;padding:8px;min-height:64px;font-size:13px;color:var(--sub)}
.gain {color:var(--green)}
.loss {color:var(--red)}
.day.gain,.day.loss {background:color-mix(in srgb,currentColor 8%,var(--sheet))}
.day b {display:block;text-align:end;margin-top:6px;overflow-wrap:anywhere}
.day.current {border-color:var(--brand)}
.future {opacity:.5}
p {font-size:13px;color:var(--sub);line-height:1.55;margin:8px 0 0}
@container (max-width:690px){
  .dates {gap:3px}
  .day {font-size:11px;padding:4px 2px;min-height:52px}
  .day b {font-size:10px;text-align:center}
  .month-buttons {gap:6px}
  .totals,.weekday {font-size:12px}
}
</style>
