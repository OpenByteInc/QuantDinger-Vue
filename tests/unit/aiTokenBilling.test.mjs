import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
import locales from '../../src/locales/lang/ai-token-billing.js'
import { loadRuntimeOverrides } from '../../scripts/runtime-locales.mjs'
import { localeTargets } from '../../scripts/i18n-utils.mjs'
import { formatAiCredits } from '../../src/utils/aiUsageDisplay.js'

function load (path, dependencies = {}) {
  const source = fs.readFileSync(new URL(path, import.meta.url), 'utf8')
  const script = source.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/^import .*$/gm, '').replace('export default', 'component =')
  const context = { AiTokenUsage: {}, MeterHelp: {}, formatAiCredits, importTokenChannels: async () => ({ code: 1, data: [] }), ...dependencies }
  vm.runInNewContext(script, context)
  const component = context.component
  const page = { ...component.data(), $t: key => key, $message: { success () {} }, $nextTick: fn => fn(), $set: (obj, key, value) => { obj[key] = value } }
  for (const [name, method] of Object.entries(component.methods)) page[name] = method.bind(page)
  return { page, component, context, source }
}
const panelPath = '../../src/views/settings/AiTokenBillingPanel.vue'

test('blank cache rates are optional without per-row controls', async () => {
  let sent
  const { page, source } = load(panelPath, { saveTokenBilling: async payload => {
    sent = JSON.parse(JSON.stringify(payload))
    return { code: 1, data: { ...sent, revision: 11 } }
  } })
  savedSetup(page)
  const channel = page.config.channels[0]
  const model = channel.models[0]
  model.rates.cache_read = null
  model.rates.cache_write = ''
  assert.equal(page.modelComplete(model), true)
  assert.equal(model.rates.cache_write, '')
  await page.publishChannel(channel, true)
  assert.equal(page.error, '')
  assert.doesNotMatch(source, /meter-cache-policy|setCacheNotApplicable/)
  assert.match(source, /aiToken\.cacheNotApplicableHelp/)
  assert.equal(sent.channels[0].models[0].rates.cache_read, null)
  model.rates.cache_write = '-1'
  assert.equal(page.modelComplete(model), false)
})

test('missing or invalid rates identify and filter the offending model before save', async () => {
  const { page } = load(panelPath, { saveTokenBilling: async () => { throw new Error('must not save') } })
  savedSetup(page)
  const channel = page.config.channels[0]
  channel.models[0].rates.input = null
  await page.publishChannel(channel, true)
  assert.equal(page.error, 'aiToken.errorModelRate')
  assert.equal(page.modelSearch, 'gpt')
  assert.equal(page.modelPage, 1)
  assert.equal(page.modelFilter, 'all')
  assert.equal(page.busy, false)
  for (const value of ['NaN', 'Infinity', '-1', '', null]) assert.equal(page.validRate(value), false)
  assert.equal(page.validRate('0'), true)
  await page.run(async () => { throw { response: { data: { msg: 'invalid_model_rate', data: { model: 'other', field: 'output' } } } } })
  assert.equal(page.modelSearch, 'other')
})

test('discovery fills available cache prices and missing cache remains optional', async () => {
  const { page } = load(panelPath, { discoverTokenModels: async () => ({ code: 1, data: { items: [
    { id: 'gpt', rates: { cache_write: '8' } }, { id: 'unknown', rates: { input: '1', output: '2', cache_write: null } }
  ] } }) })
  savedSetup(page)
  const channel = page.config.channels[0]
  channel.models[0].rates.cache_write = null
  await page.discover(channel)
  assert.equal(page.error, '')
  assert.equal(channel.models[0].rates.cache_write, '8')
  assert.equal(page.cacheNotApplicable(channel.models[0], 'cache_write'), false)
  const unknown = channel.models.find(m => m.id === 'unknown')
  assert.equal(page.cacheNotApplicable(unknown, 'cache_write'), true)
  assert.equal(unknown.enabled, false)
})

test('refresh leaves room for the saved catalogue and never adds past the channel limit', async () => {
  const items = [{ id: 'new-a' }, { id: 'new-b' }, { id: 'gpt', rates: { cache_write: '8' } }]
  const { page } = load(panelPath, { discoverTokenModels: async () => ({ code: 1, data: { items } }) })
  savedSetup(page)
  const channel = page.config.channels[0]
  const savedModel = channel.models[0]
  savedModel.rates.cache_write = null
  channel.models.push(...Array.from({ length: page.channelModelLimit - 2 }, (_, index) => page.newModel('saved-' + index)))
  await page.discover(channel)
  assert.equal(channel.models.length, page.channelModelLimit)
  assert.equal(channel.models.at(-1).id, 'new-a')
  assert.equal(channel.models.includes(savedModel), true)
  assert.equal(savedModel.rates.cache_write, '8')
  page.addModel(channel)
  assert.equal(channel.models.length, page.channelModelLimit)
})

test('repricing skips unsupported cache costs without inventing a zero selling rate', async () => {
  const { page } = load(panelPath, { recommendTokenRates: async () => ({ code: 1, data: { input: '2', output: '3', cache_read: '0', cache_write: '0' } }) })
  savedSetup(page)
  const model = page.config.channels[0].models[0]
  model.costs = { input: '1', output: '2' }
  model.rates.cache_read = null
  model.rates.cache_write = ''
  await page.previewRates()
  assert.equal(page.error, '')
  assert.equal(page.pricePreview.rows.length, 1)
  assert.equal(page.pricePreview.rows[0].rates.cache_read, null)
  assert.equal(page.pricePreview.rows[0].rates.cache_write, null)
  assert.equal(page.rateChanged(null, null), false)
  assert.equal(page.rateChanged(null, '0'), true)
  for (const locale of Object.values(locales)) {
    for (const key of ['cacheBlank', 'cacheNotApplicableHelp', 'errorModelRate', 'rateRequired']) assert.ok(locale['aiToken.' + key])
  }
})

test('compact cost copy and accessible help keep the model discovery action prominent', async () => {
  const { source } = load(panelPath)
  assert.match(source, /icon="cloud-download"[^\n]*@click="discover\(channel\)"/)
  assert.match(source, /white-space: nowrap/)
  assert.doesNotMatch(source, /<p class="meter-note">\{\{ \$t\('aiToken\.(routingHelp|connectionHelp|verifiedHelp|previewHelp|saveScope)'\)/)
  const compose = await loadRuntimeOverrides()
  for (const locale of ['en-US', ...Object.keys(localeTargets)]) {
    assert.equal(compose(locale)['aiToken.sourceCost'], '{value} USD/M-Token', locale)
  }
  const help = fs.readFileSync(new URL('../../src/views/settings/MeterHelp.vue', import.meta.url), 'utf8')
  assert.match(help, /\['hover', 'focus', 'click'\]/)
  assert.match(help, /<button type="button".*:aria-label="text"/)
  assert.doesNotMatch(help, /outline:\s*2px/)
  assert.match(help, /:focus-visible\s*\{[^}]*background:/)
})

test('API key tags follow the selected provider and open safely', () => {
  const { page, source } = load(panelPath)
  assert.equal(page.providerKeyUrl('atlascloud'), 'https://www.atlascloud.ai/docs/api-keys')
  assert.equal(page.providerKeyUrl('deepseek'), 'https://platform.deepseek.com/api_keys')
  assert.equal(page.providerKeyUrl('openrouter'), 'https://openrouter.ai/keys')
  for (const provider of ['openai', 'google', 'grok', 'minimax']) assert.match(page.providerKeyUrl(provider), /^https:\/\//)
  assert.equal(page.providerKeyUrl('custom'), '')
  assert.equal(page.providerKeyUrl('litellm'), '')
  assert.equal(page.providerKeyUrl('__proto__'), '')
  assert.match(source, /:href="providerKeyUrl\(channel.provider\)"\s+target="_blank"\s+rel="noopener noreferrer"/)
})

test('discovery errors explain remediation and preserve model drafts', async () => {
  const codes = {
    key_required: 'Key', unauthorized: 'Auth', forbidden: 'Forbidden', not_supported: 'Unsupported',
    rate_limited: 'RateLimit', unavailable: 'Unavailable', timeout: 'Timeout', network: 'Network', redirect: 'Redirect'
  }
  for (const [code, suffix] of Object.entries(codes)) {
    const { page } = load(panelPath, { discoverTokenModels: async () => ({ code: 0, msg: 'model_discovery_' + code }) })
    savedSetup(page)
    const before = JSON.stringify(page.config)
    await page.discover(page.config.channels[0])
    assert.equal(page.error, 'aiToken.errorDiscovery' + suffix)
    assert.equal(page.busy, false)
    assert.equal(JSON.stringify(page.config), before)
  }
})

test('switching connections clears stale discovery messages', () => {
  const { page, component } = load(panelPath)
  page.error = 'previous channel error'
  page.discoveryNotice = 'previous channel success'
  component.watch.editingId.call(page)
  assert.equal(page.error, '')
  assert.equal(page.discoveryNotice, '')
})

function savedSetup (page) {
  page.config = { revision: 10, selected_channel: 'one', markup: '1.3', credits_per_usd: '500', run_budget: '1000', max_attempts: 20, payment_fee_percent: '0', channels: [{ id: 'one', provider: 'custom', base_url: 'https://one.example/v1', has_key: true, enabled: true, default_model: 'gpt', models: [{ ...page.newModel('gpt'), enabled: true, usage_verified: true, max_input: 1000, max_output: 100, rates: { input: '1', output: '2', cache_read: '0', cache_write: '1' } }] }] }
  page.savedCatalog = page.clone(page.config)
  page.rememberConnections()
}

test('Ollama uses the backend preset and activation requires an explicit model selection', async () => {
  const url = 'http://host.docker.internal:11434/v1'
  const id = 'team/qwen3.5:4b'
  let sent
  const { page } = load(panelPath, {
    discoverTokenModels: async (channelId, prices, draft) => {
      assert.equal(channelId, 'ollama')
      assert.equal(draft.base_url, url)
      assert.equal(draft.api_key, '')
      return { code: 1, data: { draft: true, items: [{ id, rates: { input: '0', output: '0' }, max_input: 3072, max_output: 1024 }] } }
    },
    saveTokenBilling: async payload => { sent = payload; return { code: 1, data: payload } }
  })
  savedSetup(page)
  page.providerPresets = [{ provider: 'ollama', base_url: url, key_env: '', base_urls: [url] }]
  page.selectProvider('ollama')
  const channel = page.config.channels.at(-1)
  await page.discover(channel)
  assert.equal(page.error, '')
  assert.equal(page.config.selected_channel, 'one')
  assert.equal(channel.models[0].enabled, false)
  assert.equal(sent, undefined)
  page.toggleModel(channel, 0, true)
  await page.publishChannel(channel, true)
  assert.equal(sent.selected_channel, 'ollama')
  assert.equal(sent.channels[1].default_model, id)
  assert.equal(sent.channels[1].key_env, '')
  assert.equal(sent.channels[0].default_model, 'gpt')
})

test('Ollama distinguishes empty installations and missing enabled models', async () => {
  const { page } = load(panelPath, {
    discoverTokenModels: async () => ({ code: 1, data: { draft: true, items: [] } })
  })
  savedSetup(page)
  const local = { id: 'ollama', provider: 'ollama', base_url: 'http://localhost:11434/v1', models: [] }
  await page.discover(local)
  assert.equal(page.discoveryNotice, 'aiToken.localEmpty')
  local.models.push({ id: 'removed:4b', enabled: true })
  assert.equal(page.missingLocalModel(local), 'removed:4b')
  await page.publishChannel(local, true)
  assert.equal(page.error, 'aiToken.localMissing')
})

test('Docker guidance uses the recommended Ollama address across locales and works without presets', async () => {
  const { page, component } = load(panelPath)
  const compose = await loadRuntimeOverrides()
  const recommended = 'https://host.docker.internal:11434/v1'
  page.providerPresets = [{ provider: 'ollama', base_url: recommended, base_urls: [recommended] }]
  page.localPreset = component.computed.localPreset.call(page)
  const fail = async () => { throw new Error('model_discovery_docker_localhost') }
  for (const locale of ['en-US', ...Object.keys(localeTargets)]) {
    const messages = compose(locale)
    page.$t = (key, params) => messages[key].replace('{address}', params.address)
    await page.run(fail)
    assert.ok(page.error.includes(recommended), locale)
    assert.doesNotMatch(page.error, /http:\/\//)
  }
  page.localPreset = undefined
  await page.run(fail)
  assert.match(page.error, /host\.docker\.internal/)
})

test('a rejected Docker Ollama URL identifies legacy backends without saving or retrying', async () => {
  const url = 'http://host.docker.internal:11434/v1'
  const calls = []
  const { page } = load(panelPath, {
    discoverTokenModels: async (id, pricing, draft) => {
      calls.push(draft)
      throw { response: { data: { msg: 'model_discovery_url_required' } } }
    }
  })
  savedSetup(page)
  const draft = { id: 'other', provider: 'custom', base_url: ' ' + url + '/ ', models: [] }
  await page.discover(draft)
  assert.equal(page.error, 'aiToken.errorLocalSetup')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].base_url, url)
  assert.equal(calls[0].api_key, '')
  assert.equal(page.savedCatalog.selected_channel, 'one')
  for (const base_url of ['', 'https://unlisted.example/v1', url + '/other', url.replace('internal', 'internal.example')]) {
    await page.discover({ ...draft, base_url })
    assert.equal(page.error, 'aiToken.errorDiscoveryUrl')
  }
  await page.discover({ ...draft, provider: 'ollama', base_url: '' })
  assert.equal(page.error, 'aiToken.errorLocalSetup')
})

test('native backends recommend their own Ollama address and network failures stay distinct', async () => {
  let msg = 'https_required'
  const { page } = load(panelPath, { discoverTokenModels: async () => ({ code: 0, msg }) })
  savedSetup(page)
  const address = 'http://127.0.0.1:11434/v1'
  page.localPreset = { base_url: address, base_urls: [address] }
  page.$t = (key, params) => params ? key + ' ' + params.address : key
  const draft = { id: 'other', provider: 'custom', base_url: 'http://host.docker.internal:11434/v1', models: [] }
  await page.discover(draft)
  assert.equal(page.error, 'aiToken.errorLocalDocker ' + address)
  await page.discover({ ...draft, base_url: 'http://example.com/v1' })
  assert.equal(page.error, 'aiToken.errorHttps')
  msg = 'model_discovery_local_unreachable'
  await page.discover(draft)
  assert.equal(page.error, 'aiToken.errorLocalNetwork')
})

test('all locales distinguish local setup from URL validation without requiring a save', async () => {
  const compose = await loadRuntimeOverrides()
  for (const locale of ['en-US', ...Object.keys(localeTargets)]) {
    const messages = compose(locale)
    assert.match(messages['aiToken.errorLocalSetup'], /7\.2\.6/, locale)
    assert.match(messages['aiToken.errorLocalDocker'], /\{address\}/, locale)
    assert.doesNotMatch(messages['aiToken.errorDiscoveryUrl'], /save|保存|儲存|step 1/i, locale)
  }
})

test('draft discovery does not publish credentials or replace current routing', async () => {
  const requests = []
  const { page } = load(panelPath, {
    discoverTokenModels: async (...args) => {
      requests.push(args)
      return { code: 1, data: { draft: true, items: [{ id: 'draft', rates: { input: '1', output: '2' }, max_input: 131072, max_output: 16384 }] } }
    },
    saveTokenBilling: async () => assert.fail('fetch writes no settings')
  })
  savedSetup(page)
  const channel = { id: 'two', provider: 'openai', base_url: 'https://two.example/v1', api_key: 'test-only', models: [] }
  page.config.channels.push(channel)
  await page.discover(channel)
  assert.equal(requests[0][2].api_key, 'test-only')
  assert.equal(page.savedCatalog.selected_channel, 'one')
  assert.equal(page.savedCatalog.channels.length, 1)
  assert.equal(channel.models[0].enabled, false)
  assert.equal(channel.api_key, 'test-only')
})

test('publish atomically saves connection, enabled models and routing, excluding other drafts', async () => {
  const payloads = []
  const { page } = load(panelPath, { saveTokenBilling: async payload => {
    payloads.push(JSON.parse(JSON.stringify(payload)))
    const saved = JSON.parse(JSON.stringify(payload))
    for (const c of saved.channels) { delete c.api_key; c.has_key = true }
    return { code: 1, data: { ...saved, revision: payload.revision + 1 } }
  } })
  savedSetup(page)
  const oldChannel = page.config.channels[0]
  oldChannel.models[0].rates.input = '999'
  page.config.markup = '8'
  const channel = { id: 'two', provider: 'openai', base_url: 'https://two.example/v1', api_key: 'test-only',
    enabled: false, models: [{ ...page.newModel('gpt'), max_input: 131072, max_output: 16384, rates: { input: '1', output: '2' } }] }
  page.config.channels.push(channel, { id: 'unsaved', api_key: 'never-submit', models: [] })
  page.toggleModel(channel, 0, true)
  assert.equal(channel.default_model, 'gpt')
  assert.equal(page.config.selected_channel, 'one')
  await page.publishChannel(channel, true)
  assert.equal(payloads.length, 1)
  const [sent] = payloads
  assert.equal(sent.revision, 10)
  assert.equal(sent.markup, '1.3')
  assert.equal(sent.selected_channel, 'two')
  assert.equal(sent.channels.length, 2)
  assert.equal(sent.channels[0].models[0].rates.input, '1')
  assert.equal(sent.channels[1].api_key, 'test-only')
  assert.equal(sent.channels[1].models[0].usage_verified, true)
  assert.equal(sent.channels[1].models[0].max_input, 131072)
  assert.equal(page.config.selected_channel, 'two')
  assert.equal(page.config.revision, 11)
  assert.equal(page.config.channels.length, 3)
  assert.equal(oldChannel.models[0].rates.input, '999')
  assert.equal(channel.api_key, '')
  assert.equal(page.connectionSaved(channel), true)
})

test('saving a backup connection keeps the current channel selected', async () => {
  let sent
  const { page } = load(panelPath, { saveTokenBilling: async payload => {
    sent = JSON.parse(JSON.stringify(payload))
    return { code: 1, data: { ...payload, revision: 11 } }
  } })
  savedSetup(page)
  const channel = { id: 'backup', provider: 'openai', base_url: 'https://two.example/v1', api_key: 'test-only', models: [] }
  await page.publishChannel(channel, false)
  assert.equal(sent.selected_channel, 'one')
  assert.equal(sent.channels[1].enabled, false)
  assert.equal(page.config.selected_channel, 'one')
})

test('connection save conflict retains credentials and drafts without marking connection saved', async () => {
  const { page } = load(panelPath, { saveTokenBilling: async () => ({ code: 0, msg: 'catalog_revision_conflict' }) })
  savedSetup(page)
  const channel = page.config.channels[0]
  channel.api_key = 'test-unsaved-key'
  await page.publishChannel(channel, true)
  assert.equal(page.error, 'aiToken.errorRevision')
  assert.equal(channel.api_key, 'test-unsaved-key')
  assert.equal(page.connectionSaved(channel), false)
  assert.equal(page.config.revision, 10)
  assert.equal(page.busy, false)
})

test('billing-rule save does not publish unrelated model edits or channel switches', async () => {
  let sent
  const { page } = load(panelPath, { saveTokenBilling: async payload => { sent = payload; return { code: 1, data: { ...payload, revision: 11 } } } })
  savedSetup(page)
  page.config.markup = '2'
  page.config.channels[0].models[0].enabled = false
  page.config.channels[0].models[0].rates.input = '200'
  await page.save()
  assert.equal(sent.markup, '2')
  assert.equal(sent.channels[0].models[0].enabled, true)
  assert.equal(sent.channels[0].models[0].rates.input, '1')
  assert.equal(page.config.channels[0].models[0].rates.input, '200')
})

test('search, status filtering and pagination retain original model references and removal indices', () => {
  const { page, component, source } = load(panelPath)
  savedSetup(page)
  const models = Array.from({ length: 464 }, (_, i) => ({ ...page.newModel((i % 2 ? 'anthropic/claude-' : 'openai/gpt-') + i), enabled: i % 3 === 0, usage_verified: true }))
  page.config.channels[0].models = models
  page.editingId = 'one'
  Object.defineProperty(page, 'filteredModels', { get: () => component.computed.filteredModels.call(page) })
  assert.equal(page.filteredModels.length, 464)
  page.modelPage = 24
  assert.equal(component.computed.pagedModels.call(page).length, 4)
  page.modelSearch = '  CLAUDE  '
  assert.equal(page.filteredModels.length, 232)
  page.modelFilter = 'enabled'
  assert.ok(page.filteredModels.every(row => row.model.enabled && row.model.id.includes('claude')))
  const row = page.filteredModels[3]
  row.model.rates.input = '84.500001'
  assert.equal(models[row.index].rates.input, '84.500001')
  page.removeModel(page.config.channels[0], row.index)
  assert.equal(models.includes(row.model), false)
  page.modelSearch = 'no-match'
  assert.equal(page.filteredModels.length, 0)
  component.watch['filteredModels.length'].call(page, 0)
  assert.equal(page.modelPage, 1)
  page.resetModelFilters()
  assert.equal(page.modelFilter, 'all')
  assert.equal(page.modelSearch, '')
  assert.match(source, /channel.models.splice\(index, 1\)/)
  page.modelSearch = 'claude'
  page.modelPage = 10
  page.addModel(page.config.channels[0])
  assert.equal(page.modelPage, 1)
  assert.equal(page.modelSearch, '')
  assert.equal(page.config.channels[0].models[0].id, '')
})

test('rate fields trim only insignificant zeros without rounding or changing persisted values', () => {
  const { page } = load(panelPath)
  const values = [['169.000000', '169'], ['84.500000', '84.5'], ['0.000001', '0.000001'], ['0.000000', '0'], ['264.062500', '264.0625'], ['1000', '1000'], ['123456789012345678.123456', '123456789012345678.123456'], [null, '']]
  for (const [value, expected] of values) assert.equal(page.compactDecimal(value), expected)
  const model = page.newModel('a')
  model.rates.input = '169.000000'
  assert.equal(page.rateInputValue(model, 'input'), '169')
  assert.equal(model.rates.input, '169.000000')
  page.editRateInput(model, 'input')
  assert.equal(page.rateInputValue(model, 'input'), '169')
  page.setRateInput(model, 'input', { target: { value: '169.20' } })
  assert.equal(page.rateInputValue(model, 'input'), '169.20')
  page.editingRate = null
  assert.equal(page.rateInputValue(model, 'input'), '169.2')
  assert.equal(model.rates.input, '169.20')
})

test('incomplete models can be selected and completed inline before publishing', async () => {
  const { page, source } = load(panelPath)
  savedSetup(page)
  const model = { ...page.newModel('a'), max_input: 1000, max_output: 100, rates: { input: '0', output: null } }
  const channel = page.config.channels[0]
  channel.default_model = ''
  channel.models = [model]
  page.toggleModel(channel, 0, true)
  assert.equal(model.enabled, true)
  assert.equal(channel.default_model, '')
  await page.publishChannel(channel, true)
  assert.equal(page.error, 'aiToken.errorModelRate')
  page.setRateInput(model, 'output', { target: { value: '1' } })
  page.finishModelEdit(channel, { currentTarget: { contains: () => false } })
  assert.equal(channel.default_model, 'a')
  page.toggleModel(channel, 0, false)
  assert.equal(channel.default_model, '')
  const header = source.slice(source.indexOf('meter-model-table'), source.indexOf('</thead>'))
  assert.ok(header.includes('aiToken.enabled'))
  assert.match(header, /aiToken\.maxInput[\s\S]*aiToken\.maxOutput/)
  assert.doesNotMatch(source, /<a-modal|aiToken\.verified/)
})

test('clearing and retyping a filtered default model ID keeps the same model selected', () => {
  const { page, component } = load(panelPath)
  savedSetup(page)
  const channel = page.config.channels[0]
  const model = channel.models[0]
  channel.models.unshift({ ...model, id: 'earlier-model' })
  page.editingId = channel.id
  page.modelSearch = model.id
  page.focusedModel = model
  page.renameModel(channel, model, '')
  assert.equal(channel.default_model, 'gpt')
  assert.equal(component.computed.filteredModels.call(page)[0].model, model)
  page.renameModel(channel, model, 'renamed')
  assert.equal(channel.default_model, 'renamed')
  assert.equal(component.computed.filteredModels.call(page)[0].model, model)
  page.finishModelEdit(channel, { currentTarget: { contains: () => false } })
  assert.equal(component.computed.filteredModels.call(page).length, 0)
})

test('provider-first editor loads saved connections without importing or changing prices', async () => {
  const channel = { id: 'atlas', provider: 'atlascloud', base_url: 'https://relay.example/v1', has_key: true, models: [{ id: 'a', rates: { input: '169.000000' } }] }
  const config = { selected_channel: 'atlas', channels: [channel], revision: 14 }
  const { page, source } = load(panelPath, {
    loadTokenBilling: async () => ({ code: 1, data: config }),
    importTokenChannels: async () => ({ code: 1, data: [{ id: 'openai', provider: 'openai', base_url: 'https://api.example/v1', key_env: 'OPENAI_API_KEY', models: [], default_model: '' }] })
  })
  await page.load()
  assert.equal(page.editingProvider, 'atlascloud')
  assert.equal(page.editingId, 'atlas')
  assert.equal(page.config.channels.length, 1)
  assert.equal(page.connectionSaved(channel), true)
  page.selectProvider('openai')
  assert.equal(page.editingId, 'openai')
  assert.equal(page.config.channels[1].key_env, 'OPENAI_API_KEY')
  assert.equal(page.config.channels[1].enabled, false)
  assert.equal(page.config.channels[1].has_key, undefined)
  assert.equal(page.config.selected_channel, 'atlas')
  page.config.channels[1].api_key = 'unsaved-test-key'
  page.selectProvider('atlascloud')
  page.selectProvider('openai')
  assert.equal(page.config.channels.length, 2)
  assert.equal(page.config.channels[1].api_key, 'unsaved-test-key')
  assert.equal(channel.api_key, undefined)
  assert.equal(channel.models[0].rates.input, '169.000000')
  assert.doesNotMatch(source, /@click="importChannels"|<a-collapse/)
  assert.ok(source.indexOf('aiToken.channelConnection') < source.indexOf('aiToken.chooseEnabledModels'))
})

test('new connections have isolated IDs and credentials, and active connections cannot be removed', () => {
  const { page } = load(panelPath)
  page.config = { selected_channel: 'custom', channels: [{ id: 'custom', provider: 'custom', api_key: 'first-key', models: [] }] }
  page.selectProvider('custom')
  page.addConnection()
  assert.equal(page.editingId, 'custom-2')
  assert.equal(page.config.channels[1].api_key, '')
  assert.equal(page.config.channels[1].base_url, '')
  page.removeConnection(page.config.channels[0])
  assert.equal(page.config.channels.length, 2)
  page.removeConnection(page.config.channels[1])
  assert.equal(page.config.channels.length, 1)
  assert.equal(page.editingId, 'custom')
})

test('preview requires a new key when moving a saved credential to another address', async () => {
  const calls = []
  const { page } = load(panelPath, { discoverTokenModels: async (...args) => {
    calls.push(args)
    return { code: 1, data: { draft: Boolean(args[2]), items: [] } }
  } })
  savedSetup(page)
  const channel = page.config.channels[0]
  channel.base_url = 'https://new.example/v1'
  await page.discover(channel)
  assert.equal(calls.length, 0)
  assert.equal(page.error, 'aiToken.errorReplacementKey')
  channel.api_key = 'new-test-key'
  await page.discover(channel)
  assert.equal(calls.length, 1)
  assert.equal(calls[0][2].base_url, channel.base_url)
  assert.equal(page.savedCatalog.channels[0].base_url, 'https://one.example/v1')
})

test('does not accept results from a backend that ignored a draft connection', async () => {
  const { page } = load(panelPath, { discoverTokenModels: async () => ({ code: 1, data: { items: [{ id: 'unrelated' }] } }) })
  savedSetup(page)
  const channel = page.config.channels[0]
  channel.api_key = 'test-new-key'
  await page.discover(channel)
  assert.equal(page.error, 'aiToken.errorDraftDiscovery')
  assert.equal(channel.models.length, 1)
  assert.equal(channel.api_key, 'test-new-key')
})

test('provider defaults failure keeps saved configuration usable without secret error details', async () => {
  const { page } = load(panelPath, {
    loadTokenBilling: async () => ({ code: 1, data: { channels: [{ id: 'a', provider: 'custom', models: [] }] } }),
    importTokenChannels: async () => { throw new Error('private upstream error') }
  })
  await page.load()
  assert.equal(page.presetsFailed, true)
  assert.equal(page.error, '')
  assert.equal(page.editingId, 'a')
  assert.equal(page.busy, false)
})

test('failed initial load can be retried without changing the billing mode', async () => {
  let calls = 0
  const config = { revision: 9, channels: [] }
  const { page, source } = load(panelPath, { loadTokenBilling: async () => {
    if (++calls === 1) throw new Error('offline')
    return { code: 1, data: config }
  } })
  await page.load()
  assert.equal(page.config, null)
  assert.ok(page.error)
  assert.ok(source.indexOf('class="meter-retry"') < source.indexOf('<template v-if="config">'))
  await page.load()
  assert.equal(page.error, '')
  assert.equal(page.config.mode, undefined)
})

test('personal statements show only four useful columns; admin retains billing diagnostics', () => {
  const { page, component, source } = load('../../src/components/AiTokenUsage.vue')
  for (const admin of [false, true]) {
    page.admin = admin
    const columns = component.computed.columns.call(page)
    const charge = columns.find(c => c.key === 'charged')
    assert.equal(charge.title, 'aiToken.chargedCredits')
    assert.equal(charge.scopedSlots.customRender, 'credits')
    if (admin) {
      assert.equal(columns[0].key, 'charged')
      assert.equal(columns.find(c => c.key === 'reserved').scopedSlots.customRender, 'credits')
    } else {
      assert.deepEqual(Array.from(columns, c => c.key), ['created_at', 'model', 'charged', 'state'])
    }
    assert.equal(columns.some(c => c.key === 'user_id'), admin)
  }
  assert.match(source, /:expanded-row-render="admin \? renderUsageDetails : undefined"/)
  assert.match(source, /!admin && \['running', 'unknown'\].includes\(record.state\) \? '—'/)
  assert.doesNotMatch(source, /statementHelp|aiToken\.refresh/)
  assert.match(source, /v-if="error"[\s\S]*aiToken\.retryUsage/)
})

test('usage pagination themes the total, jump input and page-size selector', () => {
  const { source } = load('../../src/components/AiTokenUsage.vue')
  for (const selector of ['.ant-pagination-total-text', '.ant-pagination-options-quick-jumper', '.ant-pagination-options-quick-jumper input', '.ant-select-selection', '.ant-select-arrow']) assert.ok(source.includes(selector))
  assert.match(source, /input,\s*\.ant-select-selection\s*\{\s*background: var\(--qd-surface/)
  const admin = fs.readFileSync(new URL('../../src/views/user-manage/AiUsageAdmin.vue', import.meta.url), 'utf8')
  assert.doesNotMatch(admin, /adminUsageHelp/)
})

test('usage pagination isolates control sizes from surrounding form styles and aligns its rows', () => {
  const { page, component, source } = load('../../src/components/AiTokenUsage.vue')
  assert.equal(component.computed.pagination.call(page).class, 'ai-usage-pagination')
  assert.match(source, /\.ant-pagination\.ai-usage-pagination\s*\{[\s\S]*display: flex;\s*align-items: center;/)
  assert.match(source, /&\.mini\s*\{ --usage-page-control-height: 24px;/)
  assert.match(source, /\.ant-pagination-options-size-changer \.ant-select-selection--single,\s*\.ant-pagination-options-quick-jumper input\s*\{\s*height: var\(--usage-page-control-height\);\s*min-height: var\(--usage-page-control-height\);/)
  assert.match(source, /\.ant-pagination-options-size-changer \.ant-select-selection__rendered\s*\{\s*line-height: calc\(var\(--usage-page-control-height\) - 2px\);/)
  assert.match(source, /flex-wrap: wrap;/)
})

test('personal ledger opts into server consolidation without implying sequential balances', () => {
  const source = fs.readFileSync(new URL('../../src/views/profile/index.vue', import.meta.url), 'utf8')
  assert.match(source, /view: 'statement'/)
  const columns = source.slice(source.indexOf('creditsLogColumns ()'), source.indexOf('referralColumns ()'))
  assert.doesNotMatch(columns, /balance_after/)
  assert.match(source, /record.action === 'ai_pending'/)
  for (const messages of Object.values(locales)) {
    for (const key of ['ai_charge', 'ai_pending', 'ai_no_charge', 'heldCredits', 'retryUsage']) assert.ok(messages['aiToken.' + key])
  }
})

test('billing uses theme tokens, responsive sizing and explicit mode/save guidance', () => {
  const { source } = load(panelPath)
  assert.match(source, /var\(--qd-text/)
  assert.match(source, /var\(--qd-surface/)
  assert.match(source, /max-width: 100%/)
  assert.doesNotMatch(source, /config.mode|pilotIds/)
  assert.match(source, /aiToken.discoveryHelp/)
  assert.match(source, /aiToken.billingSaveHelp/)
  for (const messages of Object.values(locales)) {
    assert.ok(messages['aiToken.discoveryHelp'])
    assert.ok(messages['aiToken.retry'])
  }
})

test('billing copy has matching English, simplified and traditional Chinese contracts', () => {
  const keys = Object.keys(locales['en-US']).sort()
  for (const language of ['zh-CN', 'zh-TW']) {
    assert.deepEqual(Object.keys(locales[language]).sort(), keys)
    for (const key of keys) assert.ok(locales[language][key].trim())
  }
})

test('catalogue loads its revision without rewriting prices', async () => {
  const config = { revision: 9, channels: [] }
  const { page } = load(panelPath, { loadTokenBilling: async () => ({ code: 1, data: config }) })
  await page.load()
  assert.equal(page.config, config)
  assert.equal(page.busy, false)
})

test('new models are neither enabled nor marked usage-verified', () => {
  const { page } = load(panelPath)
  const model = page.newModel('example')
  assert.equal(model.enabled, false)
  assert.equal(model.usage_verified, false)
  assert.deepEqual(Object.keys(model.rates), ['input', 'output', 'cache_read', 'cache_write'])
})

test('saving preserves administrator multiplier and optimistic concurrency revision', async () => {
  let calls = 0
  const { page } = load(panelPath, { saveTokenBilling: async data => { calls++; assert.equal(data.revision, 8); assert.equal(data.markup, '2.25'); return { code: 1, data: { ...data, revision: 9 } } } })
  page.config = { revision: 8, markup: '2.25', channels: [] }
  page.savedCatalog = page.clone(page.config)
  await page.save()
  assert.equal(calls, 1)
  assert.equal(page.config.revision, 9)
})

test('discovery deduplicates IDs and requires explicit activation', async () => {
  const { page } = load(panelPath, { discoverTokenModels: async () => ({ code: 1, data: { items: [{ id: 'a' }, { id: 'b' }] } }) })
  page.config = { credits_per_usd: '100', markup: '2', payment_fee_percent: '0' }
  const channel = { id: 'custom', models: [page.newModel('a')] }
  page.savedConnections[channel.id] = page.connectionFingerprint(channel)
  await page.discover(channel)
  assert.equal(channel.models.length, 2)
  assert.equal(channel.models[1].enabled, false)
})

function pricingConfig (page) {
  const models = ['a', 'b', 'missing', 'disabled'].map(id => ({ ...page.newModel(id), enabled: id !== 'disabled', costs: { input: '2', output: '10', cache_read: '0', cache_write: '2.5' } }))
  models[2].costs.input = null
  return { revision: 14, credits_per_usd: '500', markup: '1.3', payment_fee_percent: '0', channels: [{ id: 'one', enabled: true, api_key: 'never-send-to-pricing', models }] }
}

test('preview uses stored costs without saving, skips missing costs, and applies selected models only', async () => {
  let calls = 0
  const rates = { input: '1300.000001', output: '6500.000000', cache_read: '0.000000', cache_write: '1625.000000' }
  const { page } = load(panelPath, { recommendTokenRates: async data => {
    calls++
    assert.equal(data.markup, '1.3')
    assert.equal(data.costs.cache_read, '0')
    assert.equal(data.channels, undefined)
    return { code: 1, data: rates }
  } })
  page.config = pricingConfig(page)
  await page.previewRates()
  assert.equal(calls, 2)
  assert.equal(page.pricePreview.skipped.length, 1)
  assert.equal(page.config.channels[0].models[0].rates.input, null)
  page.pricePreview.rows[0].selected = false
  page.applyPreview()
  assert.equal(page.config.channels[0].models[0].rates.input, null)
  assert.equal(page.config.channels[0].models[1].rates.input, rates.input)
  assert.equal(page.config.channels[0].models[2].rates.input, null)
  assert.equal(page.pricePreview, null)
  assert.equal(page.config.revision, 14)
})

test('changed pricing or model edits invalidate a preview before application', async () => {
  for (const change of [p => { p.config.markup = '2' }, p => { p.config.channels[0].models[0].rates.input = '99' }]) {
    const { page } = load(panelPath, { recommendTokenRates: async () => ({ code: 1, data: { input: '1300' } }) })
    page.config = pricingConfig(page)
    await page.previewRates()
    change(page)
    page.applyPreview()
    assert.equal(page.error, 'aiToken.previewStale')
    assert.equal(page.config.channels[0].models[1].rates.input, null)
  }
})

test('failed preview cannot leave a partial price update or reuse an earlier preview', async () => {
  let calls = 0
  const { page } = load(panelPath, { recommendTokenRates: async () => {
    if (++calls === 2) throw new Error('offline')
    return { code: 1, data: { input: '1300' } }
  } })
  page.config = pricingConfig(page)
  page.pricePreview = { rows: [] }
  await page.previewRates()
  assert.equal(page.pricePreview, null)
  assert.equal(page.config.channels[0].models[0].rates.input, null)
  assert.ok(page.error)
})

test('identical numeric rates do not select unnecessary price updates', async () => {
  const rates = { input: '1.000000', output: '2.000000', cache_read: '0.000000', cache_write: '1.500000' }
  const { page } = load(panelPath, { recommendTokenRates: async () => ({ code: 1, data: rates }) })
  page.config = pricingConfig(page)
  page.config.channels[0].models[0].rates = { input: '1', output: '2', cache_read: '0', cache_write: '1.5' }
  await page.previewRates()
  assert.equal(page.pricePreview.rows[0].changed, false)
  assert.equal(page.pricePreview.rows[0].selected, false)
  assert.equal(page.pricePreview.rows[1].selected, true)
})

test('billing setup separates admin statements and hides advanced limits by default', () => {
  const { source } = load(panelPath)
  assert.doesNotMatch(source, /key="usage"|v-model="costs\[key\]"|AiTokenUsage/)
  assert.match(source, /<details class="meter-limits">/)
  const admin = fs.readFileSync(new URL('../../src/views/user-manage/index.vue', import.meta.url), 'utf8')
  assert.match(admin, /key="ai-usage"/)
  const recovery = fs.readFileSync(new URL('../../src/views/user-manage/AiUsageAdmin.vue', import.meta.url), 'utf8')
  assert.match(recovery, /<AiTokenUsage ref="usage" admin/)
  assert.match(recovery, /<a-popconfirm/)
})

test('recovery failure reports an error without a success notification', async () => {
  const { page } = load('../../src/views/user-manage/AiUsageAdmin.vue', { reconcileTokenUsage: async () => ({ code: 0 }) })
  page.$message.success = () => { throw new Error('unexpected success') }
  await page.reconcile()
  assert.equal(page.error, true)
  assert.equal(page.busy, false)
})

test('discovery fills missing prices and limits with current markup but preserves manual rates', async () => {
  const { page } = load(panelPath, { discoverTokenModels: async (id, pricing) => {
    assert.equal(id, 'relay')
    assert.equal(pricing.markup, '2.25')
    return { code: 1, data: { items: [{ id: 'a', rates: { input: '20', output: '60', cache_read: '2', cache_write: null }, max_input: 32000, max_output: 4000, json_mode: true }] } }
  } })
  page.config = { markup: '2.25', credits_per_usd: '100', payment_fee_percent: '0' }
  const model = page.newModel('a')
  model.rates.input = '99'
  model.rates.cache_read = '0'
  const channel = { id: 'relay', models: [model] }
  page.savedConnections[channel.id] = page.connectionFingerprint(channel)
  await page.discover(channel)
  assert.equal(model.rates.input, '99')
  assert.equal(model.rates.output, '60')
  assert.equal(model.rates.cache_read, '0')
  assert.equal(model.rates.cache_write, null)
  assert.equal(model.max_input, 32000)
  assert.equal(model.max_output, 4000)
  assert.equal(model.json_mode, true)
  assert.equal(model.enabled, false)
})

test('settings and personal billing use separate tab destinations', () => {
  const settings = fs.readFileSync(new URL('../../src/views/settings/index.vue', import.meta.url), 'utf8')
  const profile = fs.readFileSync(new URL('../../src/views/profile/index.vue', import.meta.url), 'utf8')
  assert.match(settings, /AiTokenBillingPanel v-if="activeGroupKey === 'ai'"/)
  assert.match(settings, /ai_billing: 'ai'/)
  assert.doesNotMatch(settings, /ai_billing: \{ title/)
  assert.match(profile, /key="ai-usage"/)
  assert.match(profile, /key="credit-ledger"/)
  assert.match(profile, /default-active-key="credit-ledger"/)
  assert.ok(profile.indexOf('key="credit-ledger"') < profile.indexOf('key="ai-usage"'))
  assert.doesNotMatch(profile, /ai-usage-collapse/)
})

test('catalogue errors retain edits and clear busy state', async () => {
  const { page } = load(panelPath, { saveTokenBilling: async () => ({ code: 0, msg: 'catalog_revision_conflict' }) })
  page.config = { revision: 4, channels: [] }
  page.savedCatalog = page.clone(page.config)
  await page.save()
  assert.equal(page.config.revision, 4)
  assert.equal(page.error, 'aiToken.errorRevision')
  assert.equal(page.busy, false)
})

test('billing setup errors are actionable without exposing provider response details', async () => {
  const { page } = load(panelPath)
  await page.run(async () => { throw { response: { data: { msg: 'model_usage_not_verified' } } } })
  assert.equal(page.error, 'aiToken.errorUnverified')
  await page.run(async () => { throw new Error('provider secret must not be displayed') })
  assert.equal(page.error, 'aiToken.failed')
})

test('personal statement requests only the tenant endpoint and preserves six decimals', async () => {
  let calls = 0
  const { page } = load('../../src/components/AiTokenUsage.vue', {
    loadPersonalTokenUsage: async params => {
      calls++
      assert.equal(params.page, 1)
      assert.equal(params.page_size, 10)
      return { code: 1, data: { items: [{ id: 'one', charged: '0.000123', usage: null }], total: 1, page: 1, page_size: 10 } }
    },
    loadTokenUsage: async () => { throw new Error('admin API must not be used') },
    formatBrowserLocalDateTime: value => value
  })
  page.admin = false
  await page.load()
  assert.equal(calls, 1)
  assert.equal(page.items[0].charged, '0.000123')
  assert.equal(page.formatCredits(page.items[0].charged), '< 0.01')
  assert.equal(page.formatCredits('52.745876'), '52.75')
  assert.equal(page.items[0].input, '—')
  assert.equal(page.error, false)
})

test('usage table loads server pages beyond fifty records and resets on page-size change', async () => {
  const calls = []
  const { page, component, source } = load('../../src/components/AiTokenUsage.vue', {
    loadTokenUsage: async params => {
      calls.push({ ...params })
      return { code: 1, data: { items: [{ id: `page-${params.page}`, price_snapshot: null, usage: { input: 0 } }], total: 125, page: params.page, page_size: params.page_size } }
    },
    loadPersonalTokenUsage: async () => { throw new Error('personal API must not be used') },
    formatBrowserLocalDateTime: value => value
  })
  page.admin = true
  await page.load(7)
  assert.equal(page.items[0].id, 'page-7')
  assert.equal(page.items[0].input, 0)
  assert.equal(page.items[0].output, '—')
  assert.equal(page.items[0].price_snapshot.rates.input, undefined)
  assert.equal(page.total, 125)
  assert.equal(component.computed.pagination.call(page).current, 7)
  await page.changePage({ current: 7, pageSize: 50 })
  assert.deepEqual(calls, [{ page: 7, page_size: 10 }, { page: 1, page_size: 50 }])
  assert.match(source, /@change="changePage"/)
  assert.match(source, /@click="load\(\)"/)
})

test('late usage responses cannot overwrite a newer page or a destroyed component', async () => {
  const requests = []
  const { page, component } = load('../../src/components/AiTokenUsage.vue', {
    loadPersonalTokenUsage: () => new Promise((resolve, reject) => requests.push({ resolve, reject })),
    formatBrowserLocalDateTime: value => value
  })
  const first = page.load(1)
  const second = page.load(2)
  requests[1].resolve({ code: 1, data: { items: [{ id: 'new' }], total: 100, page: 2, page_size: 10 } })
  await second
  requests[0].reject(new Error('late failure'))
  await first
  assert.equal(page.items[0].id, 'new')
  assert.equal(page.page, 2)
  assert.equal(page.error, false)
  const third = page.load(3)
  component.beforeDestroy.call(page)
  requests[2].resolve({ code: 1, data: { items: [], total: 0, page: 1, page_size: 10 } })
  await third
  assert.equal(page.page, 2)
})

test('failed page loads retain the last successful page and reject truncated legacy responses', async () => {
  let response = { code: 1, data: { items: [{ id: 'first' }], total: 100, page: 1, page_size: 10 } }
  const { page } = load('../../src/components/AiTokenUsage.vue', {
    loadPersonalTokenUsage: async () => response,
    formatBrowserLocalDateTime: value => value
  })
  await page.load()
  response = { code: 0 }
  await page.load(2)
  assert.equal(page.error, true)
  assert.equal(page.page, 1)
  assert.equal(page.items[0].id, 'first')
  response = { code: 1, data: [] }
  await page.load(2)
  assert.equal(page.error, true)
  assert.equal(page.total, 100)
  assert.equal(page.loading, false)
})

test('embedded skill center inherits its settings surface in both themes', () => {
  const source = fs.readFileSync(new URL('../../src/views/settings/index.vue', import.meta.url), 'utf8')
  const styles = source.match(/\.embedded-skills-panel\s*\{([^}]+)\}/)[1]
  assert.match(styles, /background:\s*transparent\s*!important/)
  assert.match(styles, /min-height:\s*0\s*!important/)
  assert.match(styles, /padding:\s*0\s*!important/)
  for (const dictionary of Object.values(locales)) {
    assert.doesNotMatch(dictionary['aiToken.statementHelp'], /50/)
    assert.match(dictionary['aiToken.statementTotal'], /\{total\}/)
  }
})
