import test from 'node:test'
import assert from 'node:assert/strict'
import {protectionCapabilities, trailingPayload} from '../../src/utils/protectionCapabilities.js'

test('trailing percent is converted once and incompatible modes fail before submitting', () => {
  const cap=protectionCapabilities('binance','swap')
  assert.deepEqual(trailingPayload(2,5,cap), {trailing_stop_pct:0.02,trailing_activation_pct:0.05})
  for(const value of [NaN,Infinity,-1,0.01,11]) assert.throws(()=>trailingPayload(value,0,cap))
  assert.throws(()=>trailingPayload(0,5,cap))
  assert.throws(()=>trailingPayload(2,0,protectionCapabilities('bybit','swap')))
  assert.deepEqual(trailingPayload(2,5,cap,false), {trailing_stop_pct:0,trailing_activation_pct:0})
})

test('stock trailing uses limit entries and preserves venue restrictions', () => {
  for(const broker of ['ibkr','tiger']) {
    assert.equal(protectionCapabilities(broker,'USStock','market').trailing,false)
    assert.equal(protectionCapabilities(broker,'HKStock','limit').trailing,true)
    assert.throws(()=>trailingPayload(2,5,protectionCapabilities(broker,'USStock','limit')))
  }
  assert.equal(protectionCapabilities('webull','HKStock').fixed,false)
  assert.equal(protectionCapabilities('forthright','HKStock').fixed,false)
  assert.equal(protectionCapabilities('alpaca','USStock').trailing,false)
  for(const broker of ['gate','htx','okx','bitget']) assert.equal(protectionCapabilities(broker,'swap').trailing,true)
})
