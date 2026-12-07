<template>
  <a-card class="token-billing-panel" :title="$t('aiToken.title')">
    <a-spin :spinning="busy">
      <a-alert v-if="error && (!config || activeTab !== 'channels')" type="error" :message="error" show-icon />
      <a-button v-if="error && !config" class="meter-retry" :loading="busy" @click="load">{{ $t('aiToken.retry') }}</a-button>
      <template v-if="config">
        <div class="meter-summary">
          <span>{{ $t('aiToken.channel') }}: <strong>{{ activeChannel ? activeChannel.id : '—' }}</strong></span>
          <span>{{ $t('aiToken.defaultModel') }}: <strong>{{ activeChannel ? activeChannel.default_model : '—' }}</strong></span>
          <span>{{ $t('aiToken.billingStatus') }}: <strong>{{ $t(billingEnabled ? 'aiToken.billingOn' : 'aiToken.billingOff') }}</strong></span>
          <meter-help :text="$t('aiToken.routingHelp')" />
        </div>
        <a-tabs v-model="activeTab" :animated="false" @change="tabChanged">
          <a-tab-pane key="channels" :tab="$t('aiToken.channels')">
            <section class="meter-section">
              <h3>{{ $t('aiToken.connectionTitle') }}<meter-help :text="$t('aiToken.connectionHelp')" /></h3>
              <a-alert v-if="presetsFailed" type="warning" show-icon :message="$t('aiToken.presetsFailed')" />
              <div class="meter-grid">
                <label>{{ $t('aiToken.provider') }}<a-select :value="editingProvider || undefined" :placeholder="$t('aiToken.chooseProvider')" :aria-label="$t('aiToken.provider')" @change="selectProvider"><a-select-option v-for="p in providers" :key="p" :value="p">{{ providerName(p) }}</a-select-option></a-select></label>
                <label v-if="providerChannels.length > 1">{{ $t('aiToken.connectionName') }}<a-select v-model="editingId" :aria-label="$t('aiToken.connectionName')"><a-select-option v-for="c in providerChannels" :key="c.id" :value="c.id">{{ c.id }}</a-select-option></a-select></label>
              </div>
              <template v-for="channel in editingChannels">
                <div :key="channel.id">
                  <div class="meter-grid">
                    <label>{{ $t('aiToken.url') }}<a-input v-model="channel.base_url" /></label>
                    <label><span class="meter-key-label">{{ $t('aiToken.key') }}<a
                      v-if="providerKeyUrl(channel.provider)"
                      :href="providerKeyUrl(channel.provider)"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="meter-key-link"
                      @click.stop><a-icon type="link" />{{ $t('settings.link.getApiKey') }}</a></span><a-input-password v-model="channel.api_key" :placeholder="$t(channel.has_key ? 'aiToken.keyRetained' : 'aiToken.keyPlaceholder')" autocomplete="new-password" /></label>
                  </div>
                  <div class="meter-actions meter-channel-state">
                    <a-button type="primary" :loading="busy" @click="saveConnection(channel)">{{ $t('aiToken.saveConnection') }}</a-button>
                    <a-tag :color="connectionSaved(channel) ? 'green' : 'orange'">{{ $t(connectionSaved(channel) ? 'aiToken.connectionSaved' : 'aiToken.connectionUnsaved') }}</a-tag>
                    <a-button :disabled="config.selected_channel === channel.id || !channelReady(channel)" @click="useChannel(channel)">{{ $t(config.selected_channel === channel.id ? 'aiToken.channelSelected' : 'aiToken.useChannel') }}</a-button>
                    <meter-help :text="$t(channelReady(channel) ? 'aiToken.channelSaveHelp' : 'aiToken.channelSetupHelp')" />
                  </div>
                  <details class="meter-note meter-connection-advanced"><summary>{{ $t('aiToken.connectionAdvanced') }}</summary>
                    <div class="meter-grid"><label>{{ $t('aiToken.channelId') }}<a-input :value="channel.id" disabled /></label></div>
                    <div class="meter-actions"><a-button size="small" icon="plus" @click="addConnection">{{ $t('aiToken.addConnection') }}</a-button><a-popconfirm :title="$t('aiToken.removeConnectionConfirm')" @confirm="removeConnection(channel)"><a-button size="small" type="danger" :disabled="config.selected_channel === channel.id">{{ $t('aiToken.remove') }}</a-button></a-popconfirm></div>
                  </details>
                </div>
              </template>
            </section>
            <section v-for="channel in editingChannels" :key="channel.id" class="meter-section">
              <div class="meter-section-heading">
                <h3>{{ $t('aiToken.modelsTitle') }}<meter-help :text="$t('aiToken.modelsHelp')" /></h3>
                <a-button type="primary" icon="cloud-download" :loading="busy" :disabled="!connectionSaved(channel)" @click="discover(channel)">{{ $t('aiToken.discover') }}</a-button>
              </div>
              <p class="meter-note meter-workflow">{{ $t('aiToken.modelWorkflow') }}</p>
              <a-alert v-if="error" type="error" :message="error" show-icon />
              <a-alert v-else-if="discoveryNotice" :message="discoveryNotice" type="info" show-icon />
              <p v-if="!connectionSaved(channel)" class="meter-note">{{ $t('aiToken.saveBeforeDiscovery') }}</p>
              <div class="meter-grid">
                <label><span>{{ $t('aiToken.defaultModel') }}<meter-help :text="$t('aiToken.defaultHelp')" /></span><a-select v-model="channel.default_model" show-search :placeholder="$t('aiToken.chooseModel')" :aria-label="$t('aiToken.defaultModel')"><a-select-option v-for="model in channel.models.filter(m => m.enabled && m.usage_verified)" :key="model.id" :value="model.id">{{ model.id }}</a-select-option></a-select></label>
              </div>
              <div class="meter-actions">
                <a-button icon="plus" @click="addModel(channel)">{{ $t('aiToken.addModel') }}</a-button>
                <span class="meter-note">{{ $t('aiToken.rateLegend') }}<meter-help :text="$t('aiToken.rateLegendHelp')" /></span>
                <span class="meter-note">{{ $t('aiToken.verifyShort') }}<meter-help :text="$t('aiToken.verifiedHelp')" /></span>
              </div>
              <div class="meter-grid meter-model-filters">
                <label>{{ $t('aiToken.searchModels') }}<a-input v-model="modelSearch" allow-clear :placeholder="$t('aiToken.searchModelsHint')" /></label>
                <label>{{ $t('aiToken.filterStatus') }}<a-select v-model="modelFilter" :aria-label="$t('aiToken.filterStatus')"><a-select-option v-for="status in modelStatuses" :key="status" :value="status">{{ $t('aiToken.filter_' + status) }}</a-select-option></a-select></label>
              </div>
              <div class="meter-actions"><span class="meter-note">{{ $t('aiToken.filteredCount', { count: filteredModels.length, total: channel.models.length, enabled: channel.models.filter(m => m.enabled).length }) }}</span><a-button v-if="modelSearch || modelFilter !== 'all'" size="small" @click="resetModelFilters">{{ $t('aiToken.clearFilters') }}</a-button></div>
              <div v-if="pagedModels.length" class="meter-table-wrap"><table class="meter-table meter-model-table"><thead><tr>
                <th class="meter-enabled">{{ $t('aiToken.enabled') }}</th><th class="meter-verified">{{ $t('aiToken.verified') }}</th>
                <th>{{ $t('aiToken.model') }}</th><th v-for="key in rateKeys" :key="key">{{ $t('aiToken.' + key) }}<meter-help v-if="key.startsWith('cache_')" :text="$t('aiToken.cacheNotApplicableHelp')" /></th>
                <th>{{ $t('aiToken.maxInput') }}</th><th>{{ $t('aiToken.maxOutput') }}</th><th />
              </tr></thead><tbody><tr v-for="{ model, index } in pagedModels" :key="index">
                <td class="meter-enabled"><a-checkbox v-model="model.enabled" :aria-label="$t('aiToken.enabled') + ' ' + model.id" /></td><td class="meter-verified"><a-checkbox v-model="model.usage_verified" :aria-label="$t('aiToken.verified') + ' ' + model.id" /></td>
                <td><a-input v-model="model.id" :aria-label="$t('aiToken.model')" /></td>
                <td v-for="key in rateKeys" :key="key"><a-input
                  :value="rateInputValue(model, key)"
                  :placeholder="$t(key.startsWith('cache_') ? 'aiToken.cacheBlank' : 'aiToken.missingPrice')"
                  :aria-label="$t('aiToken.' + key)"
                  @focus="editRateInput(model, key)"
                  @input="setRateInput(model, key, $event)"
                  @blur="editingRate = null" /><small v-if="model.costs && model.costs[key] != null" class="meter-cost">{{ $t('aiToken.sourceCost', { value: compactDecimal(model.costs[key]) }) }}</small></td>
                <td><a-input-number v-model="model.max_input" :min="1" /></td><td><a-input-number v-model="model.max_output" :min="1" /></td>
                <td><a-button size="small" @click="channel.models.splice(index, 1)">{{ $t('aiToken.remove') }}</a-button></td>
              </tr></tbody></table></div>
              <p v-else class="meter-empty">{{ $t(channel.models.length ? 'aiToken.noModelMatches' : 'aiToken.noModelsYet') }}</p>
              <div v-if="filteredModels.length" class="meter-pagination"><a-pagination v-model="modelPage" :total="filteredModels.length" :page-size="modelPageSize" show-less-items /></div>
              <div class="meter-actions"><a-button type="primary" :loading="busy" :disabled="!connectionSaved(channel)" @click="saveModels(channel)">{{ $t('aiToken.saveModels') }}</a-button><meter-help :text="$t('aiToken.modelsSaveHelp')" /></div>
            </section>
          </a-tab-pane>
          <a-tab-pane key="calculator" :tab="$t('aiToken.pricingTab')">
            <div class="meter-note">{{ $t('aiToken.rateLegend') }}<meter-help :text="$t('aiToken.intro') + ' ' + $t('aiToken.discoveryHelp')" /></div>
            <div class="meter-grid">
              <label>{{ $t('aiToken.creditsUsd') }}<a-input v-model="config.credits_per_usd" /></label>
              <label><span>{{ $t('aiToken.markup') }}<meter-help :text="$t('aiToken.markupDefaultHelp')" /></span><a-input v-model="config.markup" /></label>
            </div>
            <details class="meter-limits">
              <summary>{{ $t('aiToken.safetyLimits') }}</summary>
              <meter-help :text="$t('aiToken.safetyHelp')" />
              <div class="meter-grid">
                <label>{{ $t('aiToken.fee') }}<a-input v-model="config.payment_fee_percent" /></label>
                <label>{{ $t('aiToken.budget') }}<a-input v-model="config.run_budget" /></label>
                <label>{{ $t('aiToken.attempts') }}<a-input-number v-model="config.max_attempts" :min="1" :max="30" /></label>
              </div>
            </details>
            <div class="meter-actions"><a-button icon="calculator" :loading="busy" @click="previewRates">{{ $t('aiToken.previewPrices') }}</a-button><meter-help :text="$t('aiToken.previewHelp')" /></div>
            <div v-if="pricePreview" class="meter-results">
              <a-alert v-if="pricePreview.skipped.length" type="warning" show-icon :message="$t('aiToken.skippedPrices', { count: pricePreview.skipped.length })" :description="pricePreview.skipped.join(', ')" />
              <div v-if="pricePreview.rows.length" class="meter-table-wrap">
                <table class="meter-table meter-preview-table">
                  <thead><tr><th>{{ $t('aiToken.applyPrice') }}</th><th>{{ $t('aiToken.model') }}</th><th v-for="key in rateKeys" :key="key">{{ $t('aiToken.' + key) }}</th></tr></thead>
                  <tbody><tr v-for="row in pricePreview.rows" :key="row.key">
                    <td><a-checkbox v-model="row.selected" :disabled="!row.changed" :aria-label="row.key" /></td>
                    <td>{{ row.key }}</td>
                    <td v-for="key in rateKeys" :key="key"><span v-if="rateChanged(row.previous[key], row.rates[key])" class="meter-old-rate">{{ displayRate(row.previous[key]) }}</span><strong>{{ displayRate(row.rates[key]) }}</strong></td>
                  </tr></tbody>
                </table>
              </div>
              <p v-else class="meter-note">{{ $t('aiToken.noPricedModels') }}</p>
              <p v-if="pricePreview.rows.length && !pricePreview.rows.some(row => row.changed)" class="meter-note">{{ $t('aiToken.noPriceChanges') }}</p>
              <div class="meter-actions"><a-button :disabled="!pricePreview.rows.some(row => row.selected)" @click="applyPreview">{{ $t('aiToken.applyPreview') }}</a-button><a-button @click="pricePreview = null">{{ $t('aiToken.cancelPreview') }}</a-button></div>
            </div>
          </a-tab-pane>
          <a-tab-pane key="advanced" :tab="$t('aiToken.advancedTab')">
            <p class="meter-note">{{ $t('aiToken.advancedHelp') }}</p>
          </a-tab-pane>
        </a-tabs>
        <template v-if="activeTab === 'calculator'">
          <div class="meter-actions"><a-button type="primary" :loading="busy" @click="save">{{ $t('aiToken.save') }}</a-button><a-button @click="load">{{ $t('aiToken.refresh') }}</a-button><meter-help :text="$t('aiToken.saveScope')" /></div>
        </template>
      </template>
    </a-spin>
  </a-card>
</template>

<script>
import { loadTokenBilling, saveTokenBilling, importTokenChannels, discoverTokenModels, recommendTokenRates } from '@/api/aiTokenBilling'
import MeterHelp from './MeterHelp.vue'

export default {
  name: 'AiTokenBillingPanel',
  components: { MeterHelp },
  props: { billingEnabled: Boolean },
  data: () => ({
    activeTab: 'channels',
    config: null,
    busy: false,
    error: '',
    discoveryNotice: '',
    pricePreview: null,
    editingProvider: '',
    editingId: '',
    providerPresets: [],
    presetsFailed: false,
    savedConnections: {},
    savedCatalog: null,
    pendingPrices: {},
    modelSearch: '',
    modelFilter: 'all',
    modelPage: 1,
    modelPageSize: 20,
    modelStatuses: ['all', 'enabled', 'disabled', 'unverified', 'incomplete'],
    editingRate: null,
    rateKeys: ['input', 'output', 'cache_read', 'cache_write'],
    providers: ['openrouter', 'openai', 'google', 'deepseek', 'grok', 'atlascloud', 'custom', 'minimax', 'litellm']
  }),
  computed: {
    activeChannel () { return this.savedCatalog?.channels.find(c => c.id === this.savedCatalog.selected_channel) },
    providerChannels () { return this.config.channels.filter(c => c.provider === this.editingProvider) },
    editingChannels () { return this.config.channels.filter(c => c.id === this.editingId) },
    filteredModels () {
      const channel = this.config?.channels.find(c => c.id === this.editingId)
      const query = this.modelSearch.trim().toLowerCase()
      return (channel?.models || []).map((model, index) => ({ model, index })).filter(({ model }) => {
        if (!model.id.toLowerCase().includes(query)) return false
        if (this.modelFilter === 'enabled') return model.enabled
        if (this.modelFilter === 'disabled') return !model.enabled
        if (this.modelFilter === 'unverified') return !model.usage_verified
        if (this.modelFilter === 'incomplete') return !this.modelComplete(model)
        return true
      })
    },
    pagedModels () { return this.filteredModels.slice((this.modelPage - 1) * this.modelPageSize, this.modelPage * this.modelPageSize) }
  },
  watch: {
    config: { deep: true, handler () { this.pricePreview = null } },
    modelSearch () { this.modelPage = 1 },
    modelFilter () { this.modelPage = 1 },
    editingId () { this.resetModelFilters(); this.error = ''; this.discoveryNotice = '' },
    'filteredModels.length' (count) { this.modelPage = Math.min(this.modelPage, Math.max(1, Math.ceil(count / this.modelPageSize))) }
  },
  mounted () { this.$emit('tab-change', this.activeTab); this.load() },
  methods: {
    providerKeyUrl (provider) {
      const urls = {
        openrouter: 'https://openrouter.ai/keys',
        openai: 'https://platform.openai.com/api-keys',
        google: 'https://aistudio.google.com/apikey',
        deepseek: 'https://platform.deepseek.com/api_keys',
        grok: 'https://console.x.ai/',
        atlascloud: 'https://www.atlascloud.ai/docs/api-keys',
        minimax: 'https://platform.minimax.io'
      }
      return Object.prototype.hasOwnProperty.call(urls, provider) ? urls[provider] : ''
    },
    async run (fn) {
      this.busy = true
      this.error = ''
      try { return await fn() } catch (e) {
        const code = e.response?.data?.msg || e.message
        const detail = e.response?.data?.data || e.details
        if (['missing_model_rate', 'invalid_model_rate'].includes(code) && detail?.model && this.rateKeys.includes(detail.field)) {
          this.modelSearch = detail.model
          this.modelFilter = 'all'
          this.modelPage = 1
          this.error = this.$t('aiToken.errorModelRate', { model: detail.model, field: this.$t('aiToken.' + detail.field), reason: this.$t(code === 'missing_model_rate' ? 'aiToken.rateRequired' : 'aiToken.errorRate') })
          return
        }
        const keys = {
          model_usage_not_verified: 'errorUnverified',
          select_verified_model: 'errorUnverified',
          catalog_revision_conflict: 'errorRevision',
          select_enabled_channel: 'errorChannel',
          channel_not_found: 'errorChannel',
          default_model_not_in_catalog: 'errorDefaultModel',
          invalid_pricing_assumption: 'errorPricing',
          pricing_preview_stale: 'previewStale',
          invalid_decimal: 'errorRate',
          model_discovery_failed: 'errorDiscovery',
          model_discovery_key_required: 'errorDiscoveryKey',
          model_discovery_unauthorized: 'errorDiscoveryAuth',
          model_discovery_forbidden: 'errorDiscoveryForbidden',
          model_discovery_not_supported: 'errorDiscoveryUnsupported',
          model_discovery_rate_limited: 'errorDiscoveryRateLimit',
          model_discovery_unavailable: 'errorDiscoveryUnavailable',
          model_discovery_timeout: 'errorDiscoveryTimeout',
          model_discovery_network: 'errorDiscoveryNetwork',
          model_discovery_redirect: 'errorDiscoveryRedirect',
          native_model_discovery_unavailable: 'errorDiscoveryNative',
          model_discovery_url_required: 'errorDiscoveryUrl',
          invalid_model_catalog: 'errorDiscoveryFormat',
          model_catalog_too_large: 'errorDiscoveryLarge',
          connection_not_saved: 'saveBeforeDiscovery'
        }
        this.error = this.$t('aiToken.' + (keys[code] || 'failed'))
      } finally { this.busy = false }
    },
    unwrap (r) { if (!r || r.code !== 1) { const error = new Error(r?.msg || 'request_failed'); error.details = r?.data; throw error } return r.data },
    load () {
      return this.run(async () => {
        this.config = this.unwrap(await loadTokenBilling())
        this.savedCatalog = this.clone(this.config)
        this.pendingPrices = {}
        this.rememberConnections()
        this.restoreEditor()
        this.discoveryNotice = ''
        this.presetsFailed = false
        try { this.providerPresets = this.unwrap(await importTokenChannels()) } catch (e) { this.providerPresets = []; this.presetsFailed = true }
      })
    },
    save () {
      return this.run(async () => {
        const payload = this.clone(this.savedCatalog)
        for (const key of ['credits_per_usd', 'markup', 'payment_fee_percent', 'run_budget', 'max_attempts']) payload[key] = this.config[key]
        for (const channel of payload.channels) {
          for (const model of channel.models) {
            const rates = this.pendingPrices[JSON.stringify([channel.id, model.id])]
            if (rates) model.rates = this.clone(rates)
          }
        }
        await this.persist(payload)
        this.pendingPrices = {}
        this.$message.success(this.$t('aiToken.saved'))
      })
    },
    clone (value) { return JSON.parse(JSON.stringify(value)) },
    async persist (payload) {
      const saved = this.unwrap(await saveTokenBilling(payload))
      this.savedCatalog = this.clone(saved)
      this.config.revision = saved.revision
      this.savedConnections = Object.fromEntries(saved.channels.map(c => [c.id, this.connectionFingerprint(c)]))
      return saved
    },
    saveConnection (channel) {
      return this.run(async () => {
        const payload = this.clone(this.savedCatalog)
        let target = payload.channels.find(c => c.id === channel.id)
        if (!target) { target = { id: channel.id, enabled: false, default_model: '', models: [] }; payload.channels.push(target) }
        for (const key of ['provider', 'base_url', 'key_env', 'api_key']) target[key] = channel[key] || ''
        const saved = await this.persist(payload)
        const result = saved.channels.find(c => c.id === channel.id)
        for (const key of ['base_url', 'has_key']) this.$set(channel, key, result[key])
        this.$set(channel, 'api_key', '')
        this.$message.success(this.$t('aiToken.connectionSavedHelp'))
      })
    },
    saveModels (channel) {
      return this.run(async () => {
        if (!this.connectionSaved(channel)) throw new Error('connection_not_saved')
        this.validateModelRates(channel)
        const payload = this.clone(this.savedCatalog)
        const target = payload.channels.find(c => c.id === channel.id)
        for (const key of ['models', 'default_model', 'enabled']) target[key] = this.clone(channel[key])
        if (this.config.selected_channel === channel.id) payload.selected_channel = channel.id
        await this.persist(payload)
        for (const key of Object.keys(this.pendingPrices)) {
          if (JSON.parse(key)[0] === channel.id) delete this.pendingPrices[key]
        }
        this.$message.success(this.$t('aiToken.modelsSaved'))
      })
    },
    resetModelFilters () { this.modelSearch = ''; this.modelFilter = 'all'; this.modelPage = 1 },
    addModel (channel) { channel.models.unshift(this.newModel()); this.resetModelFilters() },
    cacheNotApplicable (model, key) {
      return key.startsWith('cache_') && (model.rates[key] == null || String(model.rates[key]).trim() === '')
    },
    validRate (value) { return value != null && String(value).trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= 1000000000 },
    validateModelRates (channel) {
      for (const model of channel.models) {
        for (const key of this.rateKeys) {
          if (this.cacheNotApplicable(model, key)) continue
          const value = model.rates[key]
          const missing = value == null || String(value).trim() === ''
          if ((model.enabled || !missing) && !this.validRate(value)) {
            const error = new Error(missing ? 'missing_model_rate' : 'invalid_model_rate')
            error.details = { model: model.id, field: key }
            throw error
          }
        }
      }
    },
    modelComplete (model) { return model.max_input > 0 && model.max_output > 0 && this.rateKeys.every(k => this.cacheNotApplicable(model, k) || this.validRate(model.rates[k])) },
    newModel (id = '') { return { id, enabled: false, usage_verified: false, max_input: null, max_output: null, rates: { input: null, output: null, cache_read: null, cache_write: null } } },
    compactDecimal (value) {
      if (value == null || value === '') return ''
      return String(value).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
    },
    rateInputValue (model, key) {
      return this.editingRate?.model === model && this.editingRate.key === key ? this.editingRate.value : this.compactDecimal(model.rates[key])
    },
    editRateInput (model, key) { this.editingRate = { model, key, value: this.compactDecimal(model.rates[key]) } },
    setRateInput (model, key, event) {
      if (this.editingRate?.model === model && this.editingRate.key === key) this.editingRate.value = event.target.value
      this.$set(model.rates, key, event.target.value)
    },
    channelReady (channel) {
      return channel.models.some(m => m.id === channel.default_model && m.enabled && m.usage_verified && this.modelComplete(m))
    },
    useChannel (channel) {
      if (!this.channelReady(channel)) return
      channel.enabled = true
      this.config.selected_channel = channel.id
    },
    providerName (provider) {
      return { openrouter: 'OpenRouter', openai: 'OpenAI', google: 'Google', deepseek: 'DeepSeek', grok: 'xAI / Grok', atlascloud: 'AtlasCloud', minimax: 'MiniMax', litellm: 'LiteLLM', custom: this.$t('aiToken.customProvider') }[provider] || provider
    },
    restoreEditor () {
      const channels = this.config.channels || []
      const channel = channels.find(c => c.id === this.editingId) || channels.find(c => c.id === this.config.selected_channel) || channels[0]
      this.editingId = channel?.id || ''
      this.editingProvider = channel?.provider || ''
    },
    selectProvider (provider) {
      this.editingProvider = provider
      this.discoveryNotice = ''
      const channels = this.config.channels.filter(c => c.provider === provider)
      const channel = channels.find(c => c.id === this.config.selected_channel) || channels[0]
      if (channel) { this.editingId = channel.id; return }
      this.addConnection(true)
    },
    addConnection (usePreset = false) {
      const provider = this.editingProvider
      if (!provider) return
      const preset = usePreset === true && this.providerPresets.find(c => c.provider === provider)
      let id = provider
      let suffix = 2
      while (this.config.channels.some(c => c.id === id)) id = provider + '-' + suffix++
      const channel = preset ? JSON.parse(JSON.stringify(preset)) : { base_url: '', key_env: '', default_model: '', models: [] }
      Object.assign(channel, { id, provider, api_key: '', enabled: false })
      this.config.channels.push(channel)
      this.editingId = id
    },
    removeConnection (channel) {
      if (channel.id === this.config.selected_channel) return
      if (this.savedCatalog?.channels.some(c => c.id === channel.id)) {
        return this.run(async () => {
          const payload = this.clone(this.savedCatalog)
          payload.channels = payload.channels.filter(c => c.id !== channel.id)
          await this.persist(payload)
          this.config.channels = this.config.channels.filter(c => c !== channel)
          this.restoreEditor()
        })
      }
      this.config.channels = this.config.channels.filter(c => c !== channel)
      this.restoreEditor()
    },
    connectionFingerprint (channel) { return JSON.stringify([channel.provider, channel.base_url, channel.key_env || '']) },
    rememberConnections () {
      this.savedConnections = Object.fromEntries((this.config.channels || []).map(c => [c.id, this.connectionFingerprint(c)]))
    },
    connectionSaved (channel) { return !channel.api_key?.trim() && this.savedConnections[channel.id] === this.connectionFingerprint(channel) },
    discover (channel) {
      return this.run(async () => {
        this.discoveryNotice = ''
        if (!this.connectionSaved(channel)) throw new Error('connection_not_saved')
        const pricing = { credits_per_usd: this.config.credits_per_usd, markup: this.config.markup, payment_fee_percent: this.config.payment_fee_percent }
        const data = this.unwrap(await discoverTokenModels(channel.id, pricing))
        let incomplete = 0
        data.items.forEach(metadata => {
          let model = channel.models.find(x => x.id === metadata.id)
          if (!model) { model = this.newModel(metadata.id); channel.models.push(model) }
          if (metadata.costs) this.$set(model, 'costs', metadata.costs)
          this.$set(model, 'reasoning', metadata.reasoning || null)
          for (const key of this.rateKeys) {
            if (model.rates[key] == null || String(model.rates[key]).trim() === '') this.$set(model.rates, key, metadata.rates?.[key] ?? null)
          }
          for (const key of ['max_input', 'max_output']) {
            if (model[key] == null || model[key] === '') this.$set(model, key, metadata[key] ?? null)
          }
          if (!this.modelComplete(model)) incomplete++
        })
        this.discoveryNotice = this.$t('aiToken.discoveryResult', { count: data.items.length, incomplete }) + (data.truncated ? ' ' + this.$t('aiToken.truncated') : '')
      })
    },
    pricingSnapshot () {
      return JSON.stringify({ ...this.pricingAssumptions(), channels: this.config.channels.map(c => ({ id: c.id, enabled: c.enabled, models: c.models.map(m => ({ id: m.id, enabled: m.enabled, costs: m.costs, rates: m.rates })) })) })
    },
    pricingAssumptions () {
      return { credits_per_usd: this.config.credits_per_usd, markup: this.config.markup, payment_fee_percent: this.config.payment_fee_percent }
    },
    displayRate (value) {
      if (value == null || value === '') return '—'
      const number = Number(value)
      return Number.isFinite(number) ? number.toLocaleString(this.$i18n?.locale || 'en-US', { maximumFractionDigits: 6 }) : '—'
    },
    rateChanged (previous, next) {
      const emptyPrevious = previous == null || previous === ''
      const emptyNext = next == null || next === ''
      return emptyPrevious || emptyNext ? emptyPrevious !== emptyNext : Number(previous) !== Number(next)
    },
    previewRates () {
      return this.run(async () => {
        this.pricePreview = null
        const snapshot = this.pricingSnapshot()
        const assumptions = this.pricingAssumptions()
        const rows = []
        const skipped = []
        for (const channel of this.config.channels.filter(c => c.enabled)) {
          for (const model of channel.models.filter(m => m.enabled)) {
            const key = channel.id + ' / ' + model.id
            if (this.rateKeys.some(k => !this.cacheNotApplicable(model, k) && (model.costs?.[k] == null || String(model.costs[k]).trim() === ''))) { skipped.push(key); continue }
            const costs = Object.fromEntries(this.rateKeys.map(k => [k, this.cacheNotApplicable(model, k) ? '0' : model.costs[k]]))
            const rates = this.unwrap(await recommendTokenRates({ ...assumptions, costs }))
            for (const k of this.rateKeys) if (this.cacheNotApplicable(model, k)) rates[k] = null
            const changed = this.rateKeys.some(k => this.rateChanged(model.rates[k], rates[k]))
            rows.push({ key, model, previous: { ...model.rates }, rates, changed, selected: changed })
          }
        }
        if (snapshot !== this.pricingSnapshot()) throw new Error('pricing_preview_stale')
        this.pricePreview = { rows, skipped, snapshot }
      })
    },
    applyPreview () {
      if (!this.pricePreview) return
      if (this.pricePreview.snapshot !== this.pricingSnapshot()) { this.pricePreview = null; this.error = this.$t('aiToken.previewStale'); return }
      this.pricePreview.rows.filter(row => row.selected).forEach(row => {
        this.$set(row.model, 'rates', { ...row.rates })
        const channel = this.config.channels.find(c => c.models.includes(row.model))
        this.pendingPrices[JSON.stringify([channel.id, row.model.id])] = { ...row.rates }
      })
      this.pricePreview = null
      this.$message.success(this.$t('aiToken.pricesApplied'))
    },
    tabChanged (tab) { this.$emit('tab-change', tab) }
  }
}
</script>

<style scoped lang="less">
.token-billing-panel {
  margin-bottom: 20px;
  min-width: 0;
  max-width: 100%;
  color: var(--qd-text, #1f2937);
  background: var(--qd-surface, #fff);
  border-color: var(--qd-border, #e2e8f0);
  h4 { color: inherit; }
  ::v-deep .ant-tabs-content { color: var(--qd-text, #1f2937); }
  ::v-deep .ant-checkbox-wrapper,
  ::v-deep .ant-radio-wrapper { color: var(--qd-text, #1f2937); }
  ::v-deep .ant-btn:not(.ant-btn-primary):not(.ant-btn-danger) { background: var(--qd-surface, #fff); border-color: var(--qd-border, #e2e8f0); color: var(--qd-text, #1f2937); }
  ::v-deep .ant-collapse,
  ::v-deep .ant-collapse-content { background: var(--qd-surface, #fff); border-color: var(--qd-border, #e2e8f0); color: inherit; }
  ::v-deep .ant-collapse-item { border-color: var(--qd-border, #e2e8f0); }
  ::v-deep .ant-collapse-header { background: var(--qd-surface-subtle, #f7f9fc); color: var(--qd-text, #1f2937) !important; }
}
.meter-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(~"min(220px, 100%)", 1fr)); gap: 16px; margin: 16px 0; }
.meter-section { padding: 20px; margin: 16px 0; border: 1px solid var(--qd-border, #e2e8f0); border-radius: 8px; min-width: 0; }
.meter-section h3 { color: var(--qd-text, #1f2937); font-size: 16px; font-weight: 600; margin: 0 0 8px; }
.meter-section-heading { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 8px; }
.meter-connection-advanced { margin-top: 16px; }
.meter-connection-advanced summary { cursor: pointer; }
.meter-empty { padding: 24px 12px; text-align: center; background: var(--qd-surface-subtle, #f7f9fc); color: var(--qd-text-secondary, #5f6b7a); border-radius: 6px; }
.meter-grid label { display: flex; flex-direction: column; gap: 6px; font-size: 13px; }
.meter-key-label { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.meter-key-link { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 4px; color: var(--primary-color, #1890ff); background: color-mix(in srgb, var(--primary-color, #1890ff) 8%, transparent); font-size: 12px; }
.meter-key-link:hover, .meter-key-link:focus-visible { color: var(--primary-color-active, #096dd9); background: color-mix(in srgb, var(--primary-color, #1890ff) 18%, transparent); }
.meter-grid .ant-select, .meter-grid .ant-input-number { width: 100%; }
.meter-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; margin: 16px 0; }
.meter-note { color: var(--qd-text-secondary, #5f6b7a); font-size: 13px; line-height: 1.7; }
.meter-cost { display: block; margin-top: 4px; color: var(--qd-text-secondary, #5f6b7a); font-size: 11px; white-space: nowrap; }
.meter-workflow { margin: 8px 0; }
.meter-retry { margin-top: 12px; }
.meter-limits { border-top: 1px solid var(--qd-border, #e2e8f0); padding: 16px 0; margin-top: 20px; }
.meter-limits summary { cursor: pointer; font-weight: 500; }
.meter-table.meter-preview-table { min-width: 720px; table-layout: fixed; }
.meter-table.meter-preview-table th:first-child, .meter-table.meter-preview-table td:first-child { width: 60px; min-width: 60px; }
.meter-table.meter-preview-table th:nth-child(2), .meter-table.meter-preview-table td:nth-child(2) { width: 230px; min-width: 230px; overflow-wrap: anywhere; }
.meter-old-rate { display: block; text-decoration: line-through; color: var(--qd-text-secondary, #5f6b7a); }
.meter-table-wrap { overflow: auto; max-height: 460px; }
.meter-table { width: 100%; min-width: 1100px; }
.meter-table th, .meter-table td { padding: 8px; text-align: left; }
.meter-table th { position: sticky; top: 0; z-index: 1; background: var(--qd-surface, #fff); font-weight: 500; font-size: 12px; }
.meter-table td:first-child { min-width: 220px; }
.meter-table td { min-width: 100px; }
.meter-model-table { border-collapse: separate; border-spacing: 0; }
.meter-model-table .meter-enabled, .meter-model-table .meter-verified { position: sticky; z-index: 2; background: var(--qd-surface, #fff); text-align: center; }
.meter-model-table td.meter-enabled, .meter-model-table th.meter-enabled { left: 0; width: 64px; min-width: 64px; max-width: 64px; }
.meter-model-table .meter-verified { left: 64px; width: 100px; min-width: 100px; max-width: 100px; border-right: 1px solid var(--qd-border, #e2e8f0); }
.meter-model-table th.meter-enabled, .meter-model-table th.meter-verified { z-index: 3; }
.meter-model-table td:nth-child(3) { min-width: 240px; }
.meter-results { margin: 20px 0; }
.meter-model-filters { grid-template-columns: minmax(0, 2fr) minmax(140px, 1fr); }
.meter-pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.meter-summary { display: flex; flex-wrap: wrap; gap: 12px 24px; padding: 16px; margin-bottom: 16px; border: 1px solid var(--qd-border, #e2e8f0); border-radius: 8px; background: var(--qd-surface-subtle, #f7f9fc); font-size: 13px; overflow-wrap: anywhere; }
@media (max-width: 768px) {
  .meter-model-filters { grid-template-columns: minmax(0, 1fr); }
  .meter-section { padding: 12px; }
  .token-billing-panel ::v-deep .ant-card-body { padding: 12px; }
  .token-billing-panel ::v-deep .ant-collapse-content-box { padding: 12px; }
}
</style>
