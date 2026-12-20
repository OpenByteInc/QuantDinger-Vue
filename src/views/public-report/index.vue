<template>
  <main class="public-report-page" :class="{ 'public-report-page--dark': isDarkTheme }">
    <header class="public-toolbar">
      <div>
        <span>{{ $t('fastAnalysis.sharedReportReadonly') }}</span>
        <time v-if="sharedAt">{{ $t('fastAnalysis.sharedAt') }} · {{ formatSharedAt(sharedAt) }}</time>
      </div>
      <nav>
        <button v-if="sharedResult && !error" type="button" @click="printReport">{{ $t('fastAnalysis.publication.print') }}</button>
        <a href="/#/ai-asset-analysis">{{ $t('fastAnalysis.openQuantDinger') }}</a>
      </nav>
    </header>

    <section class="public-report-shell">
      <div v-if="loading" class="public-state">
        <a-spin size="large" />
        <p>{{ $t('fastAnalysis.sharedReportLoading') }}</p>
      </div>
      <a-result
        v-else-if="error"
        status="warning"
        :title="$t('fastAnalysis.sharedReportUnavailable')"
        :sub-title="error"
      />
      <template v-else>
        <ProfessionalAnalysisReport :result="sharedResult" />
      </template>
    </section>
  </main>
</template>

<script>
import { mapState } from 'vuex'
import { getSharedChatReport } from '@/api/market'
import { loadLanguageAsync } from '@/locales'
import ProfessionalAnalysisReport from '@/views/ai-analysis/components/ProfessionalAnalysisReport.vue'

export default {
  name: 'PublicProfessionalReport',
  components: { ProfessionalAnalysisReport },
  data () {
    return { loading: true, error: '', share: null, requestId: 0 }
  },
  computed: {
    ...mapState({ navTheme: state => state.app.theme }),
    isDarkTheme () {
      return this.navTheme === 'dark' || this.navTheme === 'realdark'
    },
    sharedResult () {
      return this.share && this.share.report ? this.share.report : null
    },
    sharedAt () {
      return this.share && this.share.shared_at
    }
  },
  watch: {
    '$route.params.token': { immediate: true, handler: 'loadReport' }
  },
  beforeDestroy () {
    this.requestId++
  },
  methods: {
    async loadReport () {
      const id = ++this.requestId
      this.share = null
      this.error = ''
      this.loading = true
      try {
        const res = await getSharedChatReport(this.$route.params.token)
        if (id !== this.requestId) return
        if (!res || res.code === 0 || !res.data || !res.data.report) throw new Error((res && res.msg) || '')
        const language = res.data.language || res.data.report.language || res.data.report.report?.language
        if (language) await loadLanguageAsync(language)
        if (id === this.requestId) this.share = res.data
      } catch (e) {
        if (id === this.requestId) this.error = (e && (e.backendMessage || e.message)) || this.$t('fastAnalysis.sharedReportUnavailableDescription')
      } finally {
        if (id === this.requestId) this.loading = false
      }
    },
    printReport () { window.print() },
    formatSharedAt (value) {
      const date = new Date(value)
      return Number.isNaN(date.getTime()) ? '--' : date.toLocaleString(this.$i18n.locale, { calendar: 'gregory' })
    }
  }
}
</script>

<style lang="less" scoped>
.public-report-page {
  --toolbar-text: #52687a;
  --toolbar-link: #006e68;
  --paper: #fff;
  --desk: #edf1f3;
  min-height: 100vh;
  padding: 0 24px 50px;
  background: var(--desk);
}
.public-report-page--dark {
  --toolbar-text: #b4c0c5;
  --toolbar-link: #6ed5c7;
  --paper: #121312;
  --desk: #202121;
}
.public-toolbar, .public-report-shell { width: 100%; max-width: 1080px; margin-inline: auto; }
.public-toolbar, .public-toolbar > * { display: flex; align-items: baseline; flex-wrap: wrap; gap: 5px 18px; }
.public-toolbar {
  justify-content: space-between;
  padding-block: 17px;
  color: var(--toolbar-text);
  font-size: 12px;
  span { font-weight: 600; }
  button, a { border: 0; background: transparent; padding: 0; color: var(--toolbar-link); cursor: pointer; font-size: 13px; font-weight: 600; }
  button:hover, a:hover { text-decoration: underline; text-underline-offset: 3px; }
}
.public-report-shell { background: var(--paper); box-shadow: 0 4px 21px rgba(17, 40, 64, .065); }
.public-state { display: grid; min-height: 520px; place-items: center; align-content: center; gap: 18px; color: var(--toolbar-text); }
@media (max-width: 600px) {
  .public-report-page { padding: 0; }
  .public-toolbar { padding: 12px 18px; }
  .public-toolbar > * { justify-content: space-between; width: 100%; }
}
@media print {
  .public-toolbar { display: none; }
  .public-report-page { background: white; min-height: 0; padding: 0; }
  .public-report-shell { box-shadow: none; }
}
</style>
