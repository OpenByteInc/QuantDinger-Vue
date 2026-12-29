import assert from 'node:assert/strict'
import test from 'node:test'
import { parseFlag, savedLeverage } from '../../src/utils/flags.js'

test('serialized flags preserve explicit choices regardless of defaults', () => {
  for (const value of [' Off ', 'FALSE', 'no', '0', 0, false]) {
    assert.equal(parseFlag(value, true), false)
    assert.equal(savedLeverage(value, 8), 1)
  }
  for (const value of [' On ', 'TRUE', 'yes', '1', 1, true]) {
    assert.equal(parseFlag(value), true)
    assert.equal(savedLeverage(value, '3'), 3)
  }
  for (const value of [[], ['true'], {}, '', null, 2, 'invalid']) {
    assert.equal(parseFlag(value), false)
    assert.equal(parseFlag(value, true), true)
    assert.equal(savedLeverage(value, 8), 1)
  }
})

test('older records without a flag retain only valid saved multipliers', () => {
  assert.equal(savedLeverage(undefined, 5), 5)
  assert.equal(savedLeverage(undefined, undefined), 1)
  assert.equal(savedLeverage(true, 'invalid'), 1)
  assert.equal(savedLeverage(true, Infinity), 1)
})
