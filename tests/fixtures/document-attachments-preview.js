import Vue from 'vue'
import VueI18n from 'vue-i18n'
import Antd from 'ant-design-vue'
import 'ant-design-vue/dist/antd.css'
import DocumentAttachments from '../../src/views/ai-analysis/components/DocumentAttachments.vue'
import PastedTextCards from '../../src/views/ai-analysis/components/PastedTextCards.vue'
import { documentPayloads } from '../../src/views/ai-analysis/components/documentChunks.mjs'
import { appendPastedText, splitPastedText, isLongPaste } from '../../src/views/ai-analysis/components/pastedText.mjs'
import messages from '../../src/locales/lang/research-composer.js'

Vue.use(VueI18n); Vue.use(Antd)
const query = new URLSearchParams(location.search)
const dark = query.get('theme') === 'dark'
const locale = query.get('lang') || 'zh-CN'
Vue.prototype.$store = { state: { app: { theme: dark ? 'dark' : 'light' } } }
document.body.style.cssText = `margin:0;padding:16px;font:14px/1.6 system-ui;background:${dark ? '#101010' : '#f5f6f8'};color:${dark ? '#e4e6e9' : '#27303f'};--qd-panel:${dark ? '#191919' : '#fff'};--qd-panel-soft:${dark ? '#242424' : '#f6f7f9'};--qd-border:${dark ? '#363636' : '#e4e7eb'};--qd-text:${dark ? '#e4e6e9' : '#27303f'};--qd-text-muted:${dark ? '#a3a9b2' : '#6f7b8e'};--qd-accent:#3154fa;--primary-color:#3154fa;`
new Vue({
  i18n: new VueI18n({ locale, fallbackLocale: 'en-US', messages }),
  data: () => ({ documents: [], pasted: [], draft: '', sent: '' }),
  computed: { canSend () { return this.documents.every(item => item.status === 'ready' && item.document.selectedIds.length) && (this.draft || this.documents.length || this.pasted.length) } },
  methods: {
    send () { this.sent = appendPastedText(this.draft, [...this.pasted, ...documentPayloads(this.documents.map(item => item.document))]); this.documents = []; this.pasted = []; this.draft = '' }
  },
  render (h) {
    const button = (label, click, disabled = false) => h('a-button', { props: { disabled }, on: { click } }, label)
    return h('main', { style: { maxWidth: '1000px', margin: '24px auto' } }, [
      h('p', 'Attachment acceptance fixture · actual production components · no model calls'),
      h('section', { style: { padding: '20px', borderRadius: '16px', border: '1px solid var(--qd-border)', background: 'var(--qd-panel)' } }, [
        h('h2', { style: { color: 'inherit' } }, this.$t('researchComposer.title')),
        h(DocumentAttachments, { ref: 'documents', props: { items: this.documents }, on: { change: value => { this.documents = value } } }),
        h(PastedTextCards, { props: { items: this.pasted, removable: true }, on: { remove: index => this.pasted.splice(index, 1) } }),
        h('textarea', { attrs: { 'aria-label': this.$t('researchComposer.placeholder'), placeholder: this.$t('researchComposer.placeholder') }, domProps: { value: this.draft }, style: { width: '100%', minHeight: '120px', margin: '16px 0', padding: '12px', background: 'var(--qd-panel)', color: 'inherit', border: '1px solid var(--qd-border)', borderRadius: '10px' }, on: { input: event => { this.draft = event.target.value }, paste: event => { const text = event.clipboardData.getData('text/plain'); if (isLongPaste(text)) { event.preventDefault(); this.pasted.push({ name: this.$t('researchComposer.pastedTextName', { count: this.pasted.length + 1 }), text }) } } } }),
        h('input', { ref: 'files', attrs: { type: 'file', multiple: true, accept: '.pdf,.docx,.csv,.xlsx', 'aria-label': this.$t('researchComposer.documentUpload') }, style: { display: 'none' }, on: { change: event => { this.$refs.documents.addFiles(Array.from(event.target.files)); event.target.value = '' } } }),
        h('div', { style: { display: 'flex', gap: '12px', flexWrap: 'wrap' } }, [button(this.$t('researchComposer.documentUpload'), () => this.$refs.files.click()), button('Send (local test)', this.send, !this.canSend), button('Reset test', () => { this.documents = []; this.pasted = []; this.sent = '' })])
      ]),
      this.sent ? h('section', { style: { marginTop: '24px', padding: '16px', border: '1px solid var(--qd-border)', background: 'var(--qd-panel)', borderRadius: '12px' } }, [h('p', splitPastedText(this.sent).content), h(PastedTextCards, { props: { items: splitPastedText(this.sent).items } }), h('pre', { attrs: { 'data-testid': 'sent-payload', hidden: true } }, this.sent)]) : null
    ])
  }
}).$mount('#app')
