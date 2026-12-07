import Vue from 'vue'
import VueI18n from 'vue-i18n'
import Antd from 'ant-design-vue'
import 'ant-design-vue/dist/antd.css'
import AgentTaskCard from '../../src/views/ai-analysis/components/AgentTaskCard.vue'
import messages from '../../src/locales/lang/research-tasks.js'
import backtestMessages from '../../src/locales/lang/backtest-chat.js'

Vue.use(VueI18n)
Vue.use(Antd)
Vue.component('RouterLink', { functional: true, render: (h, ctx) => h('a', { attrs: { href: '#' } }, ctx.children) })
const query = new URLSearchParams(location.search)
const dark = query.get('theme') === 'dark'
const locale = query.get('lang') || 'zh-CN'
document.body.style.cssText = `margin:0;padding:20px;font-family:system-ui;background:${dark ? '#101010' : '#f5f6f7'};--qd-text:${dark ? '#e3e5e8' : '#27303f'};--qd-text-muted:${dark ? '#a2a8b0' : '#687384'};--qd-border-soft:${dark ? '#333' : '#e4e7eb'};--qd-panel-soft:${dark ? '#242424' : '#f7fafd'};--qd-panel:${dark ? '#191919' : '#fff'};color:var(--qd-text);`
// Fixture-only overrides never submit requests or call a provider.
const Fixture = {
  extends: AgentTaskCard,
  methods: {
    refresh () {},
    approve () { this.task.status = 'running' },
    stop () { this.task.status = 'cancelled' }
  }
}
new Vue({
  i18n: new VueI18n({ locale, fallbackLocale: 'en-US', messages: Object.fromEntries(Object.keys(messages).map(key => [key, { ...messages[key], ...backtestMessages[key] }])) }),
  render (h) {
    return h('main', { style: { maxWidth: (query.get('width') || 600) + 'px', margin: 'auto' } }, [
      h('p', 'Main conversation · synthetic fixture · no network calls'),
      ...['approval', 'completed', 'partial', 'attention'].map(status => h(Fixture, { ref: status, key: status, props: { taskId: status } }))
    ])
  },
  mounted () {
    for (const status of ['approval', 'completed', 'partial', 'attention']) {
      this.$refs[status].task = { status, state: { events: ['strategy.list', 'backtest.read', 'backtest.analyze'].map(skill => ({ skill, status: 'completed' })) } }
    }
    this.$refs.partial.task.status = 'completed'
    this.$refs.partial.task.state.events[2].status = 'failed'
    this.$refs.approval.task.state.proposal = { title: '扩大 SuperTrend 轨道', changes: { atr_multiplier: 2 }, current: { atr_multiplier: 1.5 }, hypothesis: '比较调整前后的收益、回撤与交易成本。' }
    this.$refs.completed.task.state.result = { sourceId: 99, comparison: { returnDelta: 3.67, drawdownDelta: -1.24 } }
    this.$refs.attention.task.state.error = 'researchTask.budgetExceeded'
  }
}).$mount('#app')
