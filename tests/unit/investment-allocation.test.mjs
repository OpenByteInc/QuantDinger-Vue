import test from 'node:test'
import assert from 'node:assert/strict'
import { allocationPercent, portfolioAllocation } from '../../src/components/run-tools/portfolioAllocation.mjs'

test('net equity includes cash while position weights exclude it on both position shapes', () => {
  const rows = [[1.526148002, 589.85], [2.012089078, 447.8], [3.786623751, 211.42],
    [2.93159812, 274.28], [0.823485815, 728.92]]
  for (const key of ['size', 'quantity']) {
    const holdings = rows.map(([size, price]) => ({ [key]: String(size), current_price: price }))
    const result = portfolioAllocation(10005.78, holdings)
    assert.equal(result.marketValue.toFixed(2), '4006.11')
    assert.equal(result.cash.toFixed(2), '5999.67')
    assert.equal(allocationPercent(result.cash, result.nav), '59.96%')
    const brk = rows[0][0] * rows[0][1]
    assert.equal(allocationPercent(brk, result.nav), '9.00%')
    assert.equal(allocationPercent(brk, result.marketValue), '22.47%')
  }
})

test('missing quotes or equity are unknown, zero positions are all cash and deficits retain their sign', () => {
  assert.equal(portfolioAllocation(10, [{ size: 1, current_price: 0, entry_price: 7 }]), null)
  for (const n of [null, 0, NaN, Infinity, -1]) assert.equal(portfolioAllocation(n, []), null)
  assert.equal(portfolioAllocation(100, []).cash, 100)
  assert.equal(allocationPercent(0, 0), '—')
  assert.equal(allocationPercent(0, 100), '0.00%')
  assert.equal(portfolioAllocation(100, [{ size: 1, current_price: 102 }]).cash, -2)
})
