import assert from 'node:assert/strict'
import test from 'node:test'
import { formatTradeWinRate, formatVisibleWeights } from '../../src/views/backtest-center/portfolioResultFormatters.js'

test('win rate distinguishes missing observations from completed losses', () => {
  assert.equal(formatTradeWinRate(0, 0), '-')
  assert.equal(formatTradeWinRate(null, 3), '-')
  assert.equal(formatTradeWinRate(0, 2), '0.00%')
  assert.equal(formatTradeWinRate(200 / 3, 3), '66.67%')
})

const formatRate = value => `${(Number(value) * 100).toFixed(2)}%`

test('rebalance weights omit values that render as zero', () => {
  const result = formatVisibleWeights({
    'USStock:AAPL': 0,
    'USStock:MSFT': 0.000049,
    'USStock:AMD': 0.0949,
    'Crypto:BTC/USDT@okx:swap': -0.125
  }, formatRate)

  assert.equal(result, 'BTC/USDT -12.50% · AMD 9.49%')
})

test('rebalance weights reject invalid values and use a compact empty state', () => {
  assert.equal(formatVisibleWeights({ AAPL: Number.NaN, MSFT: 0 }, formatRate), '-')
  assert.equal(formatVisibleWeights(null, formatRate), '-')
})
