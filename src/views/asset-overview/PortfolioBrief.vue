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
    <p v-if="report.failed" role="status">{{ tr('unavailable') }}</p>
    <p v-else-if="!lines.length" role="status">{{ tr('notifications', { time: reportTime }) }}</p>
    <div v-else class="body">
      <p v-for="(line,i) in lines" :key="i">{{ line }}</p>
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
    report: { type: Object, default: null },
    reportTime: { type: String, required: true },
    tr: { type: Function, required: true },
    time: { type: Function, required: true }
  },
  emits: ['connect', 'entry', 'ask'],
  computed: {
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
</style>
