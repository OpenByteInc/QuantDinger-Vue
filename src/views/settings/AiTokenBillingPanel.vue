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
              <h3>{{ $t('aiToken.channelConnection') }}</h3>
              <a-alert v-if="presetsFailed" type="warning" show-icon :message="$t('aiToken.presetsFailed')" />
              <div class="meter-grid">
                <label>{{ $t('aiToken.provider') }}<a-select :value="editingProvider || undefined" :placeholder="$t('aiToken.chooseProvider')" :aria-label="$t('aiToken.provider')" :disabled="busy" @change="selectProvider"><a-select-option v-for="p in providers" :key="p" :value="p">{{ providerName(p) }}</a-select-option></a-select></label>
                <label v-if="providerChannels.length > 1">{{ $t('aiToken.connectionName') }}<a-select v-model="editingId" :aria-label="$t('aiToken.connectionName')" :disabled="busy"><a-select-option v-for="c in providerChannels" :key="c.id" :value="c.id">{{ c.id }}</a-select-option></a-select></label>
                <template v-for="channel in editingChannels">
                  <label v-if="channel.provider !== 'ollama'" :key="channel.id + '-key'"><span class="meter-key-label">{{ $t('aiToken.key') }}<a
                    v-if="providerKeyUrl(channel.provider)"
                    :href="providerKeyUrl(channel.provider)"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="meter-key-link"
                    @click.stop>{{ $t('settings.link.getApiKey') }}</a></span><a-input-password v-model="channel.api_key" :placeholder="$t(channel.has_key ? 'aiToken.keyRetained' : 'aiToken.keyPlaceholder')" :disabled="busy" autocomplete="new-password" /></label>
                  <label :key="channel.id + '-url'">{{ $t('aiToken.url') }}
                    <a-select
                      v-if="channel.provider === 'ollama' && localPreset"
                      v-model="channel.base_url"
                      :disabled="busy"
                      :aria-label="$t('aiToken.url')"
                      @change="clearDiscovery">
                      <a-select-option v-for="url in localPreset.base_urls" :key="url" :value="url">{{ url }}</a-select-option>
                    </a-select>
                    <a-input v-else v-model="channel.base_url" :disabled="busy" @change="clearDiscovery" />
                  </label>
                </template>
              </div>
              <template v-for="channel in editingChannels">
                <div :key="channel.id" class="meter-connection-footer">
                  <div v-if="channel.provider === 'ollama'" class="meter-note meter-local">
                    <span>{{ $t('aiToken.localHint') }}</span>
                    <a-button v-if="localPreset && channel.base_url !== localPreset.base_url" size="small" :disabled="busy" @click="useLocalAddress(channel)">{{ $t('aiToken.localReset') }}</a-button>
                  </div>
                  <div class="meter-actions">
                    <a-button :type="channel.models.length ? 'default' : 'primary'" icon="cloud-download" :loading="busy && channelOperation === 'discover'" @click="discover(channel)">{{ $t(connectionSaved(channel) && channel.models.length ? 'aiToken.refreshModels' : 'aiToken.connectAndFetch') }}</a-button>
                    <details class="meter-connection-advanced meter-note"><summary>{{ $t('aiToken.connectionAdvanced') }}</summary>
                      <div class="meter-actions"><a-button size="small" icon="plus" :disabled="busy" @click="addConnection">{{ $t('aiToken.addConnection') }}</a-button><a-popconfirm :title="$t('aiToken.removeConnectionConfirm')" @confirm="removeConnection(channel)"><a-button size="small" type="danger" :disabled="busy || savedCatalog.selected_channel === channel.id">{{ $t('aiToken.remove') }}</a-button></a-popconfirm></div>
                    </details>
                  </div>
                  <a-alert v-if="error && channelOperation !== 'publish'" type="error" :message="error" show-icon />
                  <a-alert v-else-if="missingLocalModel(channel)" type="warning" :message="$t('aiToken.localMissing', { model: missingLocalModel(channel) })" show-icon />
                  <p v-else-if="discoveryNotice" class="meter-note" role="status">{{ discoveryNotice }}</p>
                </div>
              </template>
            </section>
            <section v-for="channel in editingChannels" :key="channel.id" class="meter-section meter-models">
              <div class="meter-section-heading">
                <div>
                  <h3>{{ $t('aiToken.chooseEnabledModels') }}</h3>
                  <p v-if="channel.models.length" class="meter-note">{{ $t('aiToken.enableModelNote') }}</p>
                </div>
                <a-button icon="plus" :disabled="busy || channel.models.length >= channelModelLimit" @click="addModel(channel)">{{ $t('aiToken.addModel') }}</a-button>
              </div>
              <p v-if="channel.models.length >= channelModelLimit" class="meter-note">{{ $t('aiToken.modelListCapacity', { count: channelModelLimit }) }}</p>
              <div v-if="channel.models.length" class="meter-grid meter-model-filters">
                <label>{{ $t('aiToken.searchModels') }}<a-input v-model="modelSearch" allow-clear :placeholder="$t('aiToken.searchModelsHint')" /></label>
                <label>{{ $t('aiToken.filterStatus') }}<a-select v-model="modelFilter" :aria-label="$t('aiToken.filterStatus')"><a-select-option v-for="status in modelStatuses" :key="status" :value="status">{{ $t('aiToken.filter_' + status) }}</a-select-option></a-select></label>
                <label>{{ $t('aiToken.defaultModel') }}
                  <a-select
                    :value="channel.default_model || undefined"
                    :placeholder="$t('aiToken.chooseModel')"
                    :aria-label="$t('aiToken.defaultModel')"
                    :disabled="busy"
                    show-search
                    @change="selectDefaultModel(channel, $event)">
                    <a-select-option v-for="model in enabledModels(channel)" :key="model.id" :value="model.id">{{ model.id }}</a-select-option>
                  </a-select>
                </label>
              </div>
              <div class="meter-publish">
                <a-alert v-if="error && channelOperation === 'publish'" type="error" :message="error" show-icon />
                <div class="meter-actions">
                  <span class="meter-note meter-publish-status">{{ $t('aiToken.selectedModelsCount', { count: channel.models.filter(m => m.enabled).length }) }}</span>
                  <a-button v-if="savedCatalog.selected_channel !== channel.id" :disabled="busy || (!channel.base_url && channel.provider !== 'litellm')" @click="publishChannel(channel, false)">{{ $t('aiToken.saveWithoutSwitching') }}</a-button>
                  <a-button type="primary" :loading="busy && channelOperation === 'publish'" :disabled="!channel.models.some(m => m.enabled)" @click="publishChannel(channel, true)">{{ $t(savedCatalog.selected_channel === channel.id ? 'aiToken.saveChannelChanges' : 'aiToken.saveAndUseChannel') }}</a-button>
                </div>
              </div>
              <div v-if="channel.models.length" class="meter-list-caption">
                <span class="meter-note">{{ $t('aiToken.modelCount', { count: filteredModels.length }) }}</span>
                <span class="meter-note">{{ $t('aiToken.rateUnit') }}<meter-help :text="$t('aiToken.cacheNotApplicableHelp')" /></span>
                <span class="meter-note">{{ $t('aiToken.tokenLimits') }}<meter-help :text="$t('aiToken.tokenLimitsHelp')" /></span>
                <a-button v-if="modelSearch || modelFilter !== 'all'" size="small" @click="resetModelFilters">{{ $t('aiToken.clearFilters') }}</a-button>
              </div>
              <div v-if="pagedModels.length" class="meter-table-wrap meter-model-list" role="region" :aria-label="$t('aiToken.chooseEnabledModels')">
                <table class="meter-table meter-model-table">
                  <thead>
                    <tr>
                      <th scope="col" class="meter-enabled">{{ $t('aiToken.enabled') }}</th>
                      <th scope="col">{{ $t('aiToken.model') }}</th>
                      <th v-for="key in rateKeys" :key="key" scope="col" class="meter-model-number">{{ $t('aiToken.' + key) }}</th>
                      <th scope="col" class="meter-model-limit">{{ $t('aiToken.maxInput') }}</th>
                      <th scope="col" class="meter-model-limit">{{ $t('aiToken.maxOutput') }}</th>
                      <th scope="col" class="meter-model-action"><span class="meter-inline-label">{{ $t('aiToken.remove') }}</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr
                      v-for="{ model, index } in pagedModels"
                      :key="index"
                      @focusin="focusedModel = model"
                      @focusout="finishModelEdit(channel, $event)">
                      <td class="meter-enabled">
                        <a-checkbox
                          :checked="model.enabled && model.usage_verified"
                          :aria-label="$t('aiToken.enabled') + ' ' + model.id"
                          :disabled="busy"
                          @change="toggleModel(channel, index, $event.target.checked)"><span class="meter-inline-label">{{ $t('aiToken.enabled') }}</span></a-checkbox>
                      </td>
                      <td>
                        <label class="meter-model-field">
                          <span class="meter-inline-label">{{ $t('aiToken.model') }}</span>
                          <a-input
                            class="meter-model-id-input"
                            :value="model.id"
                            :disabled="busy"
                            :aria-label="$t('aiToken.model') + ' ' + model.id"
                            :maxlength="200"
                            @input="focusedModel = model; renameModel(channel, model, $event.target.value)"
                            @blur="renameModel(channel, model, model.id.trim())" />
                        </label>
                        <small v-if="!modelComplete(model)" class="meter-model-status">{{ $t('aiToken.modelNeedsDetails') }}</small>
                      </td>
                      <td v-for="key in rateKeys" :key="key">
                        <label class="meter-model-field">
                          <span class="meter-inline-label">{{ $t('aiToken.' + key) }}</span>
                          <a-input
                            :value="rateInputValue(model, key)"
                            :placeholder="$t(key.startsWith('cache_') ? 'aiToken.cacheBlank' : 'aiToken.missingPrice')"
                            :aria-label="$t('aiToken.' + key) + ' ' + model.id"
                            :disabled="busy"
                            inputmode="decimal"
                            @focus="editRateInput(model, key)"
                            @input="setRateInput(model, key, $event)"
                            @blur="editingRate = null" />
                          <small v-if="model.costs && model.costs[key] != null" class="meter-cost">{{ $t('aiToken.sourceCost', { value: compactDecimal(model.costs[key]) }) }}</small>
                        </label>
                      </td>
                      <td>
                        <label class="meter-model-field">
                          <span class="meter-inline-label">{{ $t('aiToken.maxInput') }}</span>
                          <a-input-number
                            v-model="model.max_input"
                            :aria-label="$t('aiToken.maxInput') + ' ' + model.id"
                            :disabled="busy"
                            :min="1"
                            :max="2000000"
                            :precision="0" />
                        </label>
                      </td>
                      <td>
                        <label class="meter-model-field">
                          <span class="meter-inline-label">{{ $t('aiToken.maxOutput') }}</span>
                          <a-input-number
                            v-model="model.max_output"
                            :aria-label="$t('aiToken.maxOutput') + ' ' + model.id"
                            :disabled="busy"
                            :min="1"
                            :max="2000000"
                            :precision="0" />
                        </label>
                      </td>
                      <td class="meter-model-action">
                        <a-button size="small" :aria-label="$t('aiToken.remove') + ' ' + model.id" :disabled="busy" @click="removeModel(channel, index)">{{ $t('aiToken.remove') }}</a-button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p v-else class="meter-empty">{{ $t(channel.models.length ? 'aiToken.noModelMatches' : 'aiToken.modelListEmpty') }}</p>
              <div v-if="filteredModels.length > modelPageSize" class="meter-pagination"><a-pagination v-model="modelPage" :total="filteredModels.length" :page-size="modelPageSize" show-less-items /></div>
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
          <div class="meter-actions"><a-button type="primary" :loading="busy" @click="save">{{ $t('aiToken.saveBillingRules') }}</a-button><a-button @click="load">{{ $t('aiToken.refresh') }}</a-button><meter-help :text="$t('aiToken.billingSaveHelp')" /></div>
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
    installedModels: {},
    channelOperation: '',
    focusedModel: null,
    renamedDefaultModel: null,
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
    channelModelLimit: 500,
    modelStatuses: ['all', 'enabled', 'disabled', 'incomplete'],
    editingRate: null,
    rateKeys: ['input', 'output', 'cache_read', 'cache_write'],
    providers: ['openrouter', 'openai', 'google', 'deepseek', 'grok', 'atlascloud', 'ollama', 'custom', 'minimax', 'litellm']
  }),
  computed: {
    activeChannel () { return this.savedCatalog?.channels.find(c => c.id === this.savedCatalog.selected_channel) },
    localPreset () { return this.providerPresets.find(c => c.provider === 'ollama' && c.base_urls?.length) },
    providerChannels () { return this.config.channels.filter(c => c.provider === this.editingProvider) },
    editingChannels () { return this.config.channels.filter(c => c.id === this.editingId) },
    filteredModels () {
      const channel = this.config?.channels.find(c => c.id === this.editingId)
      const query = this.modelSearch.trim().toLowerCase()
      return (channel?.models || []).map((model, index) => ({ model, index })).filter(({ model }) => {
        if (model === this.focusedModel) return true
        if (!model.id.toLowerCase().includes(query)) return false
        if (this.modelFilter === 'enabled') return model.enabled && model.usage_verified
        if (this.modelFilter === 'disabled') return !model.enabled || !model.usage_verified
        if (this.modelFilter === 'incomplete') return !this.modelComplete(model)
        return true
      })
    },
    pagedModels () { return this.filteredModels.slice((this.modelPage - 1) * this.modelPageSize, this.modelPage * this.modelPageSize) }
  },
  watch: {
    config: { deep: true, handler () { this.pricePreview = null } },
    modelSearch () { this.modelPage = 1; this.focusedModel = null },
    modelFilter () { this.modelPage = 1; this.focusedModel = null },
    editingId () {
      this.resetModelFilters()
      this.error = this.discoveryNotice = this.channelOperation = ''
      this.focusedModel = this.editingRate = null
      this.renamedDefaultModel = null
    },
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
    baseUrl (channel) {
      return (channel.base_url || '').trim().replace(/\/+$/, '')
    },
    localSetupError (code, channel) {
      if (!channel || !['model_discovery_url_required', 'invalid_channel_url', 'invalid_ollama_url', 'https_required', 'invalid_provider'].includes(code)) return ''
      const url = this.baseUrl(channel)
      const dockerUrl = /^http:\/\/(?:host\.docker\.internal|ollama):11434\/v1$/.test(url)
      if (channel.provider !== 'ollama' && !(channel.provider === 'custom' && dockerUrl)) return ''
      if (!this.localPreset && !this.presetsFailed) return this.$t('aiToken.errorLocalSetup')
      if (dockerUrl && this.localPreset && !this.localPreset.base_urls.includes(url)) {
        return this.$t('aiToken.errorLocalDocker', { address: this.localPreset.base_url })
      }
      return ''
    },
    async run (fn, channel) {
      if (this.busy) return
      this.busy = true
      this.error = ''
      try { return await fn() } catch (e) {
        const code = e.response?.data?.msg || e.message
        const setupError = this.localSetupError(code, channel)
        if (setupError) {
          this.error = setupError
          return
        }
        if (code === 'model_discovery_docker_localhost') {
          const address = this.localPreset?.base_url || 'host.docker.internal'
          this.error = this.$t('localModels.dockerLocalhost', { address })
          return
        }
        const detail = e.response?.data?.data || e.details
        if (['missing_model_rate', 'invalid_model_rate', 'invalid_model_id', 'invalid_model_limit'].includes(code) && typeof detail?.model === 'string') {
          this.modelSearch = detail.model.trim()
          this.modelFilter = 'all'
          this.modelPage = 1
        }
        if (['missing_model_rate', 'invalid_model_rate'].includes(code) && detail?.model && this.rateKeys.includes(detail.field)) {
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
          invalid_channel_url: 'errorDiscoveryUrl',
          https_required: 'errorHttps',
          invalid_ollama_url: 'errorLocalUrl',
          local_api_key_not_allowed: 'errorLocalKey',
          model_discovery_local_unreachable: 'errorLocalNetwork',
          duplicate_channel_endpoint: 'errorDuplicateEndpoint',
          invalid_model_id: 'errorModelId',
          invalid_model_limit: 'errorModelLimits',
          connection_replacement_key: 'errorReplacementKey',
          draft_discovery_unavailable: 'errorDraftDiscovery'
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
    connectionDraft (channel) {
      const draft = {
        provider: channel.provider,
        base_url: this.baseUrl(channel),
        api_key: (channel.api_key || '').trim()
      }
      const saved = this.savedCatalog.channels.find(c => c.id === channel.id)
      if (!draft.base_url && draft.provider !== 'litellm') throw new Error('invalid_channel_url')
      if (saved?.has_key && !draft.api_key &&
          (saved.provider !== draft.provider || (saved.base_url || '').replace(/\/+$/, '') !== draft.base_url)) {
        throw new Error('connection_replacement_key')
      }
      return draft
    },
    publishChannel (channel, activate) {
      if (this.busy) return
      this.channelOperation = 'publish'
      return this.run(async () => {
        const connection = this.connectionDraft(channel)
        const missing = this.missingLocalModel(channel)
        if (missing) {
          this.error = this.$t('aiToken.localMissing', { model: missing })
          return
        }
        for (const model of channel.models) this.renameModel(channel, model, model.id.trim())
        this.validateModels(channel)
        this.validateModelRates(channel)
        this.updateDefaultModel(channel)
        if (activate && !channel.default_model) throw new Error('select_verified_model')
        const payload = this.clone(this.savedCatalog)
        const index = payload.channels.findIndex(c => c.id === channel.id)
        const savedChannel = payload.channels[index]
        const preset = this.providerPresets.find(p => p.provider === connection.provider && p.base_url?.replace(/\/+$/, '') === connection.base_url)
        const sameEndpoint = savedChannel?.provider === connection.provider && savedChannel.base_url === connection.base_url
        const keyEnv = sameEndpoint ? savedChannel.key_env : preset?.key_env
        const target = {
          id: channel.id,
          ...connection,
          key_env: keyEnv || '',
          models: this.clone(channel.models),
          default_model: channel.default_model,
          enabled: activate || Boolean(savedChannel?.enabled && channel.default_model)
        }
        if (index < 0) payload.channels.push(target)
        else payload.channels[index] = target
        if (activate) payload.selected_channel = channel.id
        const saved = await this.persist(payload)
        const published = saved.channels.find(c => c.id === channel.id)
        this.$set(channel, 'has_key', published.has_key)
        Object.assign(channel, this.clone(published), { api_key: '' })
        this.config.selected_channel = saved.selected_channel
        for (const key of Object.keys(this.pendingPrices)) {
          if (JSON.parse(key)[0] === channel.id) delete this.pendingPrices[key]
        }
        this.$message.success(this.$t('aiToken.modelsSaved'))
      }, channel)
    },
    resetModelFilters () { this.modelSearch = ''; this.modelFilter = 'all'; this.modelPage = 1 },
    enabledModels (channel) { return channel.models.filter(m => m.enabled && m.usage_verified && this.modelComplete(m)) },
    updateDefaultModel (channel) {
      const enabled = this.enabledModels(channel)
      if (!enabled.some(model => model.id === channel.default_model)) channel.default_model = enabled[0]?.id || ''
    },
    selectDefaultModel (channel, id) {
      this.renamedDefaultModel = null
      channel.default_model = id
    },
    toggleModel (channel, index, enabled) {
      const model = channel.models[index]
      model.enabled = enabled
      if (enabled) model.usage_verified = true
      else if (this.renamedDefaultModel === model) this.renamedDefaultModel = null
      this.updateDefaultModel(channel)
    },
    addModel (channel) {
      if (this.busy || channel.models.length >= this.channelModelLimit) return
      channel.models.unshift(this.newModel())
      this.resetModelFilters()
      this.$nextTick(() => this.$el?.querySelector('.meter-model-id-input')?.focus())
    },
    renameModel (channel, model, id) {
      if (model.id === id) return
      if (model.id && channel.default_model === model.id) this.renamedDefaultModel = model
      if (this.renamedDefaultModel === model && id.trim()) this.selectDefaultModel(channel, id)
      model.id = id
    },
    finishModelEdit (channel, event) {
      if (event.currentTarget.contains(event.relatedTarget)) return
      this.focusedModel = null
      if (!channel.default_model) this.updateDefaultModel(channel)
    },
    removeModel (channel, index) {
      const [removed] = channel.models.splice(index, 1)
      this.focusedModel = this.editingRate = null
      if (this.renamedDefaultModel === removed) this.renamedDefaultModel = null
      this.updateDefaultModel(channel)
    },
    validateModels (channel) {
      const ids = new Set()
      for (const model of channel.models) {
        if (!model.id?.trim() || model.id.length > 200 || ids.has(model.id)) {
          const error = new Error('invalid_model_id')
          error.details = { model: model.id }
          throw error
        }
        ids.add(model.id)
        for (const limit of [model.max_input, model.max_output]) {
          if (!model.enabled && (limit == null || limit === '')) continue
          if (!this.validLimit(limit)) {
            const error = new Error('invalid_model_limit')
            error.details = { model: model.id }
            throw error
          }
        }
        if (model.enabled && !model.usage_verified) throw new Error('model_usage_not_verified')
      }
    },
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
    validLimit (limit) { return Number.isInteger(limit) && limit >= 1 && limit <= 2000000 },
    validLimits (model) { return [model.max_input, model.max_output].every(this.validLimit) },
    modelComplete (model) { return Boolean(model.id?.trim()) && this.validLimits(model) && this.rateKeys.every(k => this.cacheNotApplicable(model, k) || this.validRate(model.rates[k])) },
    newModel (id = '') { return { id, enabled: false, usage_verified: false, max_input: null, max_output: null, rates: { input: null, output: null, cache_read: null, cache_write: null } } },
    compactDecimal (value) {
      if (value == null || value === '') return ''
      return String(value).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
    },
    rateInputValue (model, key) {
      return this.editingRate?.model === model && this.editingRate.key === key ? this.editingRate.value : this.compactDecimal(model.rates[key])
    },
    editRateInput (model, key) {
      this.focusedModel = model
      this.editingRate = { model, key, value: this.compactDecimal(model.rates[key]) }
    },
    setRateInput (model, key, event) {
      if (this.editingRate?.model === model && this.editingRate.key === key) this.editingRate.value = event.target.value
      this.$set(model.rates, key, event.target.value)
    },
    missingLocalModel (channel) {
      const installed = channel.provider === 'ollama' && this.installedModels[channel.base_url]
      return installed && channel.models.find(m => m.enabled && !installed.has(m.id.trim()))?.id
    },
    clearDiscovery () {
      this.discoveryNotice = this.error = ''
    },
    useLocalAddress (channel) {
      channel.base_url = this.localPreset.base_url
      this.clearDiscovery()
    },
    providerName (provider) {
      if (provider === 'ollama') return this.$t('aiToken.localProvider')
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
      if (this.busy) return
      const provider = this.editingProvider
      if (!provider) return
      const preset = (usePreset === true || provider === 'ollama') && this.providerPresets.find(c => c.provider === provider)
      let id = provider
      let suffix = 2
      while (this.config.channels.some(c => c.id === id)) id = provider + '-' + suffix++
      const channel = preset ? { ...this.clone(preset), default_model: '', models: [] } : { base_url: '', key_env: '', default_model: '', models: [] }
      Object.assign(channel, { id, provider, api_key: '', enabled: false })
      this.config.channels.push(channel)
      this.editingId = id
    },
    removeConnection (channel) {
      if (this.busy) return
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
      if (this.busy) return
      this.channelOperation = 'discover'
      return this.run(async () => {
        this.discoveryNotice = ''
        const draft = this.connectionSaved(channel) ? undefined : this.connectionDraft(channel)
        const data = this.unwrap(await discoverTokenModels(channel.id, this.pricingAssumptions(), draft))
        if (draft && data.draft !== true) throw new Error('draft_discovery_unavailable')
        if (channel.provider === 'ollama') {
          this.$set(this.installedModels, channel.base_url, data.truncated ? null : new Set(data.items.map(m => m.id)))
          if (!data.items.length) {
            this.discoveryNotice = this.$t('aiToken.localEmpty')
            return
          }
        }
        const modelsById = new Map(channel.models.map(model => [model.id, model]))
        let loaded = 0
        data.items.forEach(metadata => {
          let model = modelsById.get(metadata.id)
          if (!model) {
            if (channel.models.length >= this.channelModelLimit) return
            model = this.newModel(metadata.id)
            channel.models.push(model)
            modelsById.set(model.id, model)
          }
          loaded++
          if (metadata.costs) this.$set(model, 'costs', metadata.costs)
          this.$set(model, 'reasoning', metadata.reasoning || null)
          if (typeof metadata.json_mode === 'boolean') this.$set(model, 'json_mode', metadata.json_mode)
          for (const key of this.rateKeys) {
            if (model.rates[key] == null || String(model.rates[key]).trim() === '') this.$set(model.rates, key, metadata.rates?.[key] ?? null)
          }
          for (const key of ['max_input', 'max_output']) {
            if (model[key] == null || model[key] === '') this.$set(model, key, metadata[key] ?? null)
          }
        })
        this.discoveryNotice = this.$t('aiToken.modelCatalogLoaded', { count: loaded }) + (data.truncated && channel.models.length < this.channelModelLimit ? ' ' + this.$t('aiToken.truncated') : '')
      }, channel)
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
      this.$message.success(this.$t('aiToken.billingPricesStaged'))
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
  ::v-deep .ant-pagination-item, ::v-deep .ant-pagination-item-link { background: var(--qd-surface, #fff); border-color: var(--qd-border, #e2e8f0); color: var(--qd-text, #1f2937); }
  ::v-deep .ant-pagination-item a { color: var(--qd-text, #1f2937); }
  ::v-deep .ant-pagination-item-active { border-color: var(--primary-color, #1890ff); }
  ::v-deep .ant-pagination-item-active a { color: var(--primary-color, #1890ff); }
}
.meter-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(~"min(220px, 100%)", 1fr)); gap: 16px; margin: 16px 0; }
.meter-section { padding: 20px; margin: 16px 0; border: 1px solid var(--qd-border, #e2e8f0); border-radius: 8px; min-width: 0; }
.meter-section h3 { color: var(--qd-text, #1f2937); font-size: 16px; font-weight: 600; margin: 0 0 8px; }
.meter-section-heading { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 8px; }
.meter-connection-advanced summary { cursor: pointer; }
.meter-connection-footer > .meter-actions { margin-bottom: 8px; }
.meter-connection-footer > p { margin: 8px 0 0; }
.meter-local { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; overflow-wrap: anywhere; }
.meter-section-heading p { margin: 0; }
.meter-empty { padding: 24px 12px; text-align: center; background: var(--qd-surface-subtle, #f7f9fc); color: var(--qd-text-secondary, #5f6b7a); border-radius: 6px; }
.meter-grid label { display: flex; flex-direction: column; gap: 6px; font-size: 13px; }
.meter-key-label { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.meter-key-link { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 4px; color: var(--primary-color, #1890ff); background: color-mix(in srgb, var(--primary-color, #1890ff) 8%, transparent); font-size: 12px; }
.meter-key-link:hover, .meter-key-link:focus-visible { color: var(--primary-color-active, #096dd9); background: color-mix(in srgb, var(--primary-color, #1890ff) 18%, transparent); }
.meter-grid .ant-select, .meter-grid .ant-input-number { width: 100%; }
.meter-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; margin: 16px 0; }
.meter-note { color: var(--qd-text-secondary, #5f6b7a); font-size: 13px; line-height: 1.7; }
.meter-cost { display: block; margin-top: 4px; color: var(--qd-text-secondary, #5f6b7a); font-size: 11px; overflow-wrap: anywhere; }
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
.meter-models { container-type: inline-size; }
.meter-model-table { table-layout: fixed; min-width: 0; border-collapse: separate; border-spacing: 0; font-variant-numeric: tabular-nums; }
.meter-model-table td, .meter-model-table td:first-child { min-width: 0; }
.meter-model-table th, .meter-model-table td { border-bottom: 1px solid var(--qd-border, #e2e8f0); overflow-wrap: anywhere; }
.meter-model-table td { height: 48px; vertical-align: top; }
.meter-model-table .meter-enabled { width: 72px; text-align: center; }
.meter-model-table td.meter-enabled { padding-top: 14px; }
.meter-model-table .meter-model-number { width: 12.5%; }
.meter-model-table .meter-model-limit { width: 8.5%; }
.meter-model-table .meter-model-action { width: 76px; text-align: right; }
.meter-model-field { display: block; min-width: 0; }
.meter-model-field .ant-input-number { width: 100%; }
.meter-model-field .ant-input, .meter-model-field ::v-deep .ant-input-number-input { font-variant-numeric: tabular-nums; }
.meter-model-status { display: block; color: var(--qd-text-secondary, #5f6b7a); margin-top: 4px; }
.meter-inline-label { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); overflow: hidden; white-space: nowrap; }
.meter-list-caption { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 16px; margin: 8px 0; }
.meter-list-caption > span:first-child { margin-right: auto; }
.meter-publish { border-block: 1px solid var(--qd-border, #e2e8f0); margin-top: 16px; padding: 12px 0; }
.meter-publish .meter-actions { margin: 0; }
.meter-publish .ant-alert { margin-bottom: 8px; }
.meter-publish-status { margin-right: auto; }
.meter-results { margin: 20px 0; }
.meter-model-filters { grid-template-columns: minmax(0, 1fr) minmax(120px, 0.52fr) minmax(0, 1fr); }
.meter-pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.meter-summary { display: flex; flex-wrap: wrap; gap: 12px 24px; padding: 16px; margin-bottom: 16px; border: 1px solid var(--qd-border, #e2e8f0); border-radius: 8px; background: var(--qd-surface-subtle, #f7f9fc); font-size: 13px; overflow-wrap: anywhere; }
@media (max-width: 768px) {
  .meter-model-filters { grid-template-columns: minmax(0, 1fr); }
  .meter-section { padding: 12px; }
  .token-billing-panel ::v-deep .ant-card-body { padding: 12px; }
  .token-billing-panel ::v-deep .ant-collapse-content-box { padding: 12px; }
}
@container (max-width: 780px) {
  .meter-model-list { max-height: none; }
  .meter-model-table, .meter-model-table tbody { display: block; }
  .meter-model-table thead { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); overflow: hidden; }
  .meter-model-table tbody tr {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px 12px;
    border: 1px solid var(--qd-border, #e2e8f0);
    border-radius: 8px;
    margin-bottom: 8px;
    padding: 12px;
  }
  .meter-model-table td, .meter-model-table td.meter-enabled { padding: 0; height: auto; border: 0; }
  .meter-model-table .meter-enabled { width: auto; align-self: center; text-align: left; }
  .meter-model-table .meter-model-action { grid-row: 1; grid-column: 4; width: auto; align-self: center; }
  .meter-model-table td:nth-child(2) { grid-column: span 2; }
  .meter-inline-label { position: static; width: auto; height: auto; clip-path: none; overflow: visible; white-space: normal; }
  .meter-model-field .meter-inline-label { display: block; margin-bottom: 4px; color: var(--qd-text-secondary, #5f6b7a); font-size: 12px; }
}
@container (max-width: 520px) {
  .meter-model-table tbody tr { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .meter-model-table .meter-model-action { grid-column: 2; }
}
</style>
