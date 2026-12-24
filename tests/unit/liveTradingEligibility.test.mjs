import assert from 'node:assert/strict'
import test from 'node:test'

import {
  credentialMatchesLiveStrategy,
  supportsLiveExecutionMode
} from '../../src/utils/exchangeCredential.js'

const cryptoPortfolio = {
  strategyType: 'portfolio',
  markets: ['Crypto'],
  universe: {
    instruments: [
      { symbol: 'BTC/USDT', market: 'Crypto', market_type: 'swap' },
      { symbol: 'ETH/USDT', market: 'Crypto', market_type: 'swap' }
    ]
  }
}

test('same-market crypto portfolios support live execution with crypto credentials', () => {
  assert.equal(supportsLiveExecutionMode(cryptoPortfolio), true)
  for (const exchangeId of ['binance', 'bitget', 'bybit', 'okx', 'gate', 'htx']) {
    assert.equal(credentialMatchesLiveStrategy(cryptoPortfolio, exchangeId), true)
  }
  assert.equal(credentialMatchesLiveStrategy(cryptoPortfolio, 'alpaca'), false)
})

test('US stock strategies support all configured stock brokers', () => {
  const manifest = { strategyType: 'portfolio', markets: ['USStock'] }
  assert.equal(supportsLiveExecutionMode(manifest), true)
  for (const exchangeId of ['alpaca', 'IBKR', 'tiger', 'webull', 'futu']) {
    assert.equal(credentialMatchesLiveStrategy(manifest, exchangeId), true)
  }
  assert.equal(credentialMatchesLiveStrategy(manifest, 'okx'), false)
})

test('Hong Kong stock strategies use Tiger credentials', () => {
  const manifest = { strategyType: 'portfolio', markets: ['HKStock'] }
  assert.equal(supportsLiveExecutionMode(manifest), true)
  assert.equal(credentialMatchesLiveStrategy(manifest, 'tiger'), true)
  assert.equal(credentialMatchesLiveStrategy(manifest, 'futu'), true)
  assert.equal(credentialMatchesLiveStrategy(manifest, 'webull'), false)
  assert.equal(credentialMatchesLiveStrategy(manifest, 'alpaca'), false)
})

test('mixed and unsupported markets remain signal-only', () => {
  for (const manifest of [
    { strategyType: 'portfolio', markets: ['Crypto', 'USStock'] },
    { strategyType: 'portfolio', markets: ['CNStock'] },
    { strategyType: 'portfolio', markets: [] }
  ]) {
    assert.equal(supportsLiveExecutionMode(manifest), false)
    assert.equal(credentialMatchesLiveStrategy(manifest, 'binance'), false)
    assert.equal(credentialMatchesLiveStrategy(manifest, 'alpaca'), false)
  }
})

test('eligibility matches backend set semantics for duplicate market declarations', () => {
  const manifest = { strategyType: 'portfolio', markets: ['Crypto', 'Crypto'] }
  assert.equal(supportsLiveExecutionMode(manifest), true)
  assert.equal(credentialMatchesLiveStrategy(manifest, 'okx'), true)
})
