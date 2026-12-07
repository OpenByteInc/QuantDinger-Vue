import Vue from 'vue'
import VueI18n from 'vue-i18n'
import Antd from 'ant-design-vue'
import 'ant-design-vue/dist/antd.css'
import Experiment from '../../src/views/backtest-center/BacktestExperiment.vue'
import messages from '../../src/locales/lang/backtest-chat.js'
import runtimeMessages from '../../src/locales/lang/strategy-v2.js'
import { highlightReviewValues } from '../../src/utils/reviewValueHighlight.js'

Vue.use(VueI18n)
Vue.use(Antd)
Vue.component('router-link', { functional: true, render: (h, ctx) => h('a', { attrs: { href: '#' } }, ctx.children) })
const query = new URLSearchParams(location.search)
const dark = query.get('theme') === 'dark'
const locale = query.get('lang') || 'zh-CN'
document.documentElement.lang = locale
document.documentElement.dir = locale === 'ar-SA' ? 'rtl' : 'ltr'
document.body.style.cssText = `margin:0;padding:20px;font-family:system-ui;background:${dark ? '#101010' : '#f5f6f7'};color:${dark ? '#e3e5e8' : '#27303f'};--primary-color:#3156ed;--ra-text:${dark ? '#e3e5e8' : '#27303f'};--ra-muted:${dark ? '#a2a8b0' : '#687384'};--ra-line:${dark ? '#333' : '#e4e7eb'};--ra-subtle:${dark ? '#242424' : '#f5f6f7'};`
// Preview-only methods never call a server or submit a real experiment.
const Fixture = { extends: Experiment, methods: { restore () {}, start () { this.status = 'running'; this.jobId = 'fixture' }, cancel () { this.status = 'cancelled' } } }
new Vue({
  i18n: new VueI18n({ locale, fallbackLocale: 'en-US', messages: Object.fromEntries(Object.keys(messages).map(key => [key, { ...runtimeMessages[key], ...messages[key] }])) }),
  render (h) {
    return h('main', { style: { maxWidth: (query.get('width') || 420) + 'px', margin: 'auto' } }, [
      h('p', 'Backtest research · synthetic UI fixture'),
      h('p', { domProps: { innerHTML: highlightReviewValues('7,373.18 · 1,944.27 · -12,345.67%') } }),
      ...['proposal', 'result', 'failed'].map(state => h(Fixture, { ref: state, key: state, props: { runId: 1, reportId: 1, isDark: dark, proposal: {
        id: 'fixture', title: locale === 'en-US' ? 'Test a longer trend window' : '测试更长的趋势窗口',
        hypothesis: locale === 'en-US' ? 'Test whether a longer window reduces frequent reversals without missing trend profits.' : '验证延长趋势窗口能否减少震荡期反复进出，同时保留趋势行情的收益。',
        validation: locale === 'en-US' ? 'Compare net return, drawdown and transaction costs using the same data and costs.' : '使用相同数据与费用，对比净收益、回撤和交易成本。', changes: { atr_period: 24, atr_multiplier: 2 }, current: { atr_period: 18, atr_multiplier: 1.5 }
      } } }))
    ])
  },
  mounted () {
    this.$refs.result.result = { sourceId: 99, comparison: { returnDelta: 3.67, drawdownDelta: -1.24 } }
    this.$refs.result.status = 'succeeded'; this.$refs.result.jobId = 'fixture'
    this.$refs.failed.status = 'failed'; this.$refs.failed.jobId = 'fixture'; this.$refs.failed.error = 'backtestChat.experimentFailed'
    this.$refs.failed.errorDetail = query.get('failure') === 'unknown' ? '' : 'strategyV2.equityRawDataUnavailable:00100.HK'
  }
}).$mount('#app')
