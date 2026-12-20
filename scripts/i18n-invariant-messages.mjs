import { reviewedInvariants } from './i18n-reviewed-invariants.mjs'
import { nativeSharedMessages } from './i18n-native-shared-messages.mjs'

// Keep brand names and reviewed shared terms unchanged only while their copy matches.
const shared = {
  'assetHome.channel_telegram': 'Telegram',
  'assetHome.channel_discord': 'Discord',
  'assetHome.channel_webhook': 'Webhook',
  'brokerAccounts.forthright.name': 'Forthright',
  'settings.venues.name.forthright': 'Forthright',
  'aiToken.errorModelRate': '{model} · {field}: {reason}',
  'aiToken.sourceCost': '{value} USD/M-Token',
  'fastAnalysis.publication.imprint': 'Research',
  'fastAnalysis.unit.bps': 'bps',
  'trading-assistant.brokerNames.ibkr': 'Interactive Brokers (IBKR)',
  'trading-assistant.brokerNames.tiger': 'Tiger Brokers',
  'trading-assistant.brokerNames.td': 'TD Ameritrade',
  'trading-assistant.brokerNames.schwab': 'Charles Schwab'
}

const exchanges = {
  binance: 'Binance', hyperliquid: 'Hyperliquid', blockchaincom: 'Blockchain.com', gate: 'Gate.io',
  bitfinex: 'Bitfinex', bybit: 'Bybit', kucoin: 'KuCoin', huobi: 'Huobi', bitget: 'Bitget',
  bitmex: 'BitMEX', deribit: 'Deribit', phemex: 'Phemex', bitmart: 'BitMart', bitstamp: 'Bitstamp',
  bittrex: 'Bittrex', poloniex: 'Poloniex', gemini: 'Gemini', cryptocom: 'Crypto.com', bitflyer: 'bitFlyer',
  upbit: 'Upbit', bithumb: 'Bithumb', coinone: 'Coinone', lbank: 'LBank', bibox: 'Bibox', bigone: 'BigONE',
  bitrue: 'Bitrue', coinex: 'CoinEx', digifinex: 'DigiFinex', binanceus: 'Binance US',
  binancecoinm: 'Binance COIN-M', binanceusdm: 'Binance USDⓈ-M', ibkr: 'Interactive Brokers (IBKR)'
}
for (const [id, name] of Object.entries(exchanges)) shared[`trading-assistant.exchangeNames.${id}`] = name

const local = {
  'vi-VN': {
    'assetHome.channel_email': 'Email'
  },
  'de-DE': {
    'assetHome.screenshotTab': 'Screenshot',
    'assetHome.performance': 'Performance',
    'assetHome.drawdown': 'Drawdown',
    'assetHome.group': 'Portfolio',
    'assetHome.symbol': 'Symbol',
    'assetHome.short': 'Short',
    'assetHome.long': 'Long',
    'assetHome.status': 'Status',
    'assetHome.chart': 'Chart',
    'assetHome.optional': 'Optional',
    'assetHome.Futures': 'Futures',
    'assetHome.detail': 'Details',
    'assetHome.live': 'Live',
    'brokerAccounts.forthright.environment': 'Gateway',
    'brokerAccounts.forthright.futures': 'Futures',
    'brokerAccounts.market.Futures': 'Futures',
    'instrumentCatalog.futures': 'Futures',
    'instrumentCatalog.symbol': 'Symbol',
    'instrumentCatalog.name': 'Name',
    'instrumentCatalog.status': 'Status',
    'aiToken.effort_minimal': 'Minimal',
    'watchlistAssets.marketShort.futures': 'Futures',
    'marketContext.product.futures': 'Futures',
    'researchComposer.symbol': 'Symbol',
    'strategyBuilder.symbol': 'Instrument',
    'strategyBuilder.spot': 'Spot',
    'strategyBuilder.swap': 'Perpetual',
    'strategyBuilder.long': 'Long',
    'strategyBuilder.short': 'Short'
  },
  'fr-FR': {
    'assetHome.indexDay': 'Indices',
    'assetHome.pageNumber': 'Page {page}',
    'assetHome.performance': 'Performance',
    'assetHome.date': 'Date',
    'assetHome.note': 'Note',
    'assetHome.actions': 'Actions',
    'assetHome.action': 'Type',
    'assetHome.mode': 'Mode',
    'assetHome.Crypto': 'Crypto',
    'aiToken.effort_minimal': 'Minimal',
    'tradingUnits.lots': 'Lots',
    'fastAnalysis.metricPart.kind': 'Type',
    'fastAnalysis.metricPart.description': 'Description',
    'watchlistAssets.marketShort.crypto': 'Crypto',
    'researchComposer.documentPage': 'Page {page}',
    'strategyBuilder.symbol': 'Instrument',
    'strategyBuilder.spot': 'Spot',
    'strategyBuilder.direction': 'Direction',
    'strategyBuilder.long': 'Long',
    'strategyBuilder.short': 'Short'
  }
}

export function isInvariantMessage (locale, key, source) {
  return Object.hasOwn(reviewedInvariants, key) && reviewedInvariants[key] === source ||
    Object.hasOwn(nativeSharedMessages[locale] || {}, key) && nativeSharedMessages[locale][key] === source ||
    Object.hasOwn(shared, key) && shared[key] === source ||
    Object.hasOwn(local[locale] || {}, key) && local[locale][key] === source
}
