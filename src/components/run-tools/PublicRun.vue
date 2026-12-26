<template>
  <main class="run-public" :lang="locale" :dir="locale === 'ar-SA' ? 'rtl' : 'ltr'" :class="{ 'rp-dark': dark }">
    <header class="rp-top">
      <div class="rp-wrap rp-row">
        <a class="rp-brand" :href="visitUrl" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">
          <img src="@/assets/slogo.png" alt="">QuantDinger
        </a>
        <span class="rp-kicker">{{ $t('runTools.public') }}</span>
        <span class="rp-read">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
          {{ $t('runTools.readonly') }}
        </span>
        <select-lang class="rp-language" />
        <a class="rp-visit" :href="visitUrl" rel="noopener noreferrer" referrerpolicy="no-referrer" target="_blank">
          {{ $t('runTools.visit') }}
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 18 18 6M6 6h12v12"/></svg>
        </a>
        <button
          type="button"
          class="rp-toggle"
          :aria-label="$t('runTools.theme')"
          :title="$t('runTools.theme')"
          :aria-pressed="dark"
          @click="toggleTheme">
          <svg v-if="dark" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>
          </svg>
          <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z"/></svg>
        </button>
      </div>
    </header>
    <article class="rp-wrap">
      <div v-if="!item || item.pending" class="rp-panel rp-message" role="status">
        {{ t(error ? 'unavailable' : item ? 'pending' : 'loading') }}
        <button v-if="error" type="button" @click="load">{{ $t('runTools.retry') }}</button>
      </div>
      <template v-else>
        <div class="rp-intro">
          <div class="rp-title">
            <h1>{{ item.name || $t('runTools.public') }}</h1>
            <span class="rp-status" :class="{ 'rp-up': item.running }">{{ t(item.running ? 'running' : 'inactive') }}</span>
          </div>
          <div class="rp-meta">
            <div v-if="item.author && item.author.name" class="rp-byline">
              <span class="rp-avatar" aria-hidden="true">
                <img v-if="avatar" :src="avatar" alt="" referrerpolicy="no-referrer" @error="failedAvatar = avatar">
                <span v-else>{{ initial }}</span>
              </span>
              <span>{{ $t('runTools.sharedBy') }}</span>
              <bdi>{{ item.author.name }}</bdi>
            </div>
            <span class="rp-asof">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
              {{ $t('runTools.asOf') }} <time :datetime="item.asOf">{{ date(item.asOf) }}</time>
            </span>
          </div>
        </div>
        <section v-if="hasPerformance || hasSidebar" class="rp-panel rp-overview" :class="{ 'rp-split': splitOverview }">
          <div v-if="hasPerformance" class="rp-main">
            <div v-if="headline" class="rp-headline">
              <small>{{ t(headline) }}</small>
              <strong :class="['pnl', 'returnPct'].includes(headline) ? tone(item[headline]) : ''">
                <bdi>{{ headline === 'currentEquity' ? metric('capital', item.capital + item.pnl) : metric(headline, item[headline]) }}</bdi>
                <span v-if="['capital', 'currentEquity', 'pnl'].includes(headline)">{{ item.currency }}</span>
              </strong>
            </div>
            <div v-if="otherMetrics.length || item.stats" class="rp-metrics">
              <div v-for="k in otherMetrics" :key="k">
                <small>{{ t(k) }}</small>
                <strong :class="['pnl', 'returnPct'].includes(k) ? tone(item[k]) : ''">
                  <bdi>{{ metric(k, item[k]) }}</bdi>
                  <span v-if="['capital', 'pnl'].includes(k)">{{ item.currency }}</span>
                </strong>
              </div>
              <div v-if="item.stats">
                <small>{{ $t('runTools.stats') }}</small>
                <strong>{{ item.stats.closed ? percent(item.stats.wins * 100 / item.stats.closed) : '—' }}
                  <span> / {{ item.stats.closed }}</span>
                </strong>
              </div>
            </div>
            <div v-if="item.curve" class="rp-chart">
              <div class="rp-row rp-chart-head">
                <h2>{{ $t('runTools.curve') }}</h2>
                <div v-if="periods.length" class="rp-periods" role="group" :aria-label="$t('runTools.curve')">
                  <button
                    v-for="period in periods.concat(0)"
                    :key="period"
                    type="button"
                    :aria-pressed="String(activeHours === period)"
                    @click="setPeriod(period)">{{ periodLabel(period) }}</button>
                </div>
              </div>
              <div v-if="cursor" class="rp-row rp-chart-info">
                <span class="rp-hover"><bdi :class="tone(cursor[1])">{{ percent(cursor[1], true) }}</bdi>
                  <time>{{ date(cursor[0]) }}</time>
                </span>
                <small class="rp-samples">{{ $t('runTools.samples') }} {{ visibleCurve.length }}</small>
              </div>
              <template v-if="chart">
                <div
                  class="rp-plot"
                  :class="tone(visibleCurve[visibleCurve.length - 1][1])"
                  role="slider"
                  tabindex="0"
                  :aria-label="$t('runTools.curve')"
                  :aria-valuemin="1"
                  :aria-valuemax="visibleCurve.length"
                  :aria-valuenow="cursorIndex + 1"
                  :aria-valuetext="date(cursor[0]) + ' ' + percent(cursor[1])"
                  @pointermove="seek"
                  @pointerdown="seek"
                  @pointerleave="focusIndex = null"
                  @blur="focusIndex = null"
                  @keydown.left.prevent="focusIndex = Math.max(0, cursorIndex - 1)"
                  @keydown.right.prevent="focusIndex = Math.min(visibleCurve.length - 1, cursorIndex + 1)"
                  @keydown.home.prevent="focusIndex = 0"
                  @keydown.end.prevent="focusIndex = visibleCurve.length - 1">
                  <div v-for="line in chart.grid" :key="line.y" class="rp-gridline" :style="{ top: line.y + '%' }">
                    <span>{{ line.text }}</span>
                  </div>
                  <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                    <defs>
                      <linearGradient id="rp-fill" x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0%" stop-color="currentColor" stop-opacity=".2"/>
                        <stop offset="100%" stop-color="currentColor" stop-opacity=".01"/>
                      </linearGradient>
                    </defs>
                    <polygon :points="chart.line + ' 100,100 0,100'" fill="url(#rp-fill)"/>
                    <polyline
                      :points="chart.line"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linejoin="round"
                      fill="none"
                      vector-effect="non-scaling-stroke"/>
                  </svg>
                  <i v-if="focusIndex !== null" class="rp-rule" :style="{ left: chart.points[cursorIndex].x + '%' }"/>
                  <i class="rp-dot" :style="{ left: chart.points[cursorIndex].x + '%', top: chart.points[cursorIndex].y + '%' }"/>
                </div>
                <div class="rp-axis"><span v-for="(tick, i) in chart.ticks" :key="i">{{ tick }}</span></div>
              </template>
              <div v-else class="rp-empty">{{ $t('runTools.few') }}</div>
            </div>
          </div>
          <button
            v-if="hasPerformance && hasSidebar && tabs.length"
            type="button"
            class="rp-more"
            aria-controls="rp-side"
            :aria-expanded="String(sideOpen)"
            @click="sideOpen = !sideOpen">
            <span>
              <template v-if="hasPositions">{{ $t('runTools.positionMix') }}</template>
              <template v-if="hasPositions && hasModelInfo"> · </template>
              <template v-if="hasModelInfo">{{ $t('runTools.ai') }}</template>
            </span>
            <a-icon :type="sideOpen ? 'up' : 'down'" aria-hidden="true" />
          </button>
          <div v-if="hasSidebar" id="rp-side" class="rp-side">
            <PositionMix v-if="hasPositions" :rows="item.positions" :locale="locale" />
            <aside v-if="hasModelInfo" class="rp-ai">
              <h2 class="rp-row">
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="3"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3"/></svg>
                {{ $t('runTools.ai') }}
              </h2>
              <div v-if="item.model"><small>{{ $t('runTools.model') }}</small><b>{{ item.model }}</b></div>
              <div v-if="item.settings"><small>{{ $t('runTools.settings') }}</small><b>{{ $t('runTools.loss') }} <span v-if="item.settings.managed">{{ $t('runTools.managed') }}</span> <bdi v-if="item.settings.drawdown">{{ percent(item.settings.drawdown) }}</bdi> · {{ t(item.settings.frequency) }}</b></div>
              <div v-if="item.summary"><small>{{ $t('runTools.summary') }}</small><b>{{ t(item.summary.action) }} · {{ t(item.summary.factor) }}</b></div>
            </aside>
          </div>
        </section>
        <div v-if="tabs.length" class="rp-panel rp-records">
          <div class="rp-tabs" role="tablist" :aria-label="$t('runTools.runDetails')" @keydown="navigateTabs">
            <button
              v-for="key in tabs"
              :id="'tab-' + key"
              :key="key"
              type="button"
              role="tab"
              :aria-controls="'panel-' + key"
              :aria-selected="String(activeTab === key)"
              :tabindex="activeTab === key ? 0 : -1"
              @click="selectedTab = key">
              {{ key === 'trades' && item.earlierTrades ? $t('runTools.latestWindow') : t(key) }}
              <span class="rp-badge">{{ item[key].length }}</span>
            </button>
          </div>
          <section
            v-if="item.decisions"
            v-show="activeTab === 'decisions'"
            id="panel-decisions"
            class="rp-decisions"
            role="tabpanel"
            aria-labelledby="tab-decisions"
            tabindex="0">
            <small v-if="item.decisions.length" class="rp-hint">{{ $t('runTools.decisionHint') }}</small>
            <div v-if="!item.decisions.length" class="rp-empty">{{ $t('runTools.empty') }}</div>
            <template v-else>
              <HistoryList :key="$route.params.token" :rows="item.decisions" :names="names" :page-size="pageSize" published>
                <template #summary="{ entry }">
                  <span class="rp-row rp-decision">
                    <b :class="{ 'rp-down': entry.action === 'failed' }">{{ t(entry.action === 'failed' ? 'planFailed' : entry.action === 'discarded' ? 'expiredPlan' : entry.action) }}</b>
                    <span class="rp-badge">{{ t(entry.trigger === 'retry' ? 'retryReview' : entry.trigger) }}</span>
                    <time :datetime="entry.at">{{ date(entry.at) }}</time>
                  </span>
                </template>
                <template #details="{ entry }">
                  <div v-if="entry.factor || entry.count != null" class="rp-row rp-evidence">
                    <span v-if="entry.factor">{{ t(entry.factor) }}</span>
                    <small v-if="entry.count != null">{{ $t('runTools.screened') }} {{ entry.count }}</small>
                  </div>
                  <p v-if="entry.issue || entry.action === 'failed'" class="rp-review-text">{{ t(entry.issue || 'historyNoReason') }}</p>
                  <p v-if="entry.analysis && entry.analysis.outlook" class="rp-review-text" dir="auto">{{ entry.analysis.outlook }}</p>
                  <div v-if="entry.changes.length" class="rp-targets">
                    <span v-for="change in entry.changes" :key="change.symbol">
                      <bdi>{{ security(change.symbol) }}</bdi>
                      <bdi dir="ltr"><template v-if="change.before != null">{{ percent(change.before) }} </template>→ <b :class="change.before == null ? '' : tone(change.target - change.before)">{{ percent(change.target) }}</b></bdi>
                    </span>
                  </div>
                  <div v-if="entry.analysis" class="rp-analysis">
                    <p v-if="entry.analysis.lesson"><b>{{ $t('runTools.review') }}</b> · <bdi>{{ entry.analysis.lesson }}</bdi></p>
                    <div v-for="(order, i) in entry.analysis.orders" :key="i" class="rp-row rp-evidence">
                      <bdi>{{ security(order.symbol) }}</bdi><b :class="{ 'rp-up': order.label === 'orderFilled' }">{{ t(order.label) }}</b>
                      <bdi v-if="order.filled > 0" dir="ltr">{{ number(order.filled, 0, 10) }} × {{ price(order.price) }}</bdi>
                    </div>
                    <div v-if="entry.analysis.minutes || entry.analysis.watch.length || entry.analysis.levels.length" class="rp-row rp-evidence">
                      <small v-if="entry.analysis.minutes">{{ $t('runTools.manager_review') }} · {{ entry.analysis.minutes }} {{ $t('runTools.min') }}</small>
                      <small v-if="entry.analysis.watch.length || entry.analysis.levels.length">{{ $t('runTools.review_wakeLevels') }}</small>
                      <bdi v-for="alert in entry.analysis.watch" :key="alert[0]" class="rp-badge" dir="ltr">{{ security(alert[0]) }} ±{{ percent(alert[1]) }}</bdi>
                      <bdi v-for="level in entry.analysis.levels" :key="level[0] + level[1]" class="rp-badge" dir="ltr">{{ security(level[0]) }} {{ level[1] === 'above' ? '≥' : '≤' }} {{ price(level[2]) }}</bdi>
                    </div>
                    <details v-if="entry.analysis.reasons.length" class="rp-reasons">
                      <summary>{{ $t('runTools.perSymbol') }} · {{ entry.analysis.reasons.length }}</summary>
                      <div v-for="(reason, i) in entry.analysis.reasons" :key="i"><strong><bdi>{{ reason[0] }}</bdi><small v-if="names[reason[0]]" dir="auto">{{ names[reason[0]] }}</small></strong><bdi>{{ reason[1] }}</bdi></div>
                    </details>
                  </div>
                </template>
              </HistoryList>
            </template>
          </section>
          <section
            v-for="k in lists"
            v-show="activeTab === k"
            :id="'panel-' + k"
            :key="k"
            :class="'rp-' + k"
            role="tabpanel"
            :aria-labelledby="'tab-' + k"
            tabindex="0">
            <small v-if="item.currency && (k === 'trades' ? detailed : positionDetails)" class="rp-currency">{{ item.currency }}</small>
            <div v-if="item[k].length && (k === 'trades' ? detailed : positionDetails)" class="rp-columns" :class="{ 'rp-trade': k === 'trades' }" aria-hidden="true">
              <span v-for="field in columns[k]" :key="field">{{ t(field) }}</span>
            </div>
            <div v-if="!item[k].length" class="rp-empty">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 14 6 5h12l4 9v5H2zm0 0h6l2 2h4l2-2h6"/></svg>
              {{ $t('runTools.empty') }}
            </div>
            <template v-else-if="k === 'positions' && positionDetails">
              <div v-for="row in positionRows" :key="row.symbol + row.side" class="rp-fill">
                <div class="rp-fill-id">
                  <div class="rp-instrument">
                    <bdi>{{ row.symbol }}</bdi>
                    <span class="rp-badge" :class="actionTone(row.side)">{{ label(row.side) }}</span>
                  </div>
                  <span v-if="names[row.symbol]" class="rp-company" dir="auto">{{ names[row.symbol] }}</span>
                  <small v-if="row.weight != null">{{ $t('runTools.weight') }} {{ percent(row.weight) }}</small>
                  <time v-if="row.updatedAt" :datetime="row.updatedAt">{{ date(row.updatedAt) }}</time>
                </div>
                <div><small>{{ $t('runTools.positionQuantity') }}</small><bdi>{{ number(row.quantity, 0, 10) }}</bdi></div>
                <div><small>{{ $t('runTools.entryPrice') }}</small><bdi>{{ price(row.entryPrice) }}</bdi></div>
                <div><small>{{ $t('runTools.markPrice') }}</small><bdi>{{ price(row.markPrice) }}</bdi></div>
                <div><small>{{ $t('runTools.marketValue') }}</small><bdi>{{ amount(row.marketValue) }}</bdi></div>
                <div><small>{{ $t('runTools.floating') }}</small><bdi :class="tone(row.unrealizedPnl)">{{ amount(row.unrealizedPnl, true) }}</bdi>
                  <small v-if="row.changePct != null"><bdi :class="tone(row.changePct)">{{ percent(row.changePct, true) }}</bdi></small>
                </div>
              </div>
            </template>
            <template v-else-if="k === 'trades' && detailed">
              <div v-for="(row, index) in tradeRows" :key="index" class="rp-fill rp-trade">
                <div class="rp-fill-id">
                  <div class="rp-instrument">
                    <bdi>{{ row.symbol }}</bdi>
                    <span class="rp-badge" :class="actionTone(row.action)">{{ label(row.action) }}</span>
                  </div>
                  <span v-if="names[row.symbol]" class="rp-company" dir="auto">{{ names[row.symbol] }}</span>
                  <time :datetime="row.at">{{ date(row.at) }}</time>
                </div>
                <div><small>{{ $t('runTools.fillPrice') }}</small><bdi>{{ price(row.price) }}</bdi></div>
                <div><small>{{ $t('runTools.quantity') }}</small><bdi>{{ row.quantity == null ? '—' : number(row.quantity, 0, 10) }}</bdi></div>
                <div><small>{{ $t('runTools.notional') }}</small><bdi>{{ amount(row.notional) }}</bdi></div>
                <div><small>{{ $t('runTools.fee') }}</small><bdi>{{ amount(row.fee) }}</bdi></div>
                <div><small>{{ $t('runTools.grossPnl') }}</small><bdi :class="tone(row.grossPnl)">{{ entryTrade(row) ? $t('runTools.opening') : amount(row.grossPnl, true) }}</bdi></div>
                <div><small>{{ $t('runTools.impact') }}</small><bdi :class="tone(row.netImpact)">{{ amount(row.netImpact, true) }}</bdi></div>
              </div>
              <p class="rp-accounting">{{ $t('runTools.impactNote') }}</p>
            </template>
            <template v-else>
              <div v-for="(row, index) in (k === 'trades' ? tradeRows : positionRows)" :key="index" class="rp-line">
                <div><bdi>{{ row.symbol }}</bdi><span v-if="names[row.symbol]" class="rp-company" dir="auto">{{ names[row.symbol] }}</span></div>
                <span class="rp-badge" :class="actionTone(row.side || row.action)">{{ label(row.side || row.action) }}</span>
                <bdi v-if="k === 'positions'">{{ row.weight == null ? '—' : percent(row.weight) }}</bdi>
                <template v-else>
                  <bdi>{{ price(row.price) }}</bdi><time :datetime="row.at">{{ date(row.at) }}</time>
                </template>
              </div>
            </template>
            <RecordPager
              :label="t(k)"
              :current="k === 'trades' ? tradePage : positionPage"
              :total="item[k].length"
              :page-size="pageSize"
              @change="turnPage(k, $event)"/>
          </section>
        </div>
        <RunProof v-if="item.proof" :key="$route.params.token" :frame="item" />
        <section class="rp-panel rp-join">
          <img src="@/assets/slogo.png" alt="" aria-hidden="true">
          <div>
            <h2>{{ $t('runTools.startTitle') }}</h2>
            <p>{{ $t('runTools.startText') }}</p>
          </div>
          <a :href="visitUrl" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">
            {{ $t('runTools.visit') }}
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 18 18 6M6 6h12v12"/></svg>
          </a>
        </section>
        <footer class="rp-legal">
          <h2>{{ $t('runTools.disclaimer') }}</h2>
          <p>{{ $t('runTools.noticeScope') }}</p>
          <p>{{ $t('runTools.noticeData') }}</p>
          <p>{{ $t('runTools.noticeRisk') }}</p>
        </footer>
      </template>
    </article>
  </main>
</template>

<script>
import SelectLang from '@/components/SelectLang'
import { TOGGLE_NAV_THEME } from '@/store/mutation-types'
import HistoryList from './HistoryList.vue'
import PositionMix from './PositionMix.vue'
import RunProof from './RunProof.vue'
import RecordPager from './RecordPager.vue'
import { callRun } from './client'

export default {
  name: 'PublicRun',
  components: { SelectLang, HistoryList, RunProof, RecordPager, PositionMix },
  data () {
    return {
      item: null,
      failedAvatar: '',
      error: false,
      requestNo: 0,
      timer: null,
      focusIndex: null,
      hours: 0,
      selectedTab: null,
      sideOpen: false,
      pageSize: 10,
      positionPage: 1,
      tradePage: 1,
      columns: {
        positions: ['security', 'positionQuantity', 'entryPrice', 'markPrice', 'marketValue', 'floating'],
        trades: ['security', 'fillPrice', 'quantity', 'notional', 'fee', 'grossPnl', 'impact']
      }
    }
  },
  computed: {
    visitUrl () {
      const ref = this.item?.referralCode
      if (!/^rs_[a-f0-9]{32}$/.test(ref)) return 'https://www.quantdinger.com/'
      return window.location.origin + window.location.pathname + '#/user/login?ref=' + encodeURIComponent(ref)
    },
    initial () { return Array.from(this.item?.author?.name || '')[0] || '' },
    avatar () {
      const url = this.item?.author?.avatar
      if (!url || url === this.failedAvatar) return ''
      const allowed = url === '/avatar2.jpg' ||
        /^https:\/\/avatars\.githubusercontent\.com\/u\/\d{1,16}(?:\?v=\d+)?$/.test(url) ||
        /^https:\/\/lh[3-6]\.googleusercontent\.com\/(?:a|a-)\/[A-Za-z0-9_=-]+$/.test(url)
      return allowed ? url : ''
    },
    locale () { return this.$i18n && this.$i18n.locale },
    dark () { return ['dark', 'realdark'].includes(this.$store.state.app.theme) },
    detailed () { return !!this.item.trades?.some(row => Object.prototype.hasOwnProperty.call(row, 'quantity')) },
    positionDetails () { return !!this.item.positions?.some(row => row.quantity != null) },
    hasModelInfo () { return !!(this.item.model || this.item.summary || this.item.settings) },
    names () {
      const labels = Object.create(null)
      for (const [symbol, names] of Object.entries(this.item?.symbolNames || {})) {
        labels[symbol] = names[this.locale] || names.en
      }
      return labels
    },
    positionPages () { return Math.ceil((this.item?.positions?.length || 0) / this.pageSize) },
    tradePages () { return Math.ceil((this.item?.trades?.length || 0) / this.pageSize) },
    positionRows () { return this.pageRows(this.item?.positions, this.positionPage) },
    tradeRows () { return this.pageRows(this.item?.trades, this.tradePage) },
    metrics () { return ['returnPct', 'pnl', 'capital', 'drawdown'].filter(k => this.item[k] != null) },
    lists () { return ['positions', 'trades'].filter(k => Array.isArray(this.item[k])) },
    headline () {
      if (Number.isFinite(this.item.capital) && Number.isFinite(this.item.pnl)) return 'currentEquity'
      return this.metrics[0]
    },
    otherMetrics () { return this.metrics.filter(key => key !== this.headline) },
    hasPerformance () { return !!(this.headline || this.item.stats || this.item.curve) },
    splitOverview () {
      return this.hasPerformance && this.hasPositions &&
        (this.hasModelInfo || this.item.positions.some(row => row.marketValue || row.weight))
    },
    hasPositions () { return !!this.item.positions?.length },
    hasSidebar () { return this.hasPositions || this.hasModelInfo },
    tabs () { return Array.isArray(this.item.decisions) ? [...this.lists, 'decisions'] : this.lists },
    activeTab () {
      if (this.tabs.includes(this.selectedTab)) return this.selectedTab
      return this.tabs.find(key => this.item[key].length) || this.tabs[0]
    },
    periods () {
      const curve = this.item.curve
      if (!curve || curve.length < 3) return []
      const end = Date.parse(curve[curve.length - 1][0])
      const start = Date.parse(curve[0][0])
      const previous = Date.parse(curve[curve.length - 2][0])
      return [6, 24, 168, 720, 2160, 8760].filter(hours => {
        const cutoff = end - hours * 3600000
        return cutoff > start && cutoff <= previous
      }).slice(-3)
    },
    activeHours () { return this.periods.includes(this.hours) ? this.hours : 0 },
    visibleCurve () {
      const curve = this.item.curve
      if (!this.activeHours) return curve
      const cutoff = Date.parse(curve[curve.length - 1][0]) - this.activeHours * 3600000
      return curve.slice(curve.findIndex(point => Date.parse(point[0]) >= cutoff))
    },
    chart () {
      const curve = this.visibleCurve
      if (!curve || curve.length < 2) return null
      const start = Date.parse(curve[0][0])
      const end = Date.parse(curve[curve.length - 1][0])
      if (!(end > start)) return null
      let lo = Infinity
      let hi = -Infinity
      for (const [, value] of curve) {
        lo = Math.min(lo, value)
        hi = Math.max(hi, value)
      }
      const span = hi - lo
      const unit = Math.pow(10, Math.floor(Math.log10(Math.max(span / 4, 0.0001))))
      const step = ([1, 2, 2.5, 5].find(n => n * unit >= span / 4) || 10) * unit
      const ceiling = Math.ceil(hi / step) * step
      const intervals = span ? Math.max(1, Math.ceil((ceiling - lo) / step - 1e-8)) : 0
      const grid = Array.from({ length: intervals + 1 }, (_, i) => ({
        y: span ? i * 100 / intervals : 50, text: this.percent(span ? ceiling - i * step : hi, false, true)
      }))
      const points = curve.map(([time, value]) => ({
        x: 100 * (Date.parse(time) - start) / (end - start),
        y: span ? (ceiling - value) / step * 100 / intervals : 50
      }))
      const ticks = [0, 0.25, 0.5, 0.75, 1].map(f => {
        const time = new Date(start + f * (end - start))
        const format = end - start < 86400000
          ? { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }
          : { month: 'short', day: 'numeric', ...(end - start < 345600000 ? { hour: '2-digit', hourCycle: 'h23' } : {}) }
        if (end - start >= 31536000000) format.year = 'numeric'
        return time.toLocaleString(this.locale, format)
      })
      return { points, grid, ticks, line: this.plotLine(points) }
    },
    cursorIndex () {
      const n = this.visibleCurve.length - 1
      return this.focusIndex === null ? n : Math.min(n, this.focusIndex)
    },
    cursor () { return this.chart ? this.visibleCurve[this.cursorIndex] : null }
  },
  watch: {
    positionPages (count) { this.positionPage = Math.min(this.positionPage, count || 1) },
    tradePages (count) { this.tradePage = Math.min(this.tradePage, count || 1) },
    '$route.params.token' () {
      this.item = null
      this.setPeriod(0)
      this.selectedTab = null
      this.sideOpen = false
      this.positionPage = 1
      this.tradePage = 1
      this.load()
    }
  },
  mounted () { this.load() },
  beforeDestroy () { this.requestNo++; clearTimeout(this.timer) },
  methods: {
    t (k) { return this.$t('runTools.' + k) },
    security (symbol) { return this.names[symbol] ? symbol + ' · ' + this.names[symbol] : symbol },
    pageRows (rows, page) { return (rows || []).slice((page - 1) * this.pageSize, page * this.pageSize) },
    plotLine (points) {
      // Limit SVG vertices only. Pointer and keyboard navigation retain every sample.
      const line = []
      const step = Math.ceil(points.length / 1000)
      for (let i = 0; i < points.length; i += step) {
        const end = Math.min(i + step, points.length) - 1
        let high = i
        let low = i
        for (let j = i + 1; j <= end; j++) {
          if (points[j].y < points[high].y) high = j
          if (points[j].y > points[low].y) low = j
        }
        for (const index of new Set([i, Math.min(low, high), Math.max(low, high), end])) {
          const { x, y } = points[index]
          line.push(x.toFixed(4) + ',' + y.toFixed(4))
        }
      }
      return line.join(' ')
    },
    navigateTabs (event) {
      const count = this.tabs.length
      const index = this.tabs.indexOf(this.activeTab)
      const step = this.locale === 'ar-SA' ? -1 : 1
      const targets = { Home: 0, End: count - 1, ArrowLeft: index - step, ArrowRight: index + step }
      if (!Object.prototype.hasOwnProperty.call(targets, event.key)) return
      event.preventDefault()
      this.selectedTab = this.tabs[(targets[event.key] + count) % count]
      this.$nextTick(() => this.$el.querySelector('[role="tab"][aria-selected="true"]')?.focus())
    },
    setPeriod (hours) {
      this.hours = hours
      this.focusIndex = null
    },
    periodLabel (hours) {
      if (!hours) return this.$t('runTools.historyAll')
      const unit = hours < 24 ? 'hour' : 'day'
      return (hours < 24 ? hours : hours / 24).toLocaleString(this.locale, { style: 'unit', unit, unitDisplay: 'narrow' })
    },
    turnPage (key, page) {
      if (key === 'positions') this.positionPage = page
      else this.tradePage = page
      this.$nextTick(() => this.$el.querySelector('.rp-records')?.scrollIntoView({ block: 'start' }))
    },
    toggleTheme () { this.$store.commit(TOGGLE_NAV_THEME, this.dark ? 'light' : 'realdark') },
    amount (v, signed = false) {
      if (v == null) return '—'
      return this.number(v, 2, Math.abs(v) < 1 ? 8 : 2, signed)
    },
    date (v) { return new Date(v).toLocaleString(this.locale, { hourCycle: 'h23' }) },
    tone (v) { return v > 0 ? 'rp-up' : v < 0 ? 'rp-down' : '' },
    actionTone (key) {
      if (['open_long', 'add_long', 'buy', 'long', 'close_short', 'reduce_short'].includes(key)) return 'rp-up'
      if (['open_short', 'add_short', 'sell', 'short', 'close_long', 'reduce_long'].includes(key)) return 'rp-down'
      return ''
    },
    number (v, min, max, signed = false) {
      return Number(v).toLocaleString(this.locale, {
        minimumFractionDigits: min, maximumFractionDigits: max, signDisplay: signed ? 'exceptZero' : 'auto'
      })
    },
    percent (v, signed = false, axis = false) {
      const digits = axis || Math.abs(v) < 0.1 ? 4 : 2
      const rounded = Math.abs(v) < 0.00005 ? 0 : v
      return this.number(rounded, 2, digits, signed) + '%'
    },
    metric (key, value) {
      if (key === 'capital' || key === 'pnl') {
        const digits = value && Math.abs(value) < 0.01 ? 6 : 2
        return this.number(value, 2, digits, key === 'pnl')
      }
      return this.percent(value, key === 'returnPct')
    },
    price (v) { return v == null ? '—' : this.number(v, 2, 10) },
    entryTrade (row) { return ['open_long', 'open_short', 'add_long', 'add_short', 'buy'].includes(row.action) },
    seek (event) {
      const box = event.currentTarget.getBoundingClientRect()
      const x = (event.clientX - box.left) * 100 / box.width
      const points = this.chart.points
      let low = 0
      let high = points.length - 1
      while (low < high) {
        const mid = (low + high) >> 1
        if (points[mid].x < x) low = mid + 1
        else high = mid
      }
      this.focusIndex = low && x - points[low - 1].x < points[low].x - x ? low - 1 : low
    },
    label (key) { return ['open_long', 'close_long', 'long', 'short', 'open_short', 'close_short', 'add_long', 'add_short', 'reduce_long', 'reduce_short', 'buy', 'sell'].includes(key) ? this.t(key) : key },
    async load () {
      const seq = ++this.requestNo
      clearTimeout(this.timer)
      this.error = false
      try {
        const token = this.$route.params.token || ''
        if (!/^[a-zA-Z0-9_-]{32,128}$/.test(token)) throw new Error('invalid')
        const previous = this.item
        const known = previous?.historyId
        const suffix = /^[a-f0-9]{64}$/.test(known) ? '?history=' + known : ''
        const data = await callRun('public/runs/' + token + suffix)
        if (seq !== this.requestNo) return
        if (data.reuseHistory) {
          if (!suffix || data.historyId !== known || data.referralCode !== previous.referralCode) throw new Error('history')
          if (data.trades) data.trades = previous.trades
          if (data.curve) data.curve = previous.curve.slice(0, -1).concat(data.curve)
          delete data.reuseHistory
        }
        if (data.trades) Object.freeze(data.trades)
        if (data.curve) Object.freeze(data.curve)
        this.item = data
        if (!data.pending) this.selectedTab = this.activeTab
      } catch {
        if (seq === this.requestNo) { this.item = null; this.error = true }
      } finally {
        if (seq === this.requestNo && !this.error) this.timer = setTimeout(this.load, 30000)
      }
    }
  }
}
</script>

<style scoped>
.run-public {
  --page: var(--qd-page);
  --panel: var(--qd-surface);
  --text: var(--qd-heading);
  --muted: var(--qd-text-muted);
  --line: var(--qd-border);
  --chip: var(--qd-selected);
  --chart: var(--primary-text, var(--qd-heading));
  --up: var(--qd-positive);
  --down: var(--qd-negative);
  --gutter: clamp(16px, 2vw, 30px);
  background: var(--page);
  color: var(--text);
  height: 100vh;
  height: 100dvh;
  overflow: auto;
  padding-bottom: calc(48px + env(safe-area-inset-bottom));
  font: 14px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
  font-variant-numeric: tabular-nums;
  text-align: start;
  overflow-wrap: anywhere;
}
.run-public, .run-public * { box-sizing: border-box; }
.run-public h1, .run-public h2 { margin: 0; font-weight: 650; color: var(--text); line-height: 1.35; }
.run-public h1 { font-size: clamp(21px, 2vw, 28px); letter-spacing: -.025em; }
.run-public h2 { font-size: 16px; }
.run-public small, .run-public time, .rp-asof, .rp-status, .rp-read { color: var(--muted); font-size: 13px; }
.rp-wrap { width: min(1440px, 94%); margin: auto; }
.rp-row, .rp-brand, .rp-title, .rp-read, .rp-status, .rp-hover { display: flex; align-items: center; gap: 10px; }
.rp-top { background: var(--panel); border-bottom: 1px solid var(--line); padding-top: env(safe-area-inset-top); }
.rp-top .rp-row { min-height: 60px; gap: 18px; }
.rp-brand { font-size: 21px; font-weight: 750; letter-spacing: -.055em; gap: 7px; }
.rp-brand img { width: 29px; height: 29px; object-fit: contain; }
.rp-dark .rp-brand img { filter: drop-shadow(0 0 1px var(--text)); }
.rp-kicker { color: var(--muted); border-inline-start: 1px solid var(--line); padding-inline-start: 18px; }
.rp-read { margin-inline-start: auto; gap: 6px; }
.rp-row svg, .rp-empty svg { width: 18px; height: 18px; stroke: currentColor; stroke-width: 1.7; fill: none; stroke-linejoin: round; stroke-linecap: round; flex: none; }
.run-public button { display: grid; place-items: center; padding: 0 14px; color: var(--text); background: var(--panel); min-height: 40px; border: 1px solid var(--line); border-radius: 10px; cursor: pointer; }
.run-public button.rp-toggle { flex: 0 0 40px; padding: 0; }
.run-public button:hover { background: var(--chip); }
.run-public :focus-visible { outline: 2px solid var(--chart); outline-offset: 2px; }
.rp-intro { display: flex; align-items: center; justify-content: space-between; gap: 12px 28px; flex-wrap: wrap; margin-block: 26px 20px; }
.rp-meta, .rp-asof { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.rp-meta { gap: 8px 22px; }
.rp-asof svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; }
.rp-title, .rp-chart-head { flex-wrap: wrap; }
.rp-title { min-width: 0; gap: 12px; }
.rp-status { gap: 6px; font-size: 12px; padding: 4px 10px; border-radius: 20px; font-weight: 600; background: color-mix(in srgb, currentColor 8%, transparent); }
.rp-status::before { content: ""; width: 7px; height: 7px; background: currentColor; border-radius: 50%; }
.rp-badge { display: inline-block; border-radius: 6px; background: var(--chip); padding: 3px 9px; font-size: 12px; font-weight: 550; }
.rp-panel { background: var(--panel); border: 1px solid var(--line); border-radius: 14px; min-width: 0; padding: 0 var(--gutter); }
.rp-overview { display: grid; padding-block: 26px; gap: var(--gutter); }
.rp-split { grid-template-columns: minmax(0, 1fr) minmax(385px, 32%); }
.rp-side, .rp-main { min-width: 0; }
.run-public .rp-more { display: none; }
.rp-main ~ .rp-side { border-top: 1px solid var(--line); padding-top: 20px; }
@media (min-width: 761px) {
  .rp-side .rp-ai:only-child {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 16px 28px;
  }
  .rp-side .rp-ai:only-child > div { flex: 1 1 160px; padding: 0; border: none; }
}
.rp-split .rp-side { display: flex; flex-direction: column; justify-content: space-between; border-inline-start: 1px solid var(--line); border-top: none; padding: 0; padding-inline-start: var(--gutter); }
.rp-split .rp-side > :only-child { margin-block: auto; }
@media (min-width: 1101px) {
  .rp-split .rp-side > :first-child:not(:only-child) { flex: 1; }
}
.rp-main { display: flex; flex-direction: column; gap: 22px; }
.rp-headline strong, .rp-metrics strong { display: flex; align-items: baseline; flex-wrap: wrap; gap: 2px 6px; line-height: 1.25; margin-top: 6px; font-weight: 650; letter-spacing: -.025em; }
.rp-headline strong { font-size: clamp(32px, 3vw, 44px); letter-spacing: -.035em; gap: 4px 10px; }
.rp-metrics { display: flex; flex-wrap: wrap; gap: 16px 22px; }
.rp-metrics > div { min-width: 80px; flex: 1 0 auto; max-width: 100%; }
.rp-metrics strong { font-size: clamp(17px, 1.35vw, 21px); }
.rp-headline strong span, .rp-metrics strong span { font-size: 12px; letter-spacing: 0; color: var(--muted); font-weight: 500; }
.rp-headline strong span { font-size: 16px; }
.rp-up { color: var(--up); }
.rp-down { color: var(--down); }
.rp-chart { display: flex; flex-direction: column; flex: 1; min-width: 0; }
.rp-metrics + .rp-chart, .rp-headline + .rp-chart { border-top: 1px solid var(--line); padding-top: 18px; }
.rp-plot.rp-up { color: var(--up); }
.rp-plot.rp-down { color: var(--down); }
.rp-ai { display: grid; align-content: start; gap: 16px; }
.rp-ai svg { color: var(--muted); }
.rp-ai b { display: block; margin-top: 4px; font-weight: 600; }
.rp-ai > div + div { border-top: 1px solid var(--line); padding-top: 14px; }
.rp-side > * + .rp-ai { margin-top: 24px; border-top: 1px solid var(--line); padding-top: 22px; gap: 18px; }
.rp-side > * + .rp-ai > div { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding: 0; border: none; }
.rp-side > * + .rp-ai small { flex: none; max-width: 45%; }
.rp-side > * + .rp-ai b { margin: 0; font-size: 14px; text-align: end; }
.rp-chart-head { justify-content: space-between; min-height: 30px; }
.rp-periods { display: flex; gap: 3px; flex-wrap: wrap; }
.rp-periods button { border: none; padding: 0 11px; min-height: 32px; font-size: 13px; font-weight: 550; border-radius: 7px; color: var(--muted); }
.rp-periods button[aria-pressed="true"] { background: var(--chip); color: var(--text); }
.rp-chart-info { justify-content: space-between; flex-wrap: wrap; margin: 6px 0 26px; gap: 4px; }
.rp-chart-info .rp-samples, .rp-hover time { font-size: 12px; }
.rp-hover { font-weight: 600; }
.rp-hover time { font-weight: 400; }
.rp-plot { position: relative; margin: 0 82px 0 4px; flex: 1 0 clamp(190px, 25vh, 290px); touch-action: pan-y; cursor: crosshair; color: var(--chart); }
.rp-plot svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.rp-gridline { position: absolute; width: 100%; border-top: 1px dashed var(--line); }
.rp-gridline span { position: absolute; right: -82px; top: 0; transform: translateY(-50%); font-size: 12px; color: var(--muted); }
.rp-dot { position: absolute; width: 10px; height: 10px; border: 2px solid var(--panel); border-radius: 50%; background: currentColor; transform: translate(-50%, -50%); box-shadow: 0 0 0 4px color-mix(in srgb, currentColor 16%, transparent); }
.rp-rule { position: absolute; border-left: 1px dashed var(--muted); height: 100%; }
.rp-axis { display: flex; justify-content: space-between; margin: 18px 82px 0 0; color: var(--muted); font-size: 12px; direction: ltr; }
.rp-records { margin-top: 18px; scroll-margin-block-start: 12px; }
.rp-tabs { display: flex; align-items: stretch; gap: 28px; overflow-x: auto; border-bottom: 1px solid var(--line); }
.rp-tabs button { display: inline-flex; flex: none; align-items: center; gap: 8px; color: var(--muted); font-size: 15px; font-weight: 600; min-height: 58px; padding: 0; background: none; border: none; border-radius: 0; border-bottom: 3px solid transparent; }
.rp-tabs button[aria-selected="true"] { color: var(--text); border-color: var(--text); }
.rp-tabs button:hover { background: transparent; color: var(--text); }
.rp-tabs button:focus-visible { outline-offset: -3px; }
.rp-tabs .rp-badge { padding: 1px 7px; font-weight: 600; }
.rp-hint { display: block; padding-block: 15px 0; }
.rp-currency { display: block; padding-top: 10px; text-align: end; }
.rp-currency + .rp-columns { padding-top: 5px; }
.rp-company { display: block; font-size: 13px; font-weight: 500; color: var(--text); margin-block: 3px; line-height: 1.45; }
.rp-instrument { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 8px; }
.rp-columns { display: none; color: var(--muted); font-size: 13px; }
.rp-columns span:first-child { text-align: start; }
.rp-line { display: grid; align-items: center; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr) auto; gap: 8px 14px; padding: 17px 0; }
.rp-line + .rp-line { border-top: 1px solid var(--line); }
.rp-line bdi { font-weight: 600; }
.rp-line bdi:nth-child(3), .rp-line time { text-align: end; }
.rp-line .rp-badge { background: color-mix(in srgb, currentColor 10%, transparent); }
.rp-empty, .rp-message { display: flex; justify-content: center; align-items: center; flex-direction: column; gap: 8px; color: var(--muted); min-height: 124px; }
.rp-empty svg { width: 27px; height: 27px; stroke-width: 1.35; }
.rp-message { margin-top: 36px; min-height: 220px; }
@media (min-width: 1101px) and (max-width: 1250px) {
  .rp-metrics { gap: 14px 10px; }
  .rp-metrics > div { min-width: 70px; }
  .rp-metrics strong span { font-size: 11px; }
}
@media (max-width: 1100px) {
  .rp-split { grid-template-columns: minmax(0, 1fr); gap: 20px; }
  .rp-split .rp-side { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(342px, 100%), 1fr)); gap: 24px; border-inline-start: 0; border-top: 1px solid var(--line); padding: 20px 0 0; }
  .rp-split .rp-side > * + .rp-ai { border: 0; margin: 0; padding: 0; }
}
@media (max-width: 760px) {
  .rp-wrap { width: calc(100% - 24px); }
  .rp-top .rp-row { min-height: 54px; gap: 8px; }
  .rp-kicker, .rp-axis span:nth-child(even) { display: none; }
  .rp-brand { font-size: 17px; }
  .rp-brand img { width: 24px; height: 24px; }
  .rp-read { font-size: 11px; }
  .rp-title { gap: 8px; }
  .rp-title h1 { font-size: 21px; }
  .rp-status { max-width: 100%; }
  .rp-asof, .rp-asof time { font-size: 11px; }
  .rp-meta { gap: 5px 14px; justify-content: space-between; width: 100%; }
  .rp-decisions .rp-review-text { padding: 12px; }
  .rp-intro { margin: 18px 2px 14px; gap: 6px; }
  .rp-overview { padding-block: 18px; gap: 16px; }
  .run-public button.rp-more {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 0 0;
    border: none;
    border-top: 1px solid var(--line);
    border-radius: 0;
    background: none;
    min-height: 44px;
    margin-bottom: -8px;
    font-weight: 600;
    text-align: start;
  }
  .rp-more[aria-expanded="false"] + .rp-side { display: none; }
  .rp-more[aria-expanded="true"] + .rp-side { border-top: none; padding-top: 8px; }
  .rp-main { gap: 16px; }
  .rp-headline strong { font-size: 30px; margin-top: 3px; }
  .rp-headline strong span { font-size: 14px; }
  .rp-metrics { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 10px; }
  .rp-metrics > div { min-width: 0; }
  .rp-metrics > div:last-child:nth-child(odd) { grid-column: 1 / -1; display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
  .rp-metrics strong { margin-top: 3px; font-size: 17px; }
  .rp-metrics strong span { font-size: 11px; }
  .rp-chart-head { gap: 6px 8px; }
  .rp-periods button { font-size: 12px; padding: 0 8px; min-height: 36px; }
  .rp-chart-info { margin-bottom: 20px; }
  .rp-plot { flex-basis: 164px; }
  .rp-plot, .rp-axis { margin-right: 66px; }
  .rp-gridline span { right: -66px; }
  .rp-gridline span, .rp-axis { font-size: 10px; }
  .rp-records { margin-top: 12px; }
  .rp-tabs { gap: clamp(10px, 15vw - 38px, 18px); }
  .rp-tabs button { min-height: 50px; font-size: 14px; gap: 5px; }
  .rp-tabs .rp-badge { font-size: 11px; padding-inline: 4px; }
  .rp-line { grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr); gap: 6px; padding: 13px 0; }
  .rp-line .rp-badge { justify-self: start; grid-row: 2; }
  .rp-line bdi:nth-child(3) { grid-area: 1 / 2; }
  .rp-line time, .run-public small { font-size: 12px; }
  .rp-split .rp-side > * + .rp-ai { border-top: 1px solid var(--line); padding-top: 18px; gap: 12px; }
  .rp-ai > div { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; }
  .rp-ai > div + div { border: none; padding: 0; }
  .rp-ai small { flex: none; max-width: 45%; }
  .rp-ai b, .rp-side > * + .rp-ai b { margin: 0; text-align: end; font-size: 13px; }
  .rp-empty { min-height: 92px; }
}
.run-public a.rp-brand, .run-public a.rp-visit { color: var(--text); text-decoration: none; }
.rp-visit { display: inline-flex; align-items: center; gap: 6px; min-height: 40px; white-space: nowrap; }
.rp-visit { padding: 0 12px; background: var(--chip); font-weight: 600; border-radius: 10px; }
.rp-visit:hover, .rp-brand:hover { text-decoration: underline; }
.rp-top .rp-language { color: var(--qd-text-secondary); }
.rp-top .rp-language:hover { background: var(--qd-surface-hover); color: var(--qd-heading); }
.rp-top .rp-language:focus-visible { background: var(--qd-selected); color: var(--qd-heading); text-decoration: underline 2px; text-underline-offset: 4px; }
.rp-visit svg { width: 16px; flex: none; }
.rp-review-text { padding: 14px 18px; border-radius: 10px; background: color-mix(in srgb, var(--chip) 60%, var(--panel)); }
.rp-reasons strong small { display: block; margin-top: 2px; font-weight: 500; }
.rp-reasons > div + div { border-top: 1px solid var(--line); }
.rp-reasons > div > bdi { color: var(--text); }
.rp-decision { flex: 1; min-width: 0; flex-wrap: wrap; }
.rp-fill + .rp-fill { border-top: 1px solid var(--line); }
.rp-evidence, .rp-targets { flex-wrap: wrap; }
.rp-analysis { display: grid; gap: 12px; margin-top: 12px; }
.rp-review-text, .rp-analysis p { line-height: 1.8; margin: 10px 0 0; }
.rp-reasons { border-top: 1px solid var(--line); padding-top: 8px; }
.rp-reasons summary { font-weight: 600; cursor: pointer; padding-block: 6px; }
.rp-reasons > div { display: grid; grid-template-columns: minmax(112px, 16%) 1fr; gap: 12px; padding-block: 8px; line-height: 1.65; }
.rp-accounting { color: var(--muted); margin: 0; padding-block: 12px 16px; border-top: 1px solid var(--line); font-size: 13px; line-height: 1.6; }
.rp-reasons summary:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
@media (min-width: 961px) {
  .rp-columns { display: grid; padding-block: 13px; border-bottom: 1px solid var(--line); }
  .rp-fill.rp-trade, .rp-columns.rp-trade { grid-template-columns: minmax(175px, 1.65fr) repeat(6, minmax(0, 1fr)); }
  .rp-fill > div:not(.rp-fill-id) > small:first-child { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .rp-fill .rp-fill-id time { font-size: 12px; }
  .rp-fill > div:not(.rp-fill-id) { position: relative; font-size: 15px; }
}
@media (max-width: 600px) {
  .rp-reasons > div { grid-template-columns: 1fr; gap: 3px; }
}
.rp-decision time { margin-inline-start: auto; }
.rp-targets { display: flex; gap: 8px; margin-top: 10px; }
.rp-targets > span { display: inline-flex; flex-wrap: wrap; gap: 8px; background: var(--chip); padding: 6px 10px; border-radius: 6px; font-size: 13px; }
.rp-fill { display: grid; padding-block: 16px; }
.rp-columns, .rp-fill { align-items: center; gap: 12px; grid-template-columns: minmax(180px, 1.65fr) repeat(5, minmax(0, 1fr)); text-align: end; }
.rp-fill:hover, .rp-line:hover { background: color-mix(in srgb, var(--chip) 35%, transparent); }
.rp-fill small, .rp-fill time { display: block; line-height: 1.4; }
.rp-fill bdi { font-weight: 600; }
.rp-fill-id { text-align: start; }
.rp-fill-id .rp-badge { background: color-mix(in srgb, currentColor 10%, transparent); }
.rp-fill-id time { margin-top: 4px; }
@media (max-width: 960px) {
  .rp-fill { grid-template-columns: repeat(3, minmax(0, 1fr)); text-align: start; }
  .rp-fill > div:not(.rp-fill-id) > bdi { display: inline-block; margin-top: 3px; font-size: 15px; }
  .rp-fill-id { grid-column: 1 / -1; display: flex; gap: 5px 10px; flex-wrap: wrap; align-items: center; }
  .rp-fill-id .rp-company { margin: 0; }
  .rp-fill-id time { margin: 0; margin-inline-start: auto; }
  .rp-top .rp-row { flex-wrap: wrap; gap: 6px 12px; padding-block: 10px; }
  .rp-kicker { display: none; }
  .rp-language { margin-inline-start: auto; }
  .rp-read { margin-inline-start: 0; }
}
@media (max-width: 760px) {
  .rp-top .rp-row { padding-block: 6px; }
  .rp-top .rp-visit, .rp-top .rp-read { display: none; }
  .rp-fill { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .rp-instrument { font-size: 15px; }
  .rp-fill-id time { width: 100%; }
  .rp-positions .rp-fill > div:last-child { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 6px; align-items: baseline; }
  .rp-positions .rp-fill > div:last-child > small:first-child { margin-inline-end: auto; }
  .rp-decision time { width: 100%; }
  .rp-fill > div:nth-child(odd):not(:first-child) { text-align: end; }
}
@media (max-width: 380px) {
  .rp-brand img { display: none; }
}
.rp-byline { display: flex; align-items: center; gap: 8px; color: var(--muted); font-size: 13px; }
.rp-byline bdi { color: var(--text); font-weight: 600; font-size: 14px; }
.rp-avatar { display: grid; place-items: center; flex: none; height: 30px; width: 30px; overflow: hidden; border-radius: 50%; background: var(--chip); border: 1px solid var(--line); color: var(--text); font-size: 16px; font-weight: 650; }
.rp-avatar img { width: 100%; height: 100%; object-fit: cover; }
.rp-join { display: flex; align-items: center; gap: 20px; margin-top: 24px; padding: 26px var(--gutter); }
.rp-join > img { flex: none; width: 44px; height: 44px; object-fit: contain; }
.rp-dark .rp-join > img { filter: drop-shadow(0 0 1px var(--text)); }
.rp-join h2 { font-size: 19px; }
.rp-join p, .rp-legal p { margin: 6px 0 0; line-height: 1.7; color: var(--muted); }
.rp-join p { max-width: 64ch; }
.run-public .rp-join a { display: inline-flex; flex: none; align-items: center; justify-content: center; gap: 10px; padding: 12px 18px; margin-inline-start: auto; font-weight: 650; border-radius: 10px; background: var(--text); color: var(--page); text-decoration: none; }
.rp-join a:hover { opacity: .85; }
.rp-join svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.8; }
.rp-legal { padding: 24px 2px 0; font-size: 13px; }
.rp-legal h2 { font-size: 13px; }
@media (max-width: 760px) {
  .rp-byline .rp-avatar { height: 26px; width: 26px; }
  .rp-join { display: block; padding-block: 20px; }
  .rp-join > img { display: none; }
  .run-public .rp-join a { margin-top: 16px; width: 100%; }
}
</style>
