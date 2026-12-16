<template>
  <section v-if="sample" class="brief guide">
    <h2>{{ tr('startTitle') }}</h2>
    <p>{{ tr('quickGuide') }}</p>
    <div class="tools">
      <button type="button" class="solid" @click="$emit('entry', false)">{{ tr('addPosition') }}</button>
      <button type="button" @click="$emit('connect')">{{ tr('connectTitle') }}</button>
      <button type="button" class="link" @click="$emit('entry', true)">{{ tr('practiceAction') }}</button>
    </div>
  </section>
  <section v-else-if="report" class="brief" :aria-label="tr('dailyEntry')">
    <div class="head">
      <span class="badge" :class="{simulated:paper}">{{ tr(paper?'signal':'live') }}</span>
      <h2>{{ tr('dailyEntry') }}</h2>
      <small v-if="report.at">{{ time(report.at) }}</small>
      <button v-if="lines.length" type="button" class="link" :disabled="busy" @click="$emit('ask')">{{ tr('askBrief') }} ↗</button>
    </div>
    <div v-if="summary" class="review">
      <div class="period">
        <span v-if="summary.start">{{ time(summary.start) }} – {{ time(summary.end) }}</span>
        <span :class="{partial:summary.included < summary.accounts}">{{ tr('accounts') }} {{ summary.included }}/{{ summary.accounts }}<template v-if="summary.included < summary.accounts"> · {{ tr('partial') }}</template></span>
      </div>
      <dl v-if="metrics.length" class="metrics">
        <div v-for="item in metrics" :key="item.label">
          <dt>{{ item.label }}</dt>
          <dd :class="item.tone">{{ item.value }}</dd>
        </div>
      </dl>
    </div>
    <div v-if="drivers.length" class="drivers">
      <span>{{ tr('drivers', { currency: summary.currency }) }}</span>
      <button v-for="(row,i) in drivers" :key="i" type="button" @click="$emit('locate', row.symbol)">
        {{ row.symbol }} <b :class="row.tone">{{ row.value }}</b>
      </button>
    </div>
    <p v-if="report.failed" role="status">{{ tr('unavailable') }}</p>
    <p v-else-if="!lines.length" role="status">{{ tr('notifications', { time: reportTime }) }}</p>
    <div v-else class="body">
      <div class="story">
        <p v-for="(part,i) in sections" :key="i">
          <b v-if="part.heading">{{ part.heading }}</b>{{ part.body }}
        </p>
      </div>
    </div>
  </section>
</template>

<script>
export default {
  name: 'PortfolioBrief',
  props: {
    sample: Boolean,
    paper: Boolean,
    busy: Boolean,
    locale: { type: String, default: undefined },
    report: { type: Object, default: null },
    reportTime: { type: String, required: true },
    tr: { type: Function, required: true },
    time: { type: Function, required: true }
  },
  emits: ['connect', 'entry', 'ask', 'locate'],
  methods: {
    figure (label, n, percent = false) {
      const digits = percent ? 4 : 2
      const value = n.toLocaleString(this.locale, { minimumFractionDigits: 2, maximumFractionDigits: digits, signDisplay: 'exceptZero' })
      return { label, value: value + (percent ? '%' : ''), tone: n < 0 ? 'minus' : n > 0 ? 'plus' : '' }
    }
  },
  computed: {
    summary () {
      const summary = this.report?.summary
      return this.lines.length && summary?.accounts ? summary : null
    },
    metrics () {
      const s = this.summary
      if (!s) return []
      const result = []
      if (Number.isFinite(s.pnl)) result.push(this.figure(this.tr('gain') + ' · ' + s.currency, s.pnl))
      if (Number.isFinite(s.returnPct)) result.push(this.figure(this.tr('return') + ' · USD', s.returnPct, true))
      for (const symbol of ['SPY', 'BTC']) {
        const change = s.references?.[symbol]
        if (Number.isFinite(change)) result.push(this.figure(symbol + ' · USD', change, true))
      }
      return result
    },
    drivers () {
      return (this.summary?.drivers || []).filter(r => Number.isFinite(r.amount)).map(r => ({
        symbol: r.symbol, ...this.figure(r.symbol, r.amount)
      }))
    },
    sections () {
      return this.lines.map(line => {
        const found = line.match(/^(?:\[([^\]]{1,60})\]|【([^】]{1,60})】)\s*(.+)$/)
        return found ? { heading: found[1] || found[2], body: found[3] } : { body: line }
      })
    },
    lines () {
      const text = this.report?.failed ? '' : (this.report?.text || '').trim()
      const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
      const header = lines[0]?.split(' · ')
      const hasHeader = header?.length === 2 || (header?.length === 3 && /\d+\/\d+$/.test(header[2]))
      if (this.report?.at && lines.length > 1 && hasHeader && /^\d{4}-\d{2}-\d{2}T/.test(header[1])) {
        lines.shift()
      }
      return lines
    }
  }
}
</script>

<style scoped>
.brief {color:var(--ink);background:var(--sheet);border:1px solid var(--hairline);border-radius:var(--panel-radius);box-shadow:var(--panel-shadow);margin:14px 0;padding:16px 20px;line-height:1.75;overflow-wrap:anywhere;font-size:14px}
.head,.tools {display:flex;align-items:center;gap:6px 12px;flex-wrap:wrap}
h2 {color:inherit;font-size:16px;font-weight:650;line-height:1.4;margin:0}
small {color:var(--sub);font-size:12px}
.badge {color:var(--action);background:var(--wash);padding:2px 8px;border-radius:5px;font-size:12px;font-weight:600}
.badge.simulated {background:#e9991717;color:color-mix(in srgb,#dc9109 65%,var(--ink))}
.head button {margin-inline-start:auto}
p {margin:8px 0 0;color:var(--sub)}
.body {margin-top:10px;padding-top:12px;border-top:1px solid var(--edge);white-space:pre-wrap}
.body p {color:inherit}
.body p:first-child {margin:0;font-weight:550}
.tools {margin-top:14px}
button {cursor:pointer;font:inherit;font-weight:550;min-height:36px;padding:6px 12px;line-height:1.4;color:inherit;border:1px solid var(--edge);background:var(--sheet);border-radius:10px}
button:hover {border-color:var(--brand);color:var(--action)}
button:disabled {opacity:.55;cursor:default}
button.solid {background:var(--brand);color:var(--qd-on-primary,#fff)}
button.link {padding:0;color:var(--action);border:0;background:none}
@media(max-width:620px){.brief {padding:12px 14px}.head {gap:4px 8px}.head small {order:1}.head small:first-of-type {flex-basis:100%}.tools button {min-height:40px}}
.drivers {display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;margin:6px 0 8px;color:var(--sub);font-size:13px}
.drivers button {display:inline-flex;align-items:center;gap:6px;background:transparent;border:0;padding:4px 0;color:var(--ink);font:inherit;font-weight:550;cursor:pointer;min-height:32px}
.drivers button:hover {text-decoration:underline}
.drivers b {font-variant-numeric:tabular-nums;white-space:nowrap}
.drivers .plus {color:var(--green)}
.drivers .minus {color:var(--red)}
@media(max-width:620px){.drivers span {width:100%}.drivers button {min-height:36px}}
.period {display:flex;align-items:center;flex-wrap:wrap;justify-content:space-between;gap:4px 12px;margin:8px 0;color:var(--sub);font-size:12px}
.period .partial {font-weight:600;color:var(--ink)}
.metrics {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(145px,100%),1fr));margin:10px 0;padding:10px 14px;background:var(--wash);border-radius:10px;gap:10px 16px}
.metrics dt {color:var(--sub);font-size:12px}
.metrics dd {margin:0;font-variant-numeric:tabular-nums;font-size:17px;font-weight:650}
.metrics .plus {color:var(--green)}
.metrics .minus {color:var(--red)}
.story {display:grid;gap:12px}
.story p {margin:0}
.story p:first-child {font-weight:600}
.story b {display:block;color:var(--action);font-weight:600;font-size:13px}
@media(max-width:620px){.metrics {grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:10px}.metrics dd {font-size:15px}.story {gap:10px}}
@media(min-width:980px){.story {display:flex;flex-wrap:wrap;column-gap:24px}.story p {flex:1 1 280px}.story p:first-child {flex-basis:100%}}
</style>
