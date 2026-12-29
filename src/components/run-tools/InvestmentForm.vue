<template>
  <section class="editor-section manager-form">
    <p class="manager-intro">{{ $t('runTools.aiHint') }}</p>
    <a-form layout="vertical" class="editor-form" @submit.prevent="save">
      <div class="manager-grid">
        <a-form-item :label="$t('runTools.market')">
          <a-select v-model="form.market" @change="resetMarket">
            <a-select-option v-for="m in markets" :key="m" :value="m">{{ t(m) }}</a-select-option>
          </a-select>
        </a-form-item>
        <a-form-item :label="$t('runTools.symbols')" class="span-two">
          <a-select v-model="poolId" show-search option-filter-prop="children" @change="changeScope">
            <a-select-option v-for="pool in scopes" :key="pool.id" :value="pool.id">{{ poolLabel(pool) }} · {{ pool.member_count }}</a-select-option>
            <a-select-option :value="0">{{ $t('runTools.manualBasket') }}</a-select-option>
          </a-select>
        </a-form-item>
        <template v-if="!poolId">
          <a-form-item class="wide" :label="$t('runTools.manualBasket')" required>
            <a-input v-model.trim="symbols" :placeholder="examples[form.market]" allow-clear />
            <div v-if="candidates.length" class="picks">
              <small>{{ $t('runTools.watchlist') }}</small>
              <a-button v-for="s in candidates" :key="s" size="small" :type="basket.includes(s) ? 'primary' : 'default'" @click="toggle(s)">{{ s }}</a-button>
            </div>
            <small v-else>{{ $t('runTools.symbolHint') }}</small>
          </a-form-item>
        </template>
        <a-form-item :label="$t('runTools.mode')">
          <a-select v-model="form.mode" @change="changeMode">
            <a-select-option value="signal">{{ $t('runTools.signal') }}</a-select-option>
            <a-select-option :disabled="form.market === 'CNStock'" value="live">{{ $t('runTools.live') }}</a-select-option>
          </a-select>
        </a-form-item>
        <a-form-item class="span-two" :label="$t('runTools.model')">
          <a-select v-model="form.model" show-search option-filter-prop="children">
            <a-select-option v-for="m in models" :key="m.id" :value="m.id">{{ m.id }}</a-select-option>
          </a-select>
        </a-form-item>
        <a-form-item v-if="form.mode !== 'signal'" class="wide" :label="$t('runTools.account')" required>
          <a-select v-model="form.credentialId" @change="form.confirmed = false">
            <a-select-option v-for="a in eligibleAccounts" :key="a.id" :value="a.id">{{ a.name }} · {{ a.exchange_id }} · {{ a.environment }}</a-select-option>
          </a-select>
        </a-form-item>
        <a-form-item :label="$t('runTools.capital') + ' · ' + currency">
          <a-input-number v-model="form.capital" :min="1" :max="1e12" :step="100" />
        </a-form-item>
        <a-form-item :label="$t('runTools.autoDrawdown')">
          <a-input-number v-model="form.drawdown" :min="0.1" :max="99" :placeholder="$t('runTools.managed')" />
        </a-form-item>
        <a-form-item :label="$t('runTools.profit')">
          <a-input-number v-model="form.profit" :min="0" :max="1000" placeholder="—" />
        </a-form-item>
      </div>
      <details class="execution-limits">
        <summary>{{ $t('runTools.risk') }} · {{ $t('runTools.advanced') }}</summary>
        <p class="manager-note">{{ $t('runTools.executionNote') }}</p>
        <div class="manager-grid">
          <a-form-item :label="$t('runTools.stop')">
            <a-input-number v-model="form.stop" :min="0.1" :max="99" placeholder="—" @change="form.confirmed = false" />
          </a-form-item>
          <a-form-item :label="$t('runTools.take')">
            <a-input-number v-model="form.take" :min="0" :max="500" placeholder="—" @change="form.confirmed = false" />
          </a-form-item>
          <a-form-item :label="$t('runTools.cap')">
            <a-input-number v-model="form.cap" :min="1" :max="100" placeholder="100" @change="form.confirmed = false" />
          </a-form-item>
          <a-form-item :label="$t('runTools.minTrade') + ' · ' + currency">
            <a-input-number v-model="form.minTrade" :min="0" :max="1e12" placeholder="—" @change="form.confirmed = false" />
          </a-form-item>
          <a-form-item :label="$t('runTools.feeBuffer') + ' · ' + currency">
            <a-input-number v-model="form.feeBuffer" :min="0" :max="1e12" placeholder="—" @change="form.confirmed = false" />
          </a-form-item>
        </div>
      </details>
      <p class="manager-note">{{ $t('runTools.peak') }}</p>
      <a-form-item :label="$t('runTools.name')"><a-input v-model.trim="form.name" :placeholder="suggestedName" :max-length="80" /></a-form-item>
      <a-checkbox v-if="form.mode === 'live'" v-model="form.confirmed">{{ $t(isForthrightSandbox ? 'runTools.paperConfirm' : 'runTools.liveConfirm') }}</a-checkbox>
      <a-alert v-if="error" :message="error" type="warning" show-icon />
      <a-button v-if="error && !form.model" @click="loadModels">{{ $t('runTools.retry') }}</a-button>
    </a-form>
  </section>
</template>

<script>
import { callRun, isForthrightPaper } from './client'

export default {
  name: 'InvestmentForm',
  data () {
    return {
      busy: false,
      error: '',
      symbols: '',
      pools: [],
      poolId: 0,
      manual: false,
      accounts: [],
      models: [],
      watchlist: [],
      markets: ['USStock', 'HKStock', 'CNStock', 'Crypto'],
      examples: { USStock: 'AAPL, NVDA', HKStock: '00700, 09636', CNStock: '600519, 600498', Crypto: 'BTC/USDT, ETH/USDT' },
      form: {
        mode: 'signal',
        credentialId: '',
        confirmed: false,
        name: '',
        model: '',
        market: 'USStock',
        frequency: 'adaptive',
        capital: 10000,
        drawdown: null,
        profit: '',
        stop: null,
        take: null,
        cap: null,
        minTrade: null,
        feeBuffer: null,
        weights: { technical: 20, fundamental: 20, events: 20, macro: 20, options: 20 }
      }
    }
  },
  computed: {
    eligibleAccounts () {
      return this.accounts.filter(a => a.exchange_id !== 'forthright' || a.account_type === 'securities')
    },
    isForthrightSandbox () {
      return this.eligibleAccounts.some(a => a.id === this.form.credentialId && isForthrightPaper(a))
    },
    scopes () {
      return this.pools.filter(p => p.market === this.form.market && p.market !== 'Crypto' && p.member_count > 0 && p.member_count <= 1200)
    },
    selectedPool () { return this.scopes.find(p => p.id === this.poolId) },
    suggestedName () {
      const scope = this.selectedPool ? this.poolLabel(this.selectedPool) : this.t(this.form.market)
      return (scope + ' · ' + this.$t('runTools.ai')).slice(0, 80)
    },
    currency () { return { USStock: 'USD', HKStock: 'HKD', CNStock: 'CNY', Crypto: 'USDT' }[this.form.market] },
    basket () { return [...new Set(this.symbols.toUpperCase().split(/[,，、;；\s]+/).filter(Boolean))] },
    candidates () {
      return this.watchlist.filter(r => r.market === this.form.market).map(r => r.symbol).filter(s => this.form.market !== 'Crypto' || s.endsWith('/USDT'))
    }
  },
  mounted () {
    callRun('universes').then(rows => {
      this.pools = Array.isArray(rows) ? rows : []
      if (!this.manual && !this.symbols) this.chooseScope()
    }).catch(() => {})
    this.loadModels()
    callRun('market/watchlist/get').then(rows => { this.watchlist = rows || [] }).catch(() => {})
  },
  methods: {
    t (key) { return this.$t('runTools.' + key) },
    poolLabel (pool) {
      const key = pool.name_i18n_key
      return key && this.$te(key) ? this.$t(key) : pool.name || pool.code
    },
    chooseScope () {
      const preferred = this.scopes.find(p => ['nasdaq100', 'hk_tech30', 'csi300'].includes(p.code)) || this.scopes[0]
      this.poolId = preferred ? preferred.id : 0
    },
    changeScope () {
      this.manual = !this.poolId
      this.form.confirmed = false
    },
    loadModels () {
      this.error = ''
      callRun('billing/ai-models').then(data => {
        this.models = data.models || []
        this.form.model = this.models.some(m => m.id === data.default_model) ? data.default_model : (this.models[0] || {}).id || ''
        if (!this.form.model) this.error = this.$t('runTools.noModel')
      }).catch(() => { this.error = this.$t('runTools.error') })
    },
    toggle (s) {
      const values = new Set(this.basket)
      if (values.has(s)) values.delete(s)
      else if (values.size < 1200) values.add(s)
      this.symbols = Array.from(values).join(', ')
    },
    resetMarket () {
      this.symbols = ''
      this.manual = false
      this.chooseScope()
      this.form.confirmed = false
      this.form.credentialId = ''
      if (this.form.market === 'CNStock') this.form.mode = 'signal'
    },
    async changeMode () {
      this.form.confirmed = false
      this.form.credentialId = ''
      if (this.form.mode !== 'signal') {
        try {
          this.accounts = (await callRun('credentials/list')).items || []
        } catch {
          this.error = this.$t('runTools.error')
        }
      }
    },
    async save () {
      if (this.busy) return
      const raw = this.form.drawdown
      const drawdown = raw == null || raw === '' ? null : Number(raw)
      const fields = { ...this.form }
      const ranges = { stop: [0.1, 99], take: [0, 500], cap: [1, 100], minTrade: [0, 1e12], feeBuffer: [0, 1e12] }
      for (const [key, [low, high]] of Object.entries(ranges)) {
        const value = this.form[key]
        if (value == null || value === '') {
          delete fields[key]
          continue
        }
        fields[key] = Number(value)
        if (!(fields[key] >= low && fields[key] <= high)) {
          this.error = this.$t('runTools.invalid')
          return
        }
      }
      if (!this.form.model || (drawdown != null && !(drawdown >= 0.1 && drawdown <= 99)) || (this.poolId ? !this.selectedPool : !this.basket.length || this.basket.length > 1200) ||
          (this.form.mode !== 'signal' && (this.form.market === 'CNStock' || !this.form.confirmed || !this.eligibleAccounts.some(a => a.id === this.form.credentialId)))) {
        this.error = this.$t('runTools.invalid')
        return
      }
      this.error = ''
      this.busy = true
      this.$emit('busy', true)
      try {
        const result = await callRun('strategies/ai-investment', 'post', {
          ...fields,
          name: this.form.name.trim() || this.suggestedName,
          poolId: this.poolId || null,
          symbols: this.poolId ? [] : this.basket,
          language: this.$i18n.locale,
          capital: Number(this.form.capital),
          profit: Number(this.form.profit || 0),
          drawdown
        })
        this.$emit('saved', { id: result.id, mode: 'create' })
      } catch (err) {
        this.error = this.$t(err?.response?.data?.msg === 'runTools.brokerBusy' ? 'runTools.brokerBusy' : 'runTools.invalid')
      } finally {
        this.busy = false
        this.$emit('busy', false)
      }
    }
  }
}
</script>

<style scoped>
.execution-limits summary { cursor: pointer; font-weight: 600; padding: 10px 0; }
.manager-form, .manager-form .editor-form, .manager-form .ant-checkbox-wrapper { color: var(--qd-text); }
.manager-grid { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); column-gap: 20px; }
.manager-grid > * { min-width: 0; }
.manager-grid .ant-input-number, .manager-grid .ant-select { width: 100%; }
.span-two { grid-column: span 2; }
.wide { grid-column: 1 / -1; }
.manager-form .manager-note, .manager-form .manager-intro, .manager-form small {
  color: var(--qd-text-secondary);
  font-size: 13px;
  line-height: 1.6;
}
.manager-intro { margin: 0 0 18px; }
.manager-note { margin: -4px 0 14px; }
.picks { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
@media (max-width: 700px) {
  .manager-grid { grid-template-columns: minmax(0,1fr); }
  .span-two { grid-column: auto; }
}
</style>
