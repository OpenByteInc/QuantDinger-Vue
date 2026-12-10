import test from 'node:test'
import assert from 'node:assert/strict'
import { numberCells } from '../../src/utils/rollingNumber.mjs'

test('only changed digits roll, with the direction of the full price including carries', () => {
  const cells = numberCells('47,530.30', '47,529.90', 47530.3, 47529.9)
  assert.deepEqual(cells.filter(cell => cell.direction).map(cell => [cell.previous, cell.character, cell.direction]), [
    ['2', '3', 1], ['9', '0', 1], ['9', '3', 1]
  ])
  assert.equal(cells[2].direction, 0)
  assert.equal(cells[6].direction, 0)
  assert.ok(numberCells('47,529.90', '47,530.30', 47529.9, 47530.3).filter(cell => cell.direction).every(cell => cell.direction === -1))
})

test('initial, missing, invalid and different-context values settle immediately', () => {
  for (const args of [
    ['47.30', '', 47.3, null],
    ['—', '47.30', null, 47.3],
    ['47.30', '—', 47.3, NaN],
    ['47.30', '48.30', 47.3, 48.3, false]
  ]) assert.ok(numberCells(...args).every(cell => !cell.direction))
})

test('precision and grouping changes preserve the exact formatted value without mismatched columns', () => {
  for (const [text, previous, value, previousValue] of [
    ['1,000.00', '999.99', 1000, 999.99],
    ['0.000012', '0.00001', .000012, .00001],
    ['-0.01%', '+0.01%', -.01, .01]
  ]) {
    const cells = numberCells(text, previous, value, previousValue)
    assert.equal(cells.map(cell => cell.character).join(''), text)
    assert.ok(cells.every(cell => !cell.direction))
  }
})

test('rapid updates always expose the latest exact value without queued intermediate prices', () => {
  let previous = '47,530.30', previousValue = 47530.3
  for (const value of [47530.32, 47530.29, 47531.05, 47531.01]) {
    const text = value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    const cells = numberCells(text, previous, value, previousValue)
    assert.equal(cells.map(cell => cell.character).join(''), text)
    previous = text
    previousValue = value
  }
})
