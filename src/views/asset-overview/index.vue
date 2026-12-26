<template>
  <div class="asset-home qd-workspace-page" :class="{ expanded: full, 'theme-dark': dark }" @keydown.esc="full = false">
    <div class="canvas">
      <header class="qd-page-heading">
        <div class="qd-page-heading__copy">
          <h1 class="qd-page-heading__title"><a-icon class="qd-page-heading__icon" type="pie-chart" /><span>{{ tr('title') }}</span></h1>
          <div class="qd-page-heading__description">{{ tr('description') }}</div>
        </div>
        <div class="row header-tools">
          <button class="icon" :aria-label="tr(hidden ? 'show' : 'hide')" :title="tr(hidden ? 'show' : 'hide')" @click="hidden = !hidden">
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.7"><path d="M2 12Q12 -4 22 12Q12 28 2 12Z"/><circle cx="12" cy="12" r="3"/><path v-if="hidden" d="M3 3L21 21"/></svg>
          </button>
          <select v-model="ccy" :aria-label="tr('currency')"><option v-for="c in currencies" :key="c">{{ c }}</option></select>
          <a-button
            class="expand-btn"
            :aria-label="tr(full ? 'exitFullscreen' : 'fullscreen')"
            :title="tr(full ? 'exitFullscreen' : 'fullscreen')"
            :aria-pressed="full"
            @click="full = !full">
            <svg class="tool-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path :d="full ? 'M3 8h5V3m8 0v5h5M3 16h5v5m8 0v-5h5' : 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6'" />
            </svg>
          </a-button>
          <template v-if="state && accounts.length">
            <div v-if="mixed" class="switch scope-switch" role="group" :aria-label="tr('mode')">
              <button
                v-for="item in summaries"
                :key="String(item.paper)"
                type="button"
                :aria-pressed="paper===item.paper"
                :class="{on:paper===item.paper, simulated:item.paper}"
                @click="switchScope(item.paper)">
                {{ tr(item.paper ? 'signal' : 'live') }} · {{ counts[Number(item.paper)] }}
              </button>
            </div>
            <span v-else class="scope-tag" :class="{simulated:paper}">{{ tr(paper ? 'signal' : 'live') }} · {{ counts[Number(paper)] }}</span>
            <a-button class="research-btn" :disabled="!analysisAccounts.length || state.pending" @click="reviewPortfolio">{{ tr('askReview') }} ↗</a-button>
            <a-button icon="notification" @click="open('settings')">{{ tr('dailyEntry') }}</a-button>
            <a-button class="connect-btn" icon="setting" @click="open('scope')">{{ tr('manageAccounts') }}</a-button>
            <a-button type="primary" icon="plus" :aria-label="tr('addPosition')" :disabled="loading" @click="open('save')">{{ tr('addPosition') }}</a-button>
          </template>
        </div>
      </header>
      <div v-if="state && accounts.length && summary" class="summary card">
        <div>
          <span class="metric-symbol" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 7l9-4 9 4-9 4-9-4Zm0 5 9 4 9-4M3 17l9 4 9-4"/></svg></span>
          <small>{{ tr('positionCount') }}</small>
          <strong>{{ fmt(summary.count,0) }}</strong>
        </div>
        <div>
          <span class="metric-symbol" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 4v14a2 2 0 0 0 2 2h16M6 14l4-5 4 3 6-7m-5 0h5v5"/></svg></span>
          <small>{{ tr('profit') }}<metric-hint v-if="summary.unknown" :label="tr('profit')" :text="tr('unknown')" /></small>
          <strong :class="tint(summary.pnl)">{{ money(summary.pnl) }}</strong>
          <small v-if="todayChange" class="day-change" :title="time(snap.at)">{{ tr('today') }} · {{ money(todayChange.pnl) }} {{ ccy }}</small>
        </div>
        <div>
          <span class="metric-symbol" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M19 8V5a1 1 0 0 0-1.2-1L5 6a2.5 2.5 0 0 0-2 2.5V18a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2H4m17 4h-5a2 2 0 0 0 0 4h5"/></svg></span>
          <small>{{ tr('cash') }}<metric-hint v-if="summary.marginMissing" :label="tr('cash')" :text="tr('marginNote')" caution /></small>
          <strong>{{ money(summary.cash) }}</strong>
        </div>
        <div>
          <span class="metric-symbol" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M10 3a9 9 0 1 0 11 11H10V3Zm4 0v7h7a9 9 0 0 0-7-7Z"/></svg></span>
          <small>{{ tr('exposure') }}<metric-hint :label="tr('exposure')" :text="tr('contractNote')" /></small>
          <strong>{{ money(summary.exposure) }}</strong>
        </div>
      </div>
      <PortfolioBrief
        v-if="state && (accounts.length ? currentReport : !syncing)"
        :sample="!accounts.length"
        :report-time="reportTime"
        :paper="paper"
        :busy="loading"
        :report="currentReport"
        :locale="locale"
        @locate="showAccount('', $event)"
        :tr="tr"
        :time="time"
        @ask="askBrief"
        @connect="go('manage')"
        @entry="startHolding" />
      <MarketOverview :locale="locale" :tr="tr" />
      <p v-if="missingMarks && !modal" class="warn" role="status">{{ tr('unpriced') }} · {{ missingMarks }} · {{ tr('priceTip') }}</p>
      <p v-else-if="marksFailed && !modal" class="warn" role="status">{{ tr('mark') }} · {{ tr('syncFailed') }}</p>
      <p v-if="issueKey && !modal" class="warn" role="alert">
        {{ tr(issueKey) }}
        <button v-if="issueKey === 'unavailable'" class="link" type="button" :disabled="loading" @click="run()">{{ tr('refresh') }}</button>
      </p>
      <div v-if="!state && loading" class="empty">{{ tr('loading') }}</div>
      <template v-if="state">
        <p v-if="ccy !== 'USD' && snap.at && (!snap.rates || !snap.rates[ccy] || snap.fxTime !== snap.at)" class="warn">{{ tr('missingFx') }}</p>
        <small v-if="accounts.length && state.pending && !pendingFlow" role="status">{{ tr('previousData') }}</small>
        <section v-if="!accounts.length && syncing" class="card empty" role="status">
          <b>{{ tr('pending') }}</b><small>{{ tr('credential') }} · {{ state.credentials.length }}</small>
        </section>
        <section v-if="state && !accounts.length && !syncing">
          <div class="line"><small>{{ tr('firstClose') }}</small><button v-if="scopeAccounts.length || available.length || state.legacyCount || book.daily || book.paperNotifications?.daily" class="link" @click="open('scope')">{{ tr('scope') }} ↗</button></div>
        </section>
        <template v-if="accounts.length">
          <div v-if="!hidden" class="grid">
            <section class="card balances">
              <div class="line"><h2 class="panel-title"><a-icon type="wallet" aria-hidden="true" />{{ tr('byAccount') }} <span class="unit">{{ ccy }}</span></h2><button type="button" class="link scope-link" @click="go('manage')">{{ tr('manage') }} ↗</button></div>
              <div class="balance-list">
                <div v-for="a in analysisAccounts" :key="a.id" class="balance-entry">
                  <button
                    :class="{ selected: filter === a.id }"
                    :aria-pressed="filter === a.id"
                    @click="showAccount(a.id)">
                    <span class="provider-name"><provider-logo v-if="providers.get(a.id)" :provider="providers.get(a.id)" :size="17" />{{ accountLabel(a) }} <span class="scope-tag" :class="{simulated:a.paper}">{{ tr(a.paper?'signal':'live') }}</span></span>
                    <small :class="{ attention: a.stale || a.partial }">{{ tr(accountStatus(a)) }}</small>
                    <b>{{ money(a.total) }}</b>
                  </button>
                  <button type="button" class="account-gear" :aria-label="tr('manageAccounts')+' · '+accountLabel(a)" :title="tr('manageAccounts')" @click="manageAccount(a)">
                    <a-icon type="setting" />
                  </button>
                </div>
              </div>
            </section>

            <section class="card allocation-card">
              <div class="line"><h2 class="panel-title"><a-icon type="pie-chart" aria-hidden="true" />{{ tr('allocation') }}<metric-hint :label="tr('allocation')" :text="tr('totalHint')" /></h2><select v-model="dimension" :aria-label="tr('allocation')"><option v-for="k in ['category','market','currency','owner','sector','region','group']" :key="k" :value="k">{{ tr(k==='owner'?'account':k) }}</option></select></div>
              <AllocationRing
                v-if="allocation.length"
                :key="dimension + ':' + paper"
                :items="allocation"
                :group-label="tr('groups')"
                :pct="pct" />
              <div v-else class="empty">{{ tr('noData') }}</div>
            </section>
          </div>
        </template>
        <section v-if="accounts.length" ref="workspace" class="card workspace">
          <nav><button v-for="k in tabs" :key="k" :class="{ active: tab===k }" :aria-pressed="tab===k" @click="tab=k">{{ tr(k) }}</button></nav>
          <div v-if="accounts.length && tab==='journal'" class="line analysis-bar">
            <div v-if="fillAccounts.length" class="switch">
              <button :aria-pressed="!cashLog" :class="{on:!cashLog}" @click="cashLog=false; flowSaved=false">{{ tr('fills') }}</button>
              <button :aria-pressed="cashLog" :class="{on:cashLog}" @click="cashLog=true">{{ tr('cashLog') }}</button>
            </div>
            <button v-if="effective.length" class="flow-action" :disabled="loading || state.pending" @click="open('flow')">＋ {{ tr('flow') }}</button>
          </div>
          <div v-if="tab==='performance' && paper && snap.paperDays && snap.paperDays.length" class="line analysis-bar">
            <small>{{ tr('sampleAccounts') }} {{ snap.paperDays[snap.paperDays.length-1].scope.length }}/{{ counts[1] }}</small>
          </div>
          <template v-if="tab==='holdings'">
            <div class="line filters">
              <div class="row">
                <input v-model="search" type="search" :placeholder="tr('search')" :aria-label="tr('search')" />
                <select v-model="filter" :aria-label="tr('account')">
                  <option value="">{{ tr('allAccounts') }}</option>
                  <option v-for="a in analysisAccounts" :key="a.id" :value="a.id">{{ accountLabel(a) }} · {{ tr(a.paper?'signal':'live') }}</option>
                </select>
                <select v-if="portfolios.length" v-model="portfolio" :aria-label="tr('group')">
                  <option value="">{{ tr('group') }}</option>
                  <option v-for="name in portfolios" :key="name">{{ name }}</option>
                </select>
              </div>
              <div class="row">
                <div class="position-mode">
                  <button :aria-pressed="!aggregate" @click="aggregate=false">{{ tr('bySource') }}</button>
                  <button :aria-pressed="aggregate" @click="aggregate=true">{{ tr('aggregate') }}</button>
                </div>
                <button :disabled="loading" @click="open('import')">{{ tr('import') }}</button>
                <button v-if="!mixed && effective.length" :disabled="loading || state.pending" @click="open('flow')">{{ tr('flow') }}</button>
              </div>
            </div>
            <div v-if="sections.length" class="categories">
              <button :aria-pressed="!category" @click="category = ''">{{ tr('all') }} <span>{{ rowCount }}</span></button>
              <button v-for="s in sections" :key="s.type" :aria-pressed="category===s.type" @click="category=s.type">{{ typeLabel(s.type) }} <span>{{ s.rows.length }}</span></button>
            </div>
            <div v-if="!visibleSections.length" class="empty">
              {{ tr(syncing ? 'pending' : positions.length ? 'noMatch' : 'noData') }}
              <button v-if="positions.length" class="link" @click="filter=''; category=''; search=''; portfolio=''">{{ tr('clearFilters') }}</button>
            </div>
            <PagedRows
              v-else
              :key="holdingPageKey"
              v-slot="{ items }"
              :rows="visibleSections"
              grouped
              :size="20"
              :tr="tr">
              <div class="scroll">
                <table class="lots">
                  <thead><tr>
                    <th>{{ tr('asset') }}</th><th>{{ tr('quantity') }}</th>
                    <th v-if="!aggregate">{{ tr('cost') }}</th><th v-if="!aggregate">{{ tr(category==='contracts' ? 'markPrice' : 'mark') }}</th>
                    <th>{{ tr(category==='contracts' ? 'notional' : visibleSections.some(s=>s.rows.some(r=>r.contract)) ? 'valueExposure' : 'value') }} · {{ ccy }}</th><th>{{ tr('profit') }} · {{ ccy }}</th>
                    <th v-if="!aggregate">{{ tr('actions') }}</th>
                  </tr></thead>
                  <tbody v-for="s in items" :key="s.type">
                    <tr class="group-head"><th :colspan="aggregate?4:7" scope="rowgroup">
                      <div class="line">
                        <span><i :style="{background:typeColor(s.type)}"/>{{ typeLabel(s.type) }} · {{ s.totalRows }}</span>
                        <span v-if="s.mixed">{{ tr('separate') }}</span>
                        <span v-else-if="s.value!=null">{{ s.incomplete ? tr('valued') + ' · ' : '' }}{{ money(s.value) }} {{ ccy }}</span>
                        <span v-else-if="s.notional!=null">{{ tr('notional') }}{{ s.partialNotional ? ' *' : '' }} · {{ money(s.notional) }} {{ ccy }}</span>
                        <span v-else>{{ tr('unpriced') }}</span>
                      </div>
                    </th></tr>
                    <tr v-for="(r,i) in s.rows" :key="s.type+i">
                      <td>
                        <div class="security">
                          <asset-logo :asset="r.market==='Cash' && ['USDT','USDC'].includes(r.symbol) ? {market:'Crypto',symbol:r.symbol} : r" />
                          <div>
                            <b>{{ r.symbol }}</b> <span class="scope-tag" :class="{simulated:r.paper}">{{ tr(r.paper?'signal':'live') }}</span> <em v-if="r.side==='short'">{{ tr('short') }}</em>
                            <small>{{ label(r.market) }} · {{ aggregate && r.count>1 ? tr('accounts')+' × '+r.count : r.owner }} {{ aggregate ? '' : r.group }}</small>
                          </div>
                        </div>
                      </td>
                      <td :data-key="tr('quantity')">{{ fmt(r.quantity,8) }}</td>
                      <td v-if="!aggregate" :data-key="tr('cost')">{{ fmt(r.cost,8) }}</td>
                      <td v-if="!aggregate" :data-key="tr(r.contract ? 'markPrice' : 'mark')">{{ r.market==='Cash' ? '—' : fmt(r.mark,8) }}<small v-if="r.market!=='Cash' && r.mark!=null">{{ r.currency }}</small>
                        <small v-if="r.market!=='Cash' && !hidden" class="quote-info">{{ quoteInfo(r) }}</small></td>
                      <td :data-key="tr(r.contract ? 'notional' : 'value')+' · '+ccy">
                        <template v-if="r.contract">
                          <b v-if="r.notional!=null">{{ money(r.notional) }}</b>
                          <small v-if="r.notional==null">{{ tr(r.mark==null ? 'noMark' : 'noMultiplier') }}</small>
                          <small v-else-if="!category">{{ tr('notional') }}</small>
                        </template>
                        <b v-else>{{ money(r.value) }}</b>
                      </td>
                      <td :data-key="tr('profit')+' · '+ccy" :class="tint(r.pnl)">{{ money(r.pnl) }}</td>
                      <td v-if="!aggregate" class="actions">
                        <template v-if="r.editable && !hidden && (!state.pending || book.positions.some(p=>p.id===r.id))">
                          <button class="link" @click="open('save',book.positions.find(p=>p.id===r.id))">{{ tr('edit') }}</button>
                          <button class="link minus" @click="open('delete',{id:r.id,name:r.symbol})">{{ tr('delete') }}</button>
                        </template>
                        <template v-if="markets.slice(0,6).includes(r.market)">
                          <button class="link" @click="go('research',r)">{{ tr('research') }}</button>
                          <button class="link" @click="go('chart',r)">{{ tr('chart') }}</button>
                        </template>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </PagedRows>
          </template>
          <template v-if="tab==='performance'">
            <button v-if="hidden" @click="hidden=false">{{ tr('show') }}</button>
            <template v-else>
              <div class="analysis-grid performance-grid">
                <section class="analysis-card">
                  <h2>{{ tr('trend') }}<metric-hint :label="tr('trend')" :text="tr('fxNote')" /></h2>
                  <section class="performance-chart">
                    <div class="line">
                      <div class="switch"><button v-for="k in ['return','drawdown']" :key="k" :class="{on:mode===k}" @click="mode=k">{{ tr(k) }}</button></div>
                      <select v-if="mode==='return'" v-model="benchmark" :aria-label="tr('relative')"><option value="">{{ tr('none') }}</option><option>SPY</option><option>BTC</option></select>
                      <select v-model="period" :aria-label="tr('period')"><option v-for="k in periods" :key="k" :value="k">{{ tr(k) }}</option></select>
                    </div>
                    <PortfolioChart
                      v-if="stats.series.length>1"
                      :series="stats.series"
                      :mode="mode"
                      :benchmark="benchmark"
                      :locale="locale"
                      :label="tr(mode)" />
                    <div v-else class="empty plot-placeholder"><b>{{ tr('emptyChart') }}</b><small>{{ tr('history') }}</small></div>
                  </section>
                  <div class="summary">
                    <div><small>{{ tr('gain') }} · USD</small><strong :class="tint(stats.gain)">{{ fmt(stats.gain) }}</strong></div>
                    <div><small>TWR</small><strong :class="tint(stats.twr)">{{ pct(stats.twr) }}</strong></div>
                    <div><small>XIRR</small><strong>{{ pct(stats.irr) }}</strong></div>
                    <div><small>{{ tr('drawdown') }}</small><strong>{{ pct(stats.drawdown) }}</strong></div>
                  </div>
                </section>
                <section class="analysis-card">
                  <h2>{{ tr('calendar') }}<metric-hint :label="tr('calendar')" :text="tr(paper?'paperCalendar':'liveCalendar')" /></h2>
                  <ReturnCalendar
                    :history="paper ? (snap.paperDays || []) : (state.history || [])"
                    :paper-history="paper ? state.paperHistory : undefined"
                    :paper="paper"
                    :live-month="paper ? null : liveMonth"
                    :now="now"
                    :locale="locale"
                    :tr="tr" />
                </section>
              </div>
              <h2>{{ tr('contribution') }} · USD</h2>
              <PagedRows :key="'pnl-'+paper" v-slot="{ items }" :rows="comparison" :size="10" :tr="tr">
                <article v-for="r in items" :key="r.name" class="line"><b>{{ assetName(r.name) }}</b><span :class="tint(r.pnl)">{{ fmt(r.pnl) }}</span></article>
              </PagedRows>
            </template>
          </template>
          <template v-if="tab==='strategy'">
            <div class="line"><p>{{ tr('strategyNote') }}</p><button @click="go('strategy')">{{ tr('run') }} ↗</button></div>
            <label v-if="strategyList.residuals" class="check">
              <input v-model="showResiduals" type="checkbox"/>{{ tr('showResiduals', { count: strategyList.residuals }) }}
            </label>
            <PagedRows :key="'strategies-'+showResiduals" v-slot="{ items }" :rows="strategyList.items" :size="10" :tr="tr">
              <article v-for="s in items" :key="s.key + s.id + s.side" class="line strategy-row">
                <div>
                  <b>{{ s.name }}</b> <span class="scope-tag" :class="{simulated:s.account.paper}">{{ tr(s.account.paper?'signal':'live') }}</span>
                  <small>{{ accountLabel(s.account) }} · {{ label(s.assetType) }} · {{ s.symbol }}</small>
                </div>
                <div class="row">
                  <em v-if="s.status!=='running'">{{ tr('stillOpen') }}</em>
                  <em v-if="s.shared>1">{{ tr('overlap') }} × {{ s.shared }}</em>
                  <span>{{ label(s.side) }} · {{ fmt(s.quantity,s.quantity<0.000001?18:8) }}</span>
                  <button @click="showAccount(s.account.id, s.symbol)">{{ tr('holdings') }} ↗</button>
                </div>
              </article>
            </PagedRows>
          </template>
          <template v-if="tab==='journal'">
            <RecentFills
              v-if="!cashLog && fillAccounts.length"
              :key="String(paper)"
              :accounts="fillAccounts"
              :scope="paper?'paper':'live'"
              :tr="tr"
              :fmt="fmt"
              :account-label="accountLabel"
              :locale="locale" />
            <template v-else>
              <p v-if="flowSaved" role="status" class="plus">{{ tr('flowSaved') }} {{ pendingFlow ? tr('refreshingFlow') : '' }}</p>
              <p>{{ tr('flowPurpose') }}</p>
              <PagedRows
                :key="'journal-'+paper+'-'+state.version"
                v-slot="{ items }"
                :rows="journal"
                :scope="state.journalPaging ? (paper ? 'paper' : 'live') : ''"
                :tr="tr">
                <p v-if="!items.length">{{ tr('emptyJournal') }}</p>
                <article v-for="(event,i) in items" :key="i" class="line">
                  <div><b>{{ label(event.action || event.op) }}</b> {{ activityName(event) }}<small>{{ time(event.at) }}</small></div>
                  <b v-if="event.amount">{{ hidden ? '' : ['withdraw','fee'].includes(event.action) ? '−' : event.action==='transfer' ? '' : '+' }}{{ fmt(event.amount,8) }} {{ event.currency }}</b>
                  <b v-else-if="event.before || event.after">{{ fmt(event.before && event.before.quantity,8) }} → {{ fmt(event.after && event.after.quantity,8) }}</b>
                  <b v-else-if="event.count">{{ event.count }}</b>
                </article>
              </PagedRows>
            </template>
          </template>
        </section>
      </template>
      <dialog v-if="modal" ref="dialog" aria-labelledby="asset-head" @cancel.prevent="!loading && close()">
        <section v-if="modal==='scope'" class="scope-manager">
          <div class="line">
            <h2 id="asset-head">{{ tr('manageAccounts') }}<metric-hint :label="tr('scope')" :text="tr('dedup')" /></h2>
            <button type="button" class="icon" :aria-label="tr('close')" :disabled="loading" @click="close">×</button>
          </div>
          <div class="scope-body">
            <div class="row">
              <button v-if="available.length" @click="open('account',{ kind:'api', credential:available[0].id, name:available[0].name || available[0].exchange_id, paper:false })">{{ tr('restore') }}</button>
              <button class="primary" @click="go('manage')">{{ tr('manage') }} ↗</button>
              <button @click="open('account')">＋ {{ tr('newManual') }}</button>
            </div>
            <article v-for="a in scopeAccounts" :key="a.id" class="line">
              <div><b>{{ accountLabel(a) }}</b><template v-if="accountLabel(a) !== label(a.kind)"> · {{ label(a.kind) }}</template> {{ a.group }} <span v-if="a.enabled || a.kind==='manual'" class="scope-tag" :class="{simulated:paperAccount(a)}">{{ tr(paperAccount(a)?'signal':'live') }}</span>
                <small v-if="a.kind==='manual'">{{ tr(a.enabled ? 'manual' : 'excluded') }} · {{ tr('accountEntries',{count:manualCounts.get(a.id)||0}) }}</small>
                <small v-else>{{ tr(a.enabled ? accountStatus(a) : 'excluded') }} · {{ time(observed(a).observed) }}</small></div>
              <small v-if="observed(a).marginUSD!=null">{{ tr('marginEquity') }} · {{ money(observed(a).marginUSD) }} {{ ccy }}</small>
              <small v-else-if="Math.abs(observed(a).residual)>0.01">{{ tr('residual') }} · {{ money(observed(a).residual) }}</small>
              <div class="row">
                <button v-if="a.kind==='api'" class="link" @click="manageAccount(a)">{{ tr('manage') }} ↗</button>
                <button v-if="a.enabled && a.kind==='manual'" @click="open('save',{account:a.id})">＋ {{ tr('addPosition') }}</button>
                <button @click="open('rename',{id:a.id,name:a.name,group:a.group})">{{ tr('edit') }}</button>
                <button :disabled="loading" @click="run('toggle',{id:a.id})">{{ tr(a.enabled?'disable':'enable') }}</button>
                <button class="link minus" :disabled="loading" @click="open('removeAccount',{id:a.id,name:a.name,kind:a.kind,paper:paperAccount(a)})">{{ tr('removeAccount') }}</button>
              </div>
            </article>
            <article v-if="state.legacyCount" class="line"><b>{{ tr('legacy') }} · {{ state.legacyCount }}</b><button :disabled="loading" @click="run('legacy')">{{ tr(book.legacy?'disable':'enable') }}</button></article>
            <p v-if="issueKey" class="warn" role="alert">{{ tr(issueKey) }}</p>
          </div>
        </section>
        <form v-else @submit.prevent="submit">
          <div class="line"><h2 id="asset-head">{{ tr(modal==='settings'? 'dailyEntry' : modal==='save'?(form.id?'edit':'addPosition'):modal==='account'?(form.kind==='api'?'restore':'newManual'):modal) }}</h2>
            <button type="button" class="icon" :disabled="loading" :aria-label="tr('close')" @click="close">×</button></div>
          <div class="form-scroll">
            <fieldset :disabled="loading">
              <template v-if="modal==='account' || modal==='rename'">
                <label>{{ tr('name') }}<input v-model.trim="form.name" required maxlength="64"/></label>
                <label>{{ tr('group') }}<input v-model.trim="form.group" maxlength="64" :placeholder="tr('optional')"/></label>
                <template v-if="form.kind==='api'">
                  <label>{{ tr('credential') }}<select v-model="form.credential" required @change="form.name = bindingName(form.credential)"><option value="" disabled>—</option><option v-for="a in available" :key="a.id" :value="a.id">{{ a.exchange_id }} · {{ a.name }}</option></select></label>
                  <button type="button" class="link" @click="go('manage')">{{ tr('manage') }} ↗</button>
                  <label v-if="manual.length">{{ tr('replace') }}<select v-model="form.replace"><option value="">{{ tr('none') }}</option><option v-for="a in manual" :key="a.id" :value="a.id">{{ a.name }}</option></select></label>
                  <small>{{ tr('dedup') }}</small>
                </template>
                <label v-if="modal==='account' && form.kind==='manual'" class="check"><input v-model="form.paper" type="checkbox"/>{{ tr('paper') }}</label>
              </template>
              <div
                v-if="addingPosition"
                class="entry-tabs"
                role="tablist"
                :aria-label="tr('addPosition')"
                @keydown.left.prevent="selectEntryTab(!picture)"
                @keydown.right.prevent="selectEntryTab(!picture)">
                <button
                  v-for="(key,i) in ['manualAction','screenshotTab']"
                  :id="'entry-'+key"
                  :key="key"
                  type="button"
                  role="tab"
                  :aria-controls="'entry-panel-'+key"
                  :aria-selected="picture===!!i"
                  :tabindex="picture===!!i ? 0 : -1"
                  @click="selectEntryTab(!!i)">{{ tr(key) }}</button>
              </div>
              <template v-if="['save','import','flow'].includes(modal)">
                <div v-if="!mixed && (modal==='save' || modal==='import') && !form.id" class="switch">
                  <button
                    v-for="(k,i) in ['live','signal']"
                    :key="k"
                    type="button"
                    :aria-pressed="paper===!!i"
                    :class="{on:paper===!!i}"
                    @click="switchEntry(!!i)">{{ tr(k) }}</button>
                </div>
                <div v-else class="entry-scope">
                  <b v-if="addingPosition && writable.length===1">{{ accountLabel(writable[0]) }} · {{ tr(paper ? 'signal' : 'live') }}</b>
                  <b v-else>{{ tr(paper ? 'paper' : 'actual') }}</b> · {{ tr('manualNote') }}
                </div>
                <label v-if="form.newAccount!==undefined">{{ tr('name') }}<input v-model.trim="form.newAccount" required maxlength="64"/></label>
                <label v-else-if="!addingPosition || !mixed || writable.length!==1">{{ tr('account') }}<select v-model="form.account" required @change="issueKey=''; form.action='deposit'; form.to=''"><option v-for="a in modal==='flow'?effective:writable" :key="a.id" :value="a.id">{{ accountLabel(a) }} · {{ tr(paperAccount(a)?'signal':'live') }}</option></select></label>
              </template>
              <div
                v-if="modal==='save' && !picture"
                id="entry-panel-manualAction"
                :role="addingPosition ? 'tabpanel' : null"
                :aria-labelledby="addingPosition ? 'entry-manualAction' : null"
                class="fields">
                <label>{{ tr('market') }}<select v-model="form.market" @change="form.currency=({CNStock:'CNY',HKStock:'HKD',Crypto:'USDT'})[form.market]||'USD'"><option v-for="k in markets" :key="k" :value="k">{{ tr(k) }}</option></select></label>
                <label v-if="form.market==='Cash'">{{ tr('currency') }}<select v-model="form.currency"><option v-for="k in currencies" :key="k">{{ k }}</option></select></label>
                <label v-else>{{ tr('symbol') }}<input v-model.trim="form.symbol" required maxlength="44"/></label>
                <label :class="{wide:form.market==='Cash'}">{{ tr('quantity') }}<input
                  v-model="form.quantity"
                  type="number"
                  step="any"
                  min="0"
                  inputmode="decimal"
                  required/></label>
                <label v-if="form.market!=='Cash'">{{ tr('cost') }} · {{ form.currency }}<input
                  v-model="form.cost"
                  type="number"
                  step="any"
                  min="0"
                  inputmode="decimal"
                  :placeholder="tr('optional')"/></label>
                <small v-if="form.market!=='Cash'" class="wide">{{ ['Fund','Other'].includes(form.market) ? tr('unpriced') : tr('priceTip') }}</small>
                <details class="wide entry-options" :open="form.side==='short'">
                  <summary>{{ tr('entryOptions') }}</summary>
                  <div class="fields">
                    <template v-if="form.market!=='Cash'">
                      <label v-if="!quoteCurrencies[form.market] || quoteCurrencies[form.market]!==form.currency">{{ tr('currency') }}<select v-model="form.currency"><option v-for="k in currencies" :key="k">{{ k }}</option></select></label>
                      <label>{{ tr('side') }}<select v-model="form.side"><option v-for="k in ['long','short']" :key="k" :value="k">{{ tr(k) }}</option></select></label>
                      <label>{{ tr('sector') }}<input v-model.trim="form.sector" maxlength="64" :placeholder="tr('optional')"/></label>

                    </template>
                    <label>{{ tr('group') }}<input v-model.trim="form.group" maxlength="64" :placeholder="tr('optional')"/></label>
                    <label>{{ tr('date') }}<input v-model="form.date" type="date"/></label>
                    <label class="wide">{{ tr('note') }}<input v-model.trim="form.note" maxlength="256"/></label>
                  </div>
                </details>
              </div>
              <div
                v-if="importing"
                id="entry-panel-screenshotTab"
                :role="addingPosition ? 'tabpanel' : null"
                :aria-labelledby="addingPosition ? 'entry-screenshotTab' : null">
                <ImportReview
                  :tr="tr"
                  :image="image"
                  :consent="form.consent"
                  :picture="picture"
                  :rows="rows"
                  :preview="preview"
                  :busy="loading"
                  @file="upload"
                  @approve="form.consent=$event"
                  @read="run('extract')"
                  @remove="rows.splice($event,1)"
                  @edit="editImport"
                  @reset="resetImport" />
              </div>
              <template v-if="modal==='flow'">
                <small>{{ tr('flowNote') }}</small>
                <label>{{ tr('action') }}<select v-model="form.action"><option v-for="k in flowActions" :key="k" :value="k">{{ tr(k) }}</option></select></label>
                <label v-if="form.action==='transfer'">{{ tr('to') }}<select v-model="form.to" required><option value="" disabled>—</option><option v-for="a in effective.filter(a=>a.kind==='manual' && a.id!==form.account)" :key="a.id" :value="a.id">{{ a.name }}</option></select></label>
                <label>{{ tr('currency') }}<select v-model="form.currency"><option v-for="k in currencies" :key="k">{{ k }}</option></select></label>
                <label>{{ tr('amount') }}<input
                  v-model="form.amount"
                  type="number"
                  required
                  min="0"
                  step="any"
                  inputmode="decimal"/></label>
              </template>
              <template v-if="modal==='settings'">
                <section class="notice-group daily-group" aria-labelledby="daily-title">
                  <h3 id="daily-title">{{ tr('daily') }}</h3>
                  <div class="daily-options">
                    <label v-for="(prefs,i) in [form,form.paperNotifications]" :key="i" class="check" :class="{selected:prefs.daily}">
                      <input v-model="prefs.daily" type="checkbox" :aria-label="tr(i?'signal':'live')+' '+tr('daily')" :disabled="!counts[i] && !preferences[i].daily"/>
                      <span>{{ tr(i?'signal':'live') }} · {{ counts[i] }}</span>
                    </label>
                  </div>
                  <div class="report-clock">
                    <label>{{ tr('reportClock') }}<input v-model="form.reportTime" type="time" required/></label>
                    <label>{{ tr('reportZone') }}
                      <select v-model="form.reportTimeZone" required>
                        <option v-for="zone in reportZones" :key="zone" :value="zone">{{ zone }}</option>
                      </select>
                    </label>
                  </div>
                  <small v-if="nextReport" class="next-report" role="status">{{ tr('nextReport', { time: nextReport }) }}</small>
                  <small>{{ tr('dailyBilling') }}</small>
                  <label v-if="needsConsent" class="check daily-consent"><input v-model="form.consent" type="checkbox" required/>{{ tr('dailyConsent') }}</label>
                  <template v-if="!hidden">
                    <details v-for="(report,i) in reports" v-show="report.at" :key="i">
                      <summary>{{ tr(i?'signal':'live') }} · {{ tr('report') }} · {{ time(report.at) }}</summary>
                      <p class="report">{{ report.text || tr('unavailable') }}</p>
                    </details>
                  </template>
                </section>
                <section class="notice-group" aria-labelledby="channels-title">
                  <h3 id="channels-title">{{ tr('reportChannels') }}</h3>
                  <div class="daily-options channel-options">
                    <label
                      v-for="channel in channelOptions"
                      :key="channel.id"
                      class="check"
                      :class="{selected:form.reportChannels.includes(channel.id), unavailable:!channel.enabled}">
                      <input
                        v-model="form.reportChannels"
                        type="checkbox"
                        :value="channel.id"
                        :disabled="!channel.enabled && !form.reportChannels.includes(channel.id)"/>
                      <span>{{ tr('channel_' + channel.id) }}</span>
                    </label>
                  </div>
                  <small>{{ tr('channelHint') }}</small>
                </section>
              </template>
              <template v-if="modal==='removeAccount' && form.kind==='manual'">
                <b>{{ form.name }} · {{ tr(form.paper?'signal':'live') }}</b>
                <p>{{ tr('accountEntries',{count:removalRows.length}) }}</p>
                <template v-if="removalRows.length">
                  <ul class="removal-list">
                    <li v-for="r in removalRows" :key="r.id">{{ label(r.market) }} · {{ r.symbol }} · {{ fmt(r.quantity,8) }}</li>
                  </ul>
                  <label class="check"><input v-model="form.confirmPositions" type="checkbox" required/>{{ tr('removeEntries') }}</label>
                </template>
              </template>
              <p v-else-if="['removeAccount','delete'].includes(modal)">{{ form.name }} · {{ tr('confirm') }}</p>
              <label v-if="lastEntryAccount" class="check">
                <input v-model="form.removeEmptyAccount" type="checkbox"/>
                {{ tr('removeEmptyAccount',{name:lastEntryAccount.name}) }} · {{ tr(lastEntryAccount.paper?'signal':'live') }}
              </label>
              <small v-if="!['settings','flow','rename'].includes(modal) && !(modal==='save' && form.id)">{{ tr('history') }}</small>
            </fieldset>
          </div>
          <p v-if="issueKey" class="warn" role="alert">{{ tr(issueKey) }}</p>
          <footer class="row"><button type="button" :disabled="loading" @click="close">{{ tr('cancel') }}</button>
            <button v-if="!importing || rows.length" class="primary" type="submit" :disabled="loading || (removalRows.length>0 && !form.confirmPositions) || (modal==='settings' && needsConsent && !form.consent) || (importing && !canImport)">{{ tr(loading?'pending':importing?'confirmImport':modal==='removeAccount'?'removeAccount':modal==='delete'?'delete':'save') }}</button></footer>
        </form>
      </dialog>
    </div>
  </div>
</template>

<script>
import dashboard from './dashboard'
export default dashboard
</script>

<style scoped src="./style.css"></style>
