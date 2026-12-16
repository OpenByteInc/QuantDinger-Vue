import assert from 'node:assert/strict'
import test from 'node:test'
import { researchHoldings } from '../../src/views/ai-analysis/components/researchHoldings.mjs'

const stock = { market: 'USStock', symbol: 'XYZ', quantity: 2, pnl: 1, currency: 'USD' }

test('research rail combines matching positions without mixing live, paper, short or cash', () => {
  const input = [
    { id: 'a', paper: true, rows: [stock] },
    { id: 'b', rows: [stock, { market: 'Cash', symbol: 'USD', quantity: 500 }, { ...stock, quantity: 0 }] },
    { id: 'c', rows: [stock, { ...stock, side: 'short' }] },
    { id: 'd', stale: true }
  ]
  const result = researchHoldings(input)
  assert.deepEqual(result.map(row => [row.scope, row.side, row.quantity, row.pnl]), [
    ['live', 'long', 4, 2], ['live', 'short', 2, 1], ['signal', 'long', 2, 1]
  ])
  assert.equal(stock.quantity, 2)
  assert.deepEqual(researchHoldings([]), [])
})

test('spot and swap research contexts remain distinct and contract sizes stay per account', () => {
  const row = { ...stock, market: 'Crypto', symbol: 'BTC/USDT' }
  const result = researchHoldings([
    { id: 'a', name: 'A', rows: [row, { ...row, contract: true }] },
    { id: 'b', name: 'B', rows: [{ ...row, contract: true }] }
  ])
  assert.equal(new Set(result.map(item => item.key)).size, 3)
  assert.deepEqual(result.map(item => [item.market_type, item.owner]), [['spot', ''], ['swap', 'A'], ['swap', 'B']])
})

test('account search filters positions before combining their quantities', () => {
  const accounts = [{ name: 'Main', rows: [stock] }, { name: 'Paper broker', rows: [stock] }]
  assert.equal(researchHoldings(accounts, 'main')[0].quantity, 2)
  assert.equal(researchHoldings(accounts, 'xyz')[0].quantity, 4)
  assert.deepEqual(researchHoldings(accounts, 'missing'), [])
})

test('price and change come from the same venue and product, independently of P&L', () => {
  const btc = { ...stock, market: 'Crypto', symbol: 'BTC/USDT', venue: 'Gate', mark: 100, pnl: -3 }
  const accounts = [{ id: 'a', rows: [btc, { ...btc, contract: true }, { ...btc, venue: 'okx' }] }]
  const quote = { market: btc.market, symbol: btc.symbol, venue: 'gate', product: 'spot', price: 101, changePercent: 1 }
  const rows = researchHoldings(accounts, 'btc', [quote, { ...quote, product: 'swap', price: 103, changePercent: 0 }])
  assert.deepEqual(rows.map(r => [r.exchange_id, r.market_type, r.price, r.changePercent, r.snapshotPrice, r.pnl]), [
    ['gate', 'spot', 101, 1, false, -3], ['gate', 'swap', 103, 0, false, -3], ['okx', 'spot', 100, null, true, -3]
  ])
  assert.equal(btc.mark, 100)
})

test('no price or change is invented from cost, quantity or P&L', () => {
  const [row] = researchHoldings([{ rows: [{ ...stock, cost: 99 }] }])
  assert.equal(row.price, null)
  assert.equal(row.changePercent, null)
})

test('a cached market change remains paired with its cached price and marked as a snapshot', () => {
  const [row] = researchHoldings([{ rows: [{ ...stock, mark: 100 }] }], '', [
    { ...stock, price: 110, product: 'spot', venue: '', changePercent: 1, stale: true }
  ])
  assert.deepEqual([row.price, row.changePercent, row.snapshotPrice], [110, 1, true])
})
