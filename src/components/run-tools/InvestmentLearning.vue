<template>
  <section v-if="log || trades.length" class="investment-learning">
    <template v-if="log">
      <header>
        <strong>{{ $t('runTools.learning') }}</strong>
        <small v-if="!log.recorded">{{ $t('runTools.learningNotSaved') }}</small>
      </header>
      <div v-if="log.memory" class="journal-entry">
        <strong>{{ noteLabel(log.memory) }}</strong>
        <bdi v-if="log.memory.replaces"> · #{{ shortRef(log.memory.replaces) }}</bdi>
        <div v-if="log.memory.text">{{ log.memory.text }}</div>
        <small>{{ $t('runTools.modelEvidence') }} · {{ log.memory.why }}</small>
      </div>
      <div v-if="log.style" class="journal-entry">
        <strong>{{ $t('runTools.styleUpdate') }}</strong>
        <div><span v-if="log.priorStyle"><bdi>#{{ shortRef(log.priorStyle.ref) }}</bdi> {{ log.priorStyle.text }} → </span>{{ log.style.text }}</div>
        <small>{{ $t('runTools.modelEvidence') }} · {{ log.style.why }}</small>
      </div>
      <div v-if="log.reflection" class="journal-entry">
        <strong>{{ $t('runTools.tradeReflection') }} · <bdi>{{ log.reflection.trade.symbol }} · {{ log.reflection.trade.ref }}</bdi></strong>
        <div>{{ log.reflection.text }}</div>
      </div>
      <div v-for="test in log.reviews" :key="test.ref" class="journal-entry">
        <strong>{{ $t('runTools.selfReview') }} · <bdi>#{{ shortRef(test.ref) }}</bdi> · {{ verdict(test.verdict) }}</strong>
        <div>{{ test.test }}</div>
        <small>{{ $t('runTools.testDue') }} · {{ date(test.due) }}</small>
        <strong v-if="test.early" class="journal-early">{{ $t('runTools.earlyOpinion') }}</strong>
        <div v-for="quote in test.quotes" :key="quote.symbol"><bdi>{{ quote.symbol }} · {{ number(quote.before) }} → {{ number(quote.now) }}</bdi></div>
        <small v-if="test.previous">
          {{ date(test.previous.at) }} · {{ verdict(test.previous.verdict) }}<span v-if="test.previous.early"> · {{ $t('runTools.earlyOpinion') }}</span> · {{ test.previous.lesson }} →
        </small>
        <div>{{ test.lesson }}</div>
      </div>
      <div v-if="log.test" class="journal-entry">
        <strong>{{ $t('runTools.testDue') }} · {{ date(log.test.due) }}</strong>
        <div>{{ log.test.text }}</div>
        <small v-for="(price, key) in log.test.quotes" :key="key"><bdi>{{ key }} · {{ number(price) }}</bdi></small>
      </div>
      <div v-for="(query, n) in log.recall" :key="'q' + n" class="journal-entry">
        <strong>{{ $t('runTools.memoryLookup') }} · {{ query.term }}</strong>
        <small><bdi>{{ matches(query) }}</bdi></small>
      </div>
    </template>
    <details v-if="trades.length">
      <summary>{{ $t('runTools.tradeCycles') }} · {{ trades.length }}</summary>
      <article v-for="trade in trades" :key="trade.ref" class="journal-entry">
        <strong><bdi>{{ trade.symbol }}</bdi> · {{ status(trade.status) }}</strong>
        <small><bdi>{{ trade.ref }} · {{ date(trade.started) }} → {{ date(trade.updated) }}</bdi></small>
        <div>{{ $t('runTools.firstLastPrice') }} · <bdi>{{ number(trade.entry) }} / {{ number(trade.last) }}</bdi></div>
        <div>{{ $t('runTools.trades') }} · {{ trade.fills }} · {{ $t('runTools.positionQuantity') }} · {{ number(trade.qty) }}</div>
        <div>{{ $t('runTools.grossPnl') }} · {{ number(trade.gross) }} · {{ $t('runTools.fee') }} · {{ number(trade.fees) }}</div>
        <div v-if="trade.status === 'closed'">{{ $t('runTools.afterFees') }} · {{ number(trade.net) }}</div>
        <small v-if="trade.openedBy || trade.latestBy">{{ $t('runTools.reviewId') }} · <bdi>{{ shortRef(trade.openedBy) }} → {{ shortRef(trade.latestBy) }}</bdi></small>
        <small v-if="trade.exitReason">{{ trade.exitReason }}</small>
        <div v-for="(step, index) in trade.steps" :key="index">
          <small v-if="index === 1 && trade.fills > trade.steps.length">… {{ trade.fills - trade.steps.length }} …</small>
          <small>
            <bdi>{{ date(step.at) }} · {{ step.change > 0 ? '+' : '' }}{{ number(step.change) }} @ {{ number(step.price) }}</bdi>
            · {{ $t('runTools.fee') }} {{ number(step.fee) }}<bdi v-if="step.plan"> · #{{ shortRef(step.plan) }}</bdi>
          </small>
          <div v-if="step.reason">{{ step.reason }}</div>
        </div>
      </article>
    </details>
  </section>
</template>

<script>
export default {
  name: 'InvestmentLearning',
  props: { item: { type: Object, required: true } },
  computed: {
    log () { return this.item.learning },
    trades () {
      const rows = (this.item.audit && this.item.audit.tradeCycles) || []
      const selected = this.log && this.log.reflection && this.log.reflection.trade
      if (!selected) return rows
      return [selected, ...rows.filter(row => row.ref !== selected.ref)]
    }
  },
  methods: {
    shortRef (id) { return id ? id.slice(-8) : '—' },
    number (n) { return n == null ? '—' : Number(n).toLocaleString(this.$i18n.locale, { maximumFractionDigits: 8 }) },
    date (stamp) { return new Date(stamp).toLocaleString(this.$i18n.locale, { hourCycle: 'h23' }) },
    matches (query) {
      return [...query.refs.map(id => '#' + this.shortRef(id)), ...query.trades].join(' · ') || this.$t('runTools.recallEmpty')
    },
    noteLabel (note) {
      if (note.withdraw) return this.$t('runTools.memoryWithdrawn')
      return note.replaces ? this.$t('runTools.memoryRevised') : this.$t('runTools.memoryAdded')
    },
    verdict (value) {
      if (value === 'supported') return this.$t('runTools.assessment_supported')
      if (value === 'contradicted') return this.$t('runTools.assessment_contradicted')
      return this.$t('runTools.assessment_unresolved')
    },
    status (value) {
      if (value === 'closed') return this.$t('runTools.cycleClosed')
      if (value === 'open') return this.$t('runTools.cycleOpen')
      return this.$t('runTools.cyclePartial')
    }
  }
}
</script>

<style scoped>
.investment-learning { margin-block: 10px; padding: 10px 12px; border-radius: 8px; background: var(--chip); overflow-wrap: anywhere; line-height: 1.65; font-size: 14px; }
.investment-learning header { display: flex; flex-wrap: wrap; gap: 6px 12px; align-items: baseline; }
.investment-learning strong, .investment-learning summary { color: var(--heading); font-weight: 600; }
.investment-learning small { display: block; font-size: 13px; color: var(--muted); }
.investment-learning summary { cursor: pointer; padding: 6px 0; }
.journal-entry { border-top: 1px solid var(--rule); padding-block: 8px; margin-top: 4px; }
.journal-early { display: inline-block; border-inline-start: 3px solid #d68b24; padding-inline: 6px; }
</style>
