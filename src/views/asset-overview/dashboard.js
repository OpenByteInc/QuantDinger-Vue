import AllocationRing from './AllocationRing.vue'
import { allocationSlices, categoryColor } from './allocation.mjs'
import PortfolioBrief from './PortfolioBrief.vue'
import ImportReview from './ImportReview.vue'
import { screenshotData } from './screenshot.mjs'
import RecentFills from './RecentFills.vue'
import PagedRows from './PagedRows.vue'
import MarketOverview from './MarketOverview.vue'
import MetricHint from './MetricHint.vue'
import ReturnCalendar from './ReturnCalendar.vue'
import { monthlyReturns } from './calendar.mjs'
import ProviderLogo from '@/components/ProviderLogo/ProviderLogo.vue'
import { CRYPTO_SIGNUP_CARDS } from '@/constants/exchangeSignupCards'
import AssetLogo from '@/components/AssetLogo.vue'
import PortfolioChart from './PortfolioChart.vue'
import { paperSeries, accountSummaries, markets, currencies, quoteCurrencies, keyOf, holdingType, holdingSections, strategyPositions, strategyDisplay, groups, performance, validateBatch } from './analytics.mjs'
import { query, pages, mobile } from './platform'

const storageKey = 'qd.asset.'
const clock = () => Math.floor(Date.now() / 1000)
const periods = { day: 1, week: 7, month: 30, quarter: 90, ytd: 0, year: 365, all: Infinity }

export default {
  name: 'AssetOverview',
  components: { AllocationRing, PortfolioBrief, ImportReview, RecentFills, PagedRows, MarketOverview, MetricHint, ReturnCalendar, AssetLogo, PortfolioChart, ProviderLogo },
  data () {
    return {
      state: null,
      loading: false,
      issueKey: '',
      tab: 'holdings',
      modal: '',
      form: {},
      rows: [],
      pages,
      mobile,
      markets,
      currencies,
      quoteCurrencies,
      picture: false,
      hidden: localStorage.getItem(storageKey + 'hidden') === '1',
      ccy: localStorage.getItem(storageKey + 'currency') || 'USD',
      period: 'month',
      periods: Object.keys(periods),
      mode: 'return',
      benchmark: 'SPY',
      dimension: 'category',
      category: '',
      aggregate: false,
      filter: '',
      portfolio: '',
      search: '',
      showResiduals: false,
      flowVersion: null,
      refreshingVersion: null,
      marking: false,
      marksQueued: false,
      marksFailed: false,
      paused: false,
      cashLog: false,
      flowSaved: false,
      lastCheck: 0,
      paper: false,
      now: clock(),
      full: false,
      image: null,
      timer: null
    }
  },
  computed: {
    locale () { return this.$i18n.locale },
    book () { return this.state.config },
    pendingFlow () { return this.state.pending && this.flowVersion === this.state.version },
    snap () { return this.state.snapshot || {} },
    fillAccounts () { return this.analysisAccounts.filter(a => a.kind === 'api') },
    totals () { return this.paper ? this.snap.paper || {} : this.snap },
    counts () {
      const accounts = this.snap.accounts || []
      return [accounts.filter(a => !a.paper).length, accounts.filter(a => a.paper).length]
    },
    available () { return this.state.credentials.filter(c => !this.book.accounts.some(a => a.credential === c.id)) },
    providers () {
      const byId = new Map(this.state.credentials.map(c => [c.id, c.exchange_id]))
      return new Map(this.book.accounts.filter(a => a.kind === 'api').map(a => [a.id, byId.get(a.credential)]))
    },
    syncing () { return this.state.busy || this.state.pending || this.loading },
    dark () { return ['dark', 'realdark'].includes(this.$store?.getters?.theme) },
    manual () { return this.book.accounts.filter(a => a.kind === 'manual' && a.enabled) },
    writable () { return this.manual.filter(a => a.paper === this.paper) },
    summaries () { return accountSummaries(this.snap) },
    summary () { return this.summaries.find(item => item.paper === this.paper) },
    mixed () { return this.summaries.length > 1 },
    analysisAccounts () { return this.accounts.filter(a => !!a.paper === this.paper) },
    analysisHistory () { return this.paper ? paperSeries(this.state.paperHistory || [], this.snap.paperDays || []) : this.state.history || [] },
    journal () {
      return (this.state.events || []).filter(event => {
        if (!event.action && !['save', 'delete', 'import'].includes(event.op)) return false
        if (typeof event.paper === 'boolean') return event.paper === this.paper
        if (event.action) return !this.paper
        const id = (event.after || event.before || {}).account
        return id && this.analysisAccounts.some(a => a.id === id)
      })
    },
    effective () {
      return this.book.accounts.filter(a => a.enabled && !!this.paperAccount(a) === this.paper &&
        (a.kind === 'manual' || (this.observed(a).observed && !this.observed(a).stale && !this.observed(a).partial)))
    },
    accounts () { return this.snap.accounts || [] },
    positions () { return this.analysisAccounts.flatMap(a => a.rows.map(r => ({ ...r, paper: !!a.paper, owner: this.accountLabel(a), editable: a.kind === 'manual' }))) },
    portfolios () { return [...new Set(this.positions.map(r => r.group).filter(Boolean))] },
    holdings () {
      const q = this.search.trim().toLowerCase()
      return this.positions.filter(r => (!this.filter || r.account === this.filter) && (!this.portfolio || r.group === this.portfolio) &&
        [r.symbol, r.group, r.sector, r.owner, r.note].some(v => v && v.toLowerCase().includes(q)))
        .sort((a, b) => Math.abs(b.value || 0) - Math.abs(a.value || 0))
    },
    sections () { return holdingSections(this.holdings, this.aggregate) },
    visibleSections () { return this.sections.filter(s => !this.category || this.category === s.type) },
    rowCount () { return this.sections.reduce((n, s) => n + s.rows.length, 0) },
    scopeAccounts () { return this.book.accounts },
    accountName () {
      const name = this.tr(this.paper ? 'paperManual' : 'manual')
      let candidate = name
      let i = 1
      while (this.book.accounts.some(a => a.name.toLowerCase() === candidate.toLowerCase())) candidate = name + ' ' + (++i)
      return candidate
    },
    priced () { return this.positions.filter(r => r.value != null) },
    allocation () {
      const list = groups(this.priced, r => {
        if (this.dimension === 'category') return holdingType(r)
        if (this.dimension === 'market') return this.label(r.market)
        if (this.dimension === 'region') {
          const code = { USStock: 'US', HKStock: 'HK', CNStock: 'CN' }[r.market]
          if (code && typeof Intl.DisplayNames === 'function') return new Intl.DisplayNames([this.locale], { type: 'region' }).of(code)
          return code || (['Forex', 'Crypto'].includes(r.market) ? this.tr('global') : '—')
        }
        return r[this.dimension] || '—'
      })
      if (this.dimension !== 'category') return allocationSlices(list, false)
      return allocationSlices(list, true).map(row => ({ ...row, name: this.typeLabel(row.name) }))
    },
    history () {
      const start = this.period === 'ytd' ? Date.UTC(new Date().getUTCFullYear(), 0, 1) / 1000 : this.now - periods[this.period] * 86400
      return this.analysisHistory.filter(p => p.at >= start)
    },
    stats () { return performance(this.history) },
    liveMonth () {
      const stale = !this.snap.at || this.now - this.snap.at > 900 || !!this.snap.missing?.length || this.state.pending
      return monthlyReturns(this.state.history || [], this.now, 0, stale, this.snap.changes?.live?.since_first_sample)
    },
    reportTime () {
      if (this.book?.reportTime) return this.book.reportTime + ' · ' + this.book.reportTimeZone
      const start = Math.floor(this.now / 86400) * 86400000
      return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(start)
    },
    reportZones () {
      const available = Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : []
      return [...new Set([Intl.DateTimeFormat().resolvedOptions().timeZone, 'UTC', this.book.reportTimeZone, ...available].filter(Boolean))]
    },
    nextReport () {
      const { reportTime, reportTimeZone, daily, paperNotifications } = this.form
      if (!reportTime || !reportTimeZone || !(daily || paperNotifications?.daily)) return ''
      const format = new Intl.DateTimeFormat('en-GB', {
        timeZone: reportTimeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
      })
      const parts = Object.fromEntries(format.formatToParts(this.now * 1000).map(p => [p.type, p.value]))
      const today = [parts.year, parts.month, parts.day].join('-')
      const tomorrow = new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day + 1)).toISOString().slice(0, 10)
      const dates = [daily, paperNotifications?.daily].map((active, i) => {
        if (!active) return ''
        const reserved = this.state.reportDays?.[i] >= today
        const passed = reportTime <= parts.hour + ':' + parts.minute
        return reserved || passed ? tomorrow : today
      })
      const day = dates[0] && dates[1] && dates[0] !== dates[1]
        ? this.tr('live') + ' ' + dates[0] + ' · ' + this.tr('signal') + ' ' + dates[1]
        : dates[0] || dates[1]
      return day + ' · ' + reportTime
    },
    preferences () {
      return [this.book, this.book.paperNotifications || {}].map(p => ({
        daily: !!p.daily, alerts: false, syncAlerts: false, threshold: p.threshold ?? 30
      }))
    },
    reports () { return [this.state.report || {}, this.state.paperReport || {}] },
    currentReport () {
      const index = Number(this.paper)
      if (this.hidden || !this.preferences[index].daily) return null
      return this.reports[index]
    },
    needsConsent () {
      return (this.form.daily && !this.preferences[0].daily) ||
        (this.form.paperNotifications.daily && !this.preferences[1].daily)
    },
    channelOptions () {
      const available = this.state?.delivery?.available || ['browser']
      return ['browser', 'email', 'telegram', 'discord', 'webhook', 'phone']
        .map(id => ({ id, enabled: available.includes(id) }))
    },
    comparison () { return groups(this.priced.filter(r => r.market !== 'Cash'), keyOf) },
    addingPosition () { return this.modal === 'save' && !this.form.id },
    importing () { return this.modal === 'import' || (this.addingPosition && this.picture) },
    lastEntryAccount () {
      if (this.modal !== 'delete') return null
      const row = this.book.positions.find(p => p.id === this.form.id)
      if (!row || this.manualCounts.get(row.account) !== 1) return null
      return this.book.accounts.find(a => a.id === row.account && a.kind === 'manual')
    },
    removalRows () {
      if (this.modal !== 'removeAccount' || this.form.kind !== 'manual') return []
      return this.book.positions.filter(r => r.account === this.form.id)
    },
    missingMarks () {
      if (!this.state) return 0
      return this.positions.filter(r => r.editable && r.market !== 'Cash' && r.mark == null).length
    },
    manualCounts () {
      const counts = new Map()
      for (const row of this.book.positions) counts.set(row.account, (counts.get(row.account) || 0) + 1)
      return counts
    },
    todayChange () {
      const daily = this.snap.changes?.[this.paper ? 'paper' : 'live']?.today
      const current = daily && !this.totals.missing?.length && !this.state.pending && !this.marksFailed &&
        this.now - this.snap.at <= 900 &&
        Math.floor(this.now / 86400) === Math.floor(this.snap.at / 86400)
      return current ? daily : null
    },
    preview () {
      const preview = validateBatch(this.rows, this.book.positions, this.form.account)
      if (this.picture) {
        for (const row of preview) {
          if (!['USStock', 'HKStock', 'CNStock', 'Crypto'].includes(row.market)) row.issueKey = 'invalid'
        }
      }
      return preview
    },
    canImport () { return this.preview.length && !this.preview.some(row => row.issueKey) },
    flowActions () {
      if (this.source?.kind !== 'manual') return ['deposit', 'withdraw']
      return ['deposit', 'withdraw', ...(this.writable.length > 1 ? ['transfer'] : []), 'income', 'fee']
    },
    source () { return this.effective.find(a => a.id === this.form.account) },
    hasSource () { return this.book.accounts.some(a => a.enabled) || (this.book.legacy && this.state.legacyCount) },
    strategyRows () {
      return strategyPositions(this.state.strategies || [], this.analysisAccounts, this.book.accounts)
    },
    strategyList () {
      const age = this.now - this.snap.at
      return strategyDisplay(this.strategyRows, this.showResiduals, !this.state.pending && age >= 0 && age <= 900)
    },
    holdingPageKey () {
      return JSON.stringify([this.paper, this.filter, this.portfolio, this.search, this.category, this.aggregate])
    },
    tabs () {
      const tabs = ['holdings']
      if (this.state && this.strategyRows.length) tabs.push('strategy')
      tabs.push('performance', 'journal')
      return tabs
    }
  },
  watch: {
    tabs (value) { if (!value.includes(this.tab)) this.tab = 'holdings' },
    ccy (v) { localStorage.setItem(storageKey + 'currency', v) },
    hidden (v) { localStorage.setItem(storageKey + 'hidden', v ? '1' : '0') },
    search () { this.category = '' },
    filter () { this.category = '' },
    portfolio () { this.category = '' },
    paper () {
      this.marksFailed = false
      this.refreshMarks()
      this.flowSaved = false
      this.cashLog = false
    }
  },
  activated () {
    this.paused = false
    if (this.state && !this.modal) this.run()
  },
  deactivated () { this.paused = true },
  mounted () {
    this.run()
    this.timer = setInterval(() => {
      if (this.paused || document.hidden || this.modal || this.loading) return
      this.now = clock()
      if (!this.state) return
      if (this.refreshingVersion != null) return
      if (this.state.busy || this.state.pending || this.now - this.lastCheck >= 300) this.run()
      else this.refreshMarks()
    }, 10000)
  },
  beforeDestroy () { clearInterval(this.timer) },
  beforeUnmount () { clearInterval(this.timer) },
  methods: {
    tr (k, params = {}) { return this.$t('assetHome.' + k, params) },
    label (k) { return this.$te('assetHome.' + k) ? this.tr(k) : k || '—' },
    assetName (key) {
      const i = key.indexOf(':')
      return i < 0 ? key : key.slice(i + 1) + ' · ' + this.label(key.slice(0, i))
    },
    fmt (n, digits = 2) {
      if (this.hidden) return '••••'
      return n == null || !Number.isFinite(Number(n)) ? '—' : Number(n).toLocaleString(this.locale, { maximumFractionDigits: digits, minimumFractionDigits: digits === 2 ? 2 : 0 })
    },
    money (n) {
      const rate = this.ccy === 'USD' ? 1 : this.snap.rates && this.snap.rates[this.ccy]
      return this.fmt(n == null || !rate ? null : n / rate)
    },
    pct (n) {
      if (!Number.isFinite(n) || this.hidden) return this.fmt(null)
      const percent = n * 100
      if (percent !== 0 && Math.abs(percent) < 0.0001) return (percent < 0 ? '>' : '<') + this.fmt(Math.sign(percent) * 0.0001, 4) + '%'
      return this.fmt(percent, percent && Math.abs(percent) < 0.01 ? 4 : 2) + '%'
    },
    tint (v) { return this.hidden ? '' : v > 0 ? 'plus' : v < 0 ? 'minus' : '' },
    time (n) { return n ? new Date(n * 1000).toLocaleString(this.locale) : '—' },
    observed (a) { return (this.snap.accounts || []).find(s => s.id === a.id) || {} },
    paperAccount (a) { return a.paper || this.observed(a).paper },
    typeLabel (type) { return this.tr(type === 'Crypto' ? 'spot' : type) },
    typeColor (type) { return categoryColor(type) },
    jump (tab) {
      this.tab = tab
      this.$nextTick(() => this.$refs.workspace?.scrollIntoView({ block: 'start' }))
    },
    showAccount (id, symbol = '') {
      this.category = ''
      this.jump('holdings')
      this.portfolio = ''
      this.search = symbol
      this.filter = !symbol && this.filter === id ? '' : id
    },
    switchScope (paper) {
      if (this.paper === paper) return
      this.paper = paper
      this.filter = ''
      this.category = ''
      this.search = ''
      this.portfolio = ''
      this.showResiduals = false
    },
    selectScope () {
      if (this.accounts.length && !this.mixed) this.switchScope(!!this.counts[1])
    },
    selectEntryTab (picture) {
      if (this.loading || !this.addingPosition || this.picture === picture) return
      this.issueKey = ''
      this.form.consent = false
      this.picture = picture
      this.$nextTick(() => this.$refs.dialog?.querySelector('[role="tab"][aria-selected="true"]')?.focus())
    },
    resetImport () {
      this.rows = []
      this.image = null
      this.issueKey = ''
      this.form.consent = false
    },
    editImport (index, field, value) {
      const row = { ...this.rows[index], [field]: value }
      if (this.picture && (field === 'market' || field === 'symbol')) {
        if (row.market === 'Crypto') {
          const pair = row.symbol?.toUpperCase().split('/') || []
          row.currency = pair[1] || (field === 'symbol' ? row.currency : '')
        } else {
          row.currency = ({ USStock: 'USD', CNStock: 'CNY', HKStock: 'HKD' })[row.market] || ''
        }
      }
      this.rows.splice(index, 1, row)
    },
    startHolding (paper) {
      this.paper = paper
      this.open('save')
    },
    switchEntry (paper) {
      this.issueKey = ''
      this.paper = paper
      const form = { ...this.form, account: this.writable[0]?.id || '', paper }
      if (!form.account) form.newAccount = this.accountName
      else delete form.newAccount
      this.form = form
    },
    bindingName (id) {
      const item = this.available.find(a => a.id === id)
      return item ? item.name || item.exchange_id : ''
    },
    activityName (event) {
      const position = event.after || event.before || {}
      const account = this.analysisAccounts.find(a => a.id === (event.account || position.account))
      const name = account ? this.accountLabel(account) : event.name
      const target = event.action === 'transfer' && event.to
      return [name, position.symbol].filter(Boolean).join(' · ') + (target ? ' → ' + target : '')
    },
    accountLabel (a) {
      const id = this.providers.get(a.id)
      if (!id) return a.name || this.tr('legacy')
      const brand = CRYPTO_SIGNUP_CARDS.find(c => c.id === id)?.name
      if (!brand) return a.name || id
      if (a.name.toLowerCase() === id || a.name.toLowerCase() === brand.toLowerCase()) return brand
      return a.name.toLowerCase().startsWith(id) ? a.name : brand + ' · ' + a.name
    },
    accountStatus (a) {
      if (a.enabled === false) return 'disable'
      const s = this.observed(a)
      if (a.kind === 'manual' && s.partial) return 'partial'
      if (s.stale && s.observed) return 'cached'
      if (s.reason) return s.reason
      if (s.stale) return 'partial'
      if (s.marginMissing) return 'swapPartial'
      if (s.partial) return 'partial'
      if (s.marginUSD != null) return 'splitBalance'
      if (s.equity != null && s.rows.some(r => r.contract)) return 'combinedBalance'
      return s.observed ? 'fresh' : 'pending'
    },
    open (op, row = {}) {
      this.issueKey = ''
      this.rows = []
      this.image = null
      const owner = (this.manual.find(a => a.paper === this.paper) || {}).id || ''
      const common = { account: owner, currency: 'USD', consent: false }
      const forms = {
        account: { kind: 'manual', name: '', group: '', paper: this.paper },
        save: { market: 'USStock', side: 'long', symbol: '', quantity: '', cost: '', date: '', group: '', sector: '', note: '' },
        flow: { action: 'deposit', account: (this.effective[0] || {}).id || '', amount: '', to: '' },
        settings: {
          ...this.preferences[0],
          reportCurrency: this.ccy,
          reportTime: this.book?.reportTime || this.reportTime,
          reportTimeZone: this.book?.reportTimeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
          paperNotifications: { ...this.preferences[1] },
          reportChannels: [...(this.state?.delivery?.selected || ['browser'])]
        }
      }
      const form = { ...common, ...forms[op], ...row }
      if (op === 'save') {
        delete form.price
        delete form.mark
        delete form.markAt
        delete form.markSource
      }
      if (op === 'delete') form.removeEmptyAccount = false
      if (op === 'removeAccount') form.confirmPositions = false
      this.picture = false
      if (['save', 'import'].includes(op) && !form.account) {
        form.newAccount = this.accountName
        form.paper = this.paper
      }
      this.form = form
      if (op === 'save' && row.account) {
        const owner = this.manual.find(a => a.id === row.account)
        if (owner) this.paper = owner.paper
      }
      this.modal = op
      this.$nextTick(() => {
        const dialog = this.$refs.dialog
        if (!dialog) return
        if (!dialog.open) dialog.showModal()
        else dialog.querySelector('input,select,button')?.focus()
      })
    },
    close () {
      this.selectScope()
      if (this.$refs.dialog) this.$refs.dialog.close()
      this.modal = ''
      this.issueKey = ''
      this.rows = []
      this.image = null
      this.form = {}
    },
    async submit () {
      const op = this.importing ? 'import' : this.modal
      const data = { ...this.form, locale: this.locale }
      if (op === 'flow') data.paper = this.paper
      if (op === 'save' && data.market === 'Cash') Object.assign(data, { cost: null, side: 'long' })
      if (op === 'delete' && data.removeEmptyAccount && this.lastEntryAccount) {
        return this.run('removeAccount', { id: this.lastEntryAccount.id, positionCount: 1, confirmPositions: true })
      }
      if (op === 'removeAccount') {
        data.positionCount = this.removalRows.length
        if (data.positionCount && !data.confirmPositions) return
      }
      if (op === 'import') {
        if (!this.canImport) return
        const target = data.account ? {} : { newAccount: data.newAccount, paper: this.paper }
        return this.run(op, { ...target, rows: this.preview })
      }
      return this.run(op, data)
    },
    async upload (event) {
      const file = event.target.files[0]
      event.target.value = ''
      if (!file || this.loading) return
      this.resetImport()
      try {
        if (this.picture) {
          if (!['image/png', 'image/jpeg'].includes(file.type)) throw new Error('invalid')
          if (file.size > 15000000) throw new Error('limit')
          this.image = file
        } else {
          this.loading = true
          this.rows = await (await import('./importer')).readSheet(file, this.tr)
        }
      } catch (e) { this.issueKey = e.message === 'limit' ? 'limit' : 'invalid' } finally { this.loading = false }
    },
    async request (body) {
      const response = await query(body)
      if (!response || response.code !== 1) throw new Error(response && response.msg)
      const data = response.data
      if (body?.op === 'extract') return data
      const records = value => Array.isArray(value) && value.every(row => row && typeof row === 'object' && !Array.isArray(row))
      const marks = body?.op === 'marks'
      const accounts = marks ? data?.accounts : data?.snapshot?.accounts
      if ((marks || accounts != null) && (!records(accounts) || accounts.some(account => !records(account.rows)))) {
        throw new Error('unavailable')
      }
      if (marks) {
        if (!data.totals || typeof data.totals !== 'object' || Array.isArray(data.totals)) throw new Error('unavailable')
        return data
      }
      if (!records(data?.config?.accounts) || !records(data.config.positions) || !records(data.credentials) ||
          [data.events, data.history, data.paperHistory, data.strategies].some(rows => rows != null && !records(rows))) {
        throw new Error('unavailable')
      }
      return data
    },
    quoteInfo (row) {
      if (row.mark == null) return this.tr('unpriced')
      const stamp = row.markAt > 1e12 ? row.markAt / 1000 : row.markAt
      const source = row.markSource === 'broker' ? this.tr('api') : row.markSource
      return [row.cached && this.tr('cached'), source, stamp && this.time(stamp)].filter(Boolean).join(' · ')
    },
    async refreshMarks () {
      if (!this.state || this.state.pending || this.state.busy || this.refreshingVersion != null ||
          this.paused || document.hidden ||
          !this.positions.some(r => r.editable && !['Cash', 'Fund', 'Other'].includes(r.market))) return
      if (this.marking) {
        this.marksQueued = true
        return
      }
      const { version } = this.state
      const paper = this.paper
      this.marking = true
      try {
        const result = await this.request({ op: 'marks', version, paper })
        if (this.state.version !== version || this.paper !== paper || this.loading) return
        if (result.version !== version || this.snap.at !== result.at) {
          if (result.version > version || result.at > this.snap.at) this.lastCheck = 0
          return
        }
        const marks = new Map(result.accounts.map(a => [a.id, a]))
        const accounts = this.accounts.map(a => marks.get(a.id) || a)
        this.state.snapshot = { ...this.snap, accounts, ...(paper ? { paper: result.totals } : result.totals) }
        this.marksFailed = false
      } catch (e) {
        if (this.state.version === version && this.paper === paper) {
          this.marksFailed = true
          if (e.response?.status === 409 || ['pending', 'conflict'].includes(e.message)) this.lastCheck = 0
        }
      } finally {
        this.marking = false
        const queued = this.marksQueued
        this.marksQueued = false
        if (queued && (this.state?.version !== version || this.paper !== paper)) await this.refreshMarks()
      }
    },
    async refreshSnapshot (version) {
      if (this.refreshingVersion === version) return
      this.refreshingVersion = version
      try {
        const next = await this.request({ op: 'refresh' })
        if (this.state.version !== version || next.version < version) return
        if (next.version === version && this.snap.at && next.snapshot?.at < this.snap.at) return
        if (this.loading || (this.modal && next.version !== version)) {
          this.lastCheck = 0
          return
        }
        this.state = next
        if (!this.modal) this.selectScope()
      } finally {
        if (this.refreshingVersion === version) {
          this.refreshingVersion = null
          if (this.state?.version > version && this.state.busy &&
              !this.loading && !this.modal && !this.paused && !document.hidden) await this.run()
        }
      }
    },
    askBrief () {
      this.openResearch(this.tr('briefPrompt', { scope: this.tr(this.paper ? 'signal' : 'live') }))
    },
    reviewPortfolio () {
      this.openResearch(this.tr('reviewPrompt', {
        scope: this.tr(this.paper ? 'signal' : 'live'),
        market: this.tr('allMarkets'),
        shock: -10
      }))
    },
    openResearch (prompt) {
      const key = 'qd_copilot_review_' + Date.now()
      sessionStorage.setItem(key, prompt)
      this.$router.push({ path: pages.research, query: { fromPortfolio: '1', holdingScope: this.paper ? 'paper' : 'live', copilotPromptKey: key } })
    },
    async run (op, data = {}) {
      if (this.loading) return
      this.loading = true
      this.issueKey = ''
      try {
        if (op === 'extract') {
          if (!this.form.consent || !this.image) return
          const image = await screenshotData(this.image)
          const result = await this.request({ op, image, consent: true })
          if (!result?.rows?.length) throw new Error('noHoldings')
          this.rows = result.rows.map(r => ({ ...r, side: r.side || 'long' }))
          this.image = null
          this.form.consent = false
          this.$nextTick(() => this.$refs.dialog?.querySelector('.form-scroll')?.scrollTo(0, 0))
          return
        }
        const version = this.state && this.state.version
        const knownEpochs = ['save', 'import', 'delete', 'removeAccount', 'rename', 'toggle'].includes(op)
          ? this.state?.epochs
          : undefined
        const next = await this.request(op ? { ...data, version, op, knownEpochs } : undefined)
        if (knownEpochs && next.history === null) next.history = this.state.history
        if (knownEpochs && next.paperHistory === null) next.paperHistory = this.state.paperHistory
        if (op === 'flow') this.flowVersion = version + 1
        this.state = next
        if (this.filter && !next.config.accounts.some(a => a.id === this.filter && a.enabled) && this.filter !== 'legacy') this.filter = ''
        this.lastCheck = clock()
        this.selectScope()
        if (op && op !== 'refresh') {
          this.close()
          this.flowSaved = op === 'flow'
          if (this.flowSaved) {
            this.cashLog = true
            this.jump('journal')
          }
          if (op === 'account') this.tab = 'holdings'
          if (op === 'import' || (op === 'save' && !data.id)) {
            const owner = this.book.accounts.find(a => a.id === (op === 'save' ? data.account : data.rows[0].account))
            this.paper = data.newAccount ? data.paper : !!owner?.paper
            this.category = ''
            this.aggregate = false
            this.filter = ''
            this.portfolio = ''
            this.search = ''
            this.tab = 'holdings'
          }
        }
        const expired = !op && this.hasSource && clock() - (this.snap.at || 0) >= 300
        if (op !== 'refresh' && !next.busy && (next.needsSync || next.pending || expired)) {
          this.refreshSnapshot(next.version).catch(() => {
            if (this.state?.version === next.version && !this.modal) this.issueKey = 'unavailable'
          })
        }
        this.now = clock()
        this.marksFailed = false
        if (!next.pending && next.snapshot?.accounts?.length && (!op || op === 'import' || (op === 'save' && this.positions.some(r => r.editable && r.mark == null)))) {
          const paper = this.paper
          this.refreshMarks().catch(() => {
            if (this.state === next && this.paper === paper) this.marksFailed = true
          })
        }
        if (op === 'import') this.$nextTick(() => this.$refs.workspace?.scrollIntoView({ block: 'nearest' }))
      } catch (e) {
        const reason = e.response?.data?.data?.reason || e.backendMessage || e.message
        this.issueKey = ['conflict', 'invalid', 'duplicate', 'notEmpty', 'limit', 'insufficient', 'fx', 'aiUnavailable', 'noHoldings', 'pending'].includes(reason) ? reason : 'unavailable'
        if (reason === 'limit' && ['account', 'save', 'import', 'flow'].includes(op)) this.issueKey = 'bookLimit'
        if (this.issueKey === 'conflict') {
          if (this.modal) this.close()
          this.state = await this.request().catch(() => this.state)
          this.issueKey = 'conflict'
        }
      } finally { this.loading = false }
    },
    manageAccount (account) {
      const item = this.scopeAccounts.find(a => a.id === account.id)
      if (!item) return this.open('scope')
      if (item.kind !== 'api') return this.open('rename', { id: item.id, name: item.name, group: item.group })
      if (this.modal) this.close()
      this.full = false
      this.$router.push({ path: pages.manage, query: { provider: this.providers.get(item.id), credential: String(item.credential) } })
    },
    go (key, row) {
      if (this.modal) this.close()
      this.full = false
      const params = row ? { market: row.market, symbol: row.symbol, market_type: row.contract ? 'swap' : 'spot', fromPortfolio: '1' } : {}
      if (key === 'research' && typeof row?.paper === 'boolean') params.holdingScope = row.paper ? 'paper' : 'live'
      if (!mobile && key === 'research' && row) {
        params.copilotPromptKey = 'qd_copilot_portfolio_' + Date.now()
        sessionStorage.setItem(params.copilotPromptKey, row.symbol + ' · ' + this.tr('researchHint'))
      }
      this.$router.push({ path: pages[key], query: params })
    }
  }
}
