import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { sectionPage } from '../../src/views/asset-overview/pagination.mjs'

test('pages preserve all positions, category counts and full exposure totals across boundaries', () => {
  const grouped = [22, 7, 11, 5, 5].map((n, i) => ({
    type: i, value: 100 + i, rows: Array.from({ length: n }, (_, j) => i + '-' + j)
  }))
  for (const size of [10, 20]) {
    const pages = Array.from({ length: Math.ceil(50 / size) }, (_, i) => sectionPage(grouped, i * size, size))
    assert.deepEqual(pages.flat().flatMap(s => s.rows), grouped.flatMap(s => s.rows))
    for (const s of pages.flat()) {
      assert.equal(s.totalRows, grouped[s.type].rows.length)
      assert.equal(s.value, grouped[s.type].value)
    }
    assert.deepEqual(sectionPage(grouped, 50, size), [])
  }
})

test('journal paging retains the last good page on failure, retries and navigates back', async () => {
  const src = readFileSync(new URL('../../src/views/asset-overview/PagedRows.vue', import.meta.url), 'utf8')
  const requests = []
  const options = new Function('queryJournal', 'return ' + src.split('export default ')[1].split('</script>')[0])(async (scope, cursor) => {
    requests.push([scope, cursor])
    if (requests.length === 2) throw new Error('offline')
    return { code: 1, data: { events: [cursor ? 2 : 1], nextCursor: cursor ? null : '9007199254740995' } }
  })
  const vm = { ...options.data(), ...options.methods, scope: 'paper', remote: true, reveal () {} }
  await vm.load(1)
  await vm.turn(2)
  assert.equal(vm.failed, true)
  assert.deepEqual(vm.events, [1])
  assert.equal(vm.current, 1)
  await vm.load(vm.requested)
  assert.deepEqual(vm.events, [2])
  assert.equal(vm.failed, false)
  assert.equal(options.computed.hasNext.call({ ...vm, page: 2 }), false)
  await vm.turn(1)
  assert.deepEqual(requests, [['paper', null], ['paper', '9007199254740995'], ['paper', '9007199254740995'], ['paper', null]])
})
