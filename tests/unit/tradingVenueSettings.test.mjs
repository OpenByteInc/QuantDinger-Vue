import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

import tradingVenueMessages from '../../src/locales/lang/trading-venue-settings.js'
import {
  DEFAULT_TRADING_VENUE_IDS,
  normalizeEnabledTradingVenues
} from '../../src/utils/tradingVenueConfig.js'

const gatewayKeys = [
  'FORTHRIGHT_LIVE_GATEWAY_URL', 'FORTHRIGHT_QUOTE_ADDRESS',
  'FORTHRIGHT_SANDBOX_GATEWAY_URL', 'FORTHRIGHT_SANDBOX_QUOTE_ADDRESS'
]

function marketSettings (saveSettings) {
  const source = readFileSync(new URL('../../src/views/settings/index.vue', import.meta.url), 'utf8')
  const script = source.match(/<script>([\s\S]*?)<\/script>/)[1]
  const context = { saveSettings }
  runInNewContext(script.slice(script.indexOf('export default'))
    .replace('export default', 'var component =')
    .replace(/  components: .*\n  mixins: .*/, ''), context)
  const market = { items: [{ key: 'ENABLED_TRADING_VENUES', type: 'venue_multiselect', default: 'alpaca,forthright' }] }
  return {
    ...context.component.methods,
    entries: context.component.computed.currentDisplayEntries,
    schema: { market_modules: market },
    activeGroupKey: 'market_modules',
    currentGroup: market,
    values: { market_modules: {} },
    $t: key => tradingVenueMessages['zh-CN'][key] || key,
    $message: { success: () => {}, error: assert.fail },
    $store: { dispatch: async () => {} },
    loadSettings: () => {}
  }
}

test('gateway copy covers all environments and validation errors in every locale', () => {
  for (const messages of Object.values(tradingVenueMessages)) {
    for (const key of gatewayKeys) {
      assert.ok(messages['settings.field.' + key])
      assert.ok(messages['settings.desc.' + key])
    }
    for (const key of ['title', 'hint', 'unconfigured']) assert.ok(messages['settings.forthright.' + key])
    assert.match(messages['settings.invalidForthrightGateway'], /IPv4.*HTTPS.*host:port/)
  }
})

test('legacy schemas show no gateways and new ones display the server defaults without saving them', () => {
  const settings = marketSettings()
  assert.equal(settings.entries().length, 1)
  settings.currentGroup.items.push(...gatewayKeys.map(key => ({ key, type: 'text', placeholder: '' })))
  const entries = settings.entries()
  assert.equal(entries[1].title, '方德网关')
  assert.deepEqual(Array.from(entries.slice(2), entry => entry.item.key), gatewayKeys)
  assert.equal(settings.getTextPlaceholder(entries[3].item), '未配置 · 主机名:端口')
  entries[3].item.placeholder = 'data.example:4567'
  assert.equal(settings.getTextPlaceholder(entries[3].item), 'data.example:4567')
  assert.equal(settings.getFieldValue('market_modules', gatewayKeys[1]), '')
  assert.match(settings.settingsSaveError('settings.invalidForthrightGateway'), /公网 IPv4/)
  assert.equal(settings.settingsSaveError({}), 'settings.saveFailed')
})

test('editing or clearing a gateway never implicitly enables disabled venues', async () => {
  const sent = []
  const settings = marketSettings(async data => {
    sent.push(JSON.parse(JSON.stringify(data.market_modules)))
    Object.assign(settings.values.market_modules, data.market_modules)
    return { code: 1 }
  })
  const [venues] = settings.currentGroup.items
  settings.currentGroup.items.push({ key: 'ENABLED_MARKETS', type: 'market_multiselect', default: '' })
  settings.currentGroup.items.push(...gatewayKeys.map(key => ({ key, type: 'text' })))
  const selected = () => Array.from(settings.getCsvListValue('market_modules', venues.key, venues.default))
  assert.deepEqual(selected(), ['alpaca', 'forthright'])
  settings.values.market_modules.ENABLED_TRADING_VENUES = ''
  settings.values.market_modules.ENABLED_MARKETS = ' HKStock,  USStock ,'
  assert.deepEqual(selected(), [])
  const values = {
    ENABLED_MARKETS: ['HKStock', 'USStock'],
    ENABLED_TRADING_VENUES: [],
    FORTHRIGHT_LIVE_GATEWAY_URL: '',
    FORTHRIGHT_QUOTE_ADDRESS: 'data.example:4567'
  }
  let pending
  settings.form = {
    validateFields: callback => { pending = callback(null, values) }
  }
  await settings.handleSave()
  await pending
  values.FORTHRIGHT_QUOTE_ADDRESS = ''
  await settings.handleSave()
  await pending
  values.ENABLED_TRADING_VENUES = ['forthright']
  await settings.handleSave()
  await pending
  values.ENABLED_TRADING_VENUES = []
  await settings.handleSave()
  await pending
  settings.values.market_modules.ENABLED_TRADING_VENUES = 'alpaca, forthright'
  values.ENABLED_TRADING_VENUES = ['alpaca', 'forthright']
  values.ENABLED_MARKETS = ['USStock']
  await settings.handleSave()
  await pending
  assert.deepEqual(sent, [
    { FORTHRIGHT_QUOTE_ADDRESS: 'data.example:4567' },
    { FORTHRIGHT_QUOTE_ADDRESS: '' },
    { ENABLED_TRADING_VENUES: 'forthright' },
    { ENABLED_TRADING_VENUES: '' },
    { ENABLED_MARKETS: 'USStock' }
  ])
})

test('trading venue settings include every supported broker and exchange', () => {
  assert.deepEqual(DEFAULT_TRADING_VENUE_IDS, [
    'alpaca', 'ibkr', 'tiger', 'forthright', 'webull',
    'binance', 'okx', 'bybit', 'bitget', 'gate', 'htx'
  ])
})


test('missing public config preserves every venue while an explicit empty list disables all', () => {
  assert.deepEqual(normalizeEnabledTradingVenues(undefined), [...DEFAULT_TRADING_VENUE_IDS])
  assert.deepEqual(normalizeEnabledTradingVenues([]), [])
  assert.deepEqual(normalizeEnabledTradingVenues(['Tiger', 'gate', 'unknown']), ['tiger', 'gate'])
})


test('venue settings copy is available in every supported locale', () => {
  const locales = Object.keys(tradingVenueMessages).sort()
  assert.deepEqual(locales, [
    'ar-SA', 'de-DE', 'en-US', 'fr-FR', 'ja-JP', 'ko-KR',
    'ru-RU', 'th-TH', 'vi-VN', 'zh-CN', 'zh-TW'
  ])
  for (const locale of locales) {
    assert.ok(tradingVenueMessages[locale]['settings.field.ENABLED_TRADING_VENUES'])
    assert.ok(tradingVenueMessages[locale]['settings.venues.description'])
    assert.ok(tradingVenueMessages[locale]['brokerAccounts.tradingVenueDisabled'])
  }
})


test('settings and trading workspaces consume the venue policy', () => {
  const settings = readFileSync(new URL('../../src/views/settings/index.vue', import.meta.url), 'utf8')
  const brokers = readFileSync(new URL('../../src/views/broker-accounts/index.vue', import.meta.url), 'utf8')
  const modal = readFileSync(new URL('../../src/components/ExchangeAccountModal/ExchangeAccountModal.vue', import.meta.url), 'utf8')
  const indicatorIde = readFileSync(new URL('../../src/views/indicator-ide/index.vue', import.meta.url), 'utf8')

  assert.match(settings, /venue_multiselect/)
  assert.match(settings, /tradingVenueGroups/)
  assert.match(settings, /market-settings-layout/)
  assert.match(settings, /trading-venue-notice/)
  assert.doesNotMatch(settings, /class="trading-venue-alert"/)
  assert.match(brokers, /enabledTradingVenues/)
  assert.match(modal, /normalizeEnabledTradingVenues/)
  assert.match(indicatorIde, /normalizeEnabledTradingVenues/)
  assert.match(indicatorIde, /loadTradingVenueConfig/)
  assert.match(indicatorIde, /:disabled="!cryptoExchangeIds\.length"/)
})


test('Tiger provider logo uses the official downloaded asset', () => {
  const source = readFileSync(new URL('../../src/constants/providerLogos.js', import.meta.url), 'utf8')
  assert.match(source, /tiger-official\.png/)
  assert.doesNotMatch(source, /provider-logos\/tiger\.svg/)
})
