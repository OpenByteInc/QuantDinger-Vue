import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

const view = read('src/views/strategy-ide/index.vue')

test('reactivating the cached strategy tab reopens the pending indicator conversion', () => {
  const activated = view.match(/activated \(\) \{[\s\S]*?\n {2}\},/)
  assert.ok(activated, 'strategy IDE should declare an activated hook')
  assert.match(activated[0], /applyIndicatorConvertRouteOnActivate\(\)/)
})

const methods = view.slice(view.indexOf('    isIndicatorConvertRoute ()'), view.indexOf('    hasRouteSourceId ()')) +
  view.slice(view.indexOf('    resetIndicatorConversion ()'), view.indexOf('    marketLabel (market)'))

function deferred () {
  const result = {}
  result.promise = new Promise((resolve, reject) => Object.assign(result, { resolve, reject }))
  return result
}

function editor (load = async () => ({ data: [] }), generate) {
  const storage = new Map()
  const sessionStorage = { getItem: key => storage.get(key), removeItem: key => storage.delete(key) }
  const created = []
  const create = data => {
    created.push(data)
    return { code: 1, data: { id: 'new-script' } }
  }
  const vm = new Function('sessionStorage', 'getIndicatorListForStrategy', 'aiGenerateStrategy', 'createScriptSource',
    'return ({' + methods + '})')(sessionStorage, load, generate, create)
  return Object.assign(vm, {
    storage,
    created,
    sourceState: 'ready',
    indicatorConvertIndicators: [],
    extractScriptMetadataFromCode: () => ({ name: 'Test', description: 'Test' }),
    buildGeneratedMetadata: () => ({}),
    resolveIndicatorConversionContext: () => ({}),
    buildIndicatorConversionPrompt: () => 'convert',
    replaceRouteQuery (query) { this.$route.query = query },
    navigate (id, key = 'qd_indicator_to_strategy_' + id) {
      if (key) storage.set(key, JSON.stringify({ id, name: 'Indicator ' + id, code: 'code-' + id }))
      this.$route = { path: '/strategy-ide', query: { convert_key: key, source_indicator_id: id } }
      return this.applyIndicatorConvertRouteOnActivate()
    }
  })
}

test('activation and the route watcher share one request, then a fresh request resets the form', async () => {
  let loads = 0
  const vm = editor(async () => { loads++; return { data: [] } })
  await Promise.all([vm.navigate('1'), vm.applyIndicatorConvertRouteOnActivate()])
  assert.equal(loads, 1)
  assert.equal(vm.showIndicatorConvertModal, true)
  vm.indicatorConvertInstruction = 'Only for the first indicator'
  vm.indicatorConvertUsage = { cost: 1 }
  vm.indicatorConvertError = 'Previous error'
  await vm.applyIndicatorConvertRouteOnActivate()
  assert.equal(vm.indicatorConvertInstruction, 'Only for the first indicator')
  vm.closeIndicatorConvertModal()
  await vm.navigate('2')
  assert.equal(vm.indicatorConvertContext.code, 'code-2')
  assert.equal(vm.indicatorConvertInstruction, '')
  assert.equal(vm.indicatorConvertUsage, null)
  assert.equal(vm.indicatorConvertError, '')
})

test('a delayed options response cannot replace the latest selection or option list', async () => {
  const first = deferred()
  let calls = 0
  const vm = editor(() => ++calls === 1 ? first.promise : { data: [] })
  const pending = vm.navigate('1')
  await vm.navigate('2')
  first.resolve({ data: [{ id: '1', name: 'Old' }] })
  await pending
  assert.equal(vm.selectedIndicatorConvertId, '2')
  assert.deepEqual(vm.indicatorConvertIndicators.map(item => item.indicatorId), ['2'])
})

test('closing while options load keeps the dialog closed and discards the response', async () => {
  const first = deferred()
  const vm = editor(() => first.promise)
  const pending = vm.navigate('1')
  assert.equal(vm.showIndicatorConvertModal, true)
  assert.equal(vm.indicatorConvertIndicatorLoading, true)
  vm.closeIndicatorConvertModal()
  first.resolve({ data: [{ id: '1', name: 'Late' }] })
  await pending
  assert.equal(vm.showIndicatorConvertModal, false)
  assert.equal(vm.indicatorConvertContext, null)
  assert.deepEqual(vm.indicatorConvertIndicators, [])
})

test('a conversion cannot read or delete unrelated session data', async () => {
  const vm = editor()
  await vm.navigate('7', 'other_feature')
  assert.equal(vm.indicatorConvertContext, null)
  vm.closeIndicatorConvertModal()
  assert.ok(vm.storage.has('other_feature'))
})

test('a cached editor ignores other pages and can reopen the same ID after closing', async () => {
  const vm = editor(async () => ({ data: [{ id: '3', name: 'Saved' }] }))
  await vm.navigate('3', '')
  vm.closeIndicatorConvertModal()
  vm.$route = { path: '/indicator-ide', query: { indicator_id: '3' } }
  await vm.applyIndicatorConvertRouteOnActivate()
  assert.equal(vm.showIndicatorConvertModal, false)
  await vm.navigate('3', '')
  assert.equal(vm.showIndicatorConvertModal, true)
  assert.equal(vm.selectedIndicatorConvertId, '3')
})

test('leaving the route while loading cannot reopen a stale dialog', async () => {
  const first = deferred()
  const vm = editor(() => first.promise)
  const pending = vm.navigate('1')
  vm.$route = { path: '/indicator-ide', query: {} }
  await vm.applyIndicatorConvertRouteOnActivate()
  first.reject(new Error('late failure'))
  await pending
  assert.equal(vm.showIndicatorConvertModal, false)
  assert.equal(vm.indicatorConvertIndicatorLoading, false)
  assert.equal(vm.indicatorConvertError, '')
})

test('a late AI completion cannot create a source or update a newer conversion', async () => {
  const first = deferred()
  const vm = editor(undefined, () => first.promise)
  await vm.navigate('1')
  const pending = vm.confirmIndicatorToStrategy()
  await vm.navigate('2')
  first.resolve({ code: 'strategy', ai_usage: { cost: 1 } })
  await pending
  assert.equal(vm.created.length, 0)
  assert.equal(vm.selectedIndicatorConvertId, '2')
  assert.equal(vm.indicatorConvertUsage, null)
  assert.equal(vm.indicatorConvertLoading, false)
})

test('confirming twice creates one source and releases the completed conversion', async () => {
  const vm = editor(undefined, async () => ({ code: 'strategy' }))
  Object.assign(vm, {
    loadSources: async () => true,
    getScriptSourceId: source => source.id,
    openSource: async id => { vm.opened = id },
    writeRouteSource: id => { vm.routeId = id },
    $message: { success () {} },
    text: {}
  })
  await vm.navigate('1')
  await Promise.all([vm.confirmIndicatorToStrategy(), vm.confirmIndicatorToStrategy()])
  assert.equal(vm.created.length, 1)
  assert.equal(vm.opened, 'new-script')
  assert.equal(vm.routeId, 'new-script')
  assert.equal(vm.showIndicatorConvertModal, false)
  assert.equal(vm.indicatorConvertLoading, false)
  assert.equal(vm.storage.size, 0)
})
