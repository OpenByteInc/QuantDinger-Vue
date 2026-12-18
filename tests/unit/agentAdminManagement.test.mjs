import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import compiler from 'vue-template-compiler'
import messages from '../../src/locales/agent-management-overrides.js'

const source = fs.readFileSync(new URL('../../src/views/agent-tokens/index.vue', import.meta.url), 'utf8')

function harness (api = {}) {
  const calls = []
  const errors = []
  const listing = kind => async params => {
    calls.push([kind, { ...params }])
    return { data: [{ id: 3, username: 'bob', user_id: 8 }], pagination: { total: 45 } }
  }
  const context = { mapState: () => ({}), listAgentTokens: listing('tokens'), listAgentAudit: listing('audit'), ...api }
  const script = source.match(/<script>([\s\S]*?)<\/script>/)[1]
    .replace(/import[\s\S]*?from ['"][^'"]+['"]/g, '').replace('export default', 'var component =')
  vm.runInNewContext(script, context)
  const component = context.component
  const instance = { $t: key => messages['en-US'][key] || key, $message: { error: text => errors.push(text) } }
  for (const [key, value] of Object.entries(component.methods)) instance[key] = value.bind(instance)
  Object.assign(instance, component.data.call(instance))
  return { instance, calls, errors, component }
}

test('agent filters belong inside the tab pane above the list', () => {
  const { ast, errors } = compiler.compile(compiler.parseComponent(source).template.content)
  assert.deepEqual(errors, [])
  const tabs = ast.children.find(node => node.tag === 'a-tabs')
  const pane = tabs.children.find(node => node.tag === 'a-tab-pane')
  const children = pane.children.filter(node => node.type === 1)
  assert.equal(children[0].attrsMap.class, 'admin-filters')
  assert.equal(children[1].tag, 'a-card')
})

test('neutral tags use the component default without a custom background color', () => {
  const { instance } = harness()
  assert.equal(instance.tokenStatusTagColor('expired'), undefined)
  assert.equal(instance.scopeColor('unknown'), undefined)
  assert.equal(instance.statusColor(null), undefined)
})

test('admin lists use server pagination and identify the owner on both tabs', async () => {
  const { instance, calls, component } = harness()
  await instance.loadTokens()
  await instance.onTokensChange({ current: 2, pageSize: 20 })
  await instance.onAuditChange({ current: 3, pageSize: 20 })
  assert.deepEqual(calls.map(c => [c[0], c[1].page]), [['tokens', 1], ['tokens', 2], ['audit', 3]])
  assert.equal(instance.tokenPagination.total, 45)
  assert.equal(instance.auditPagination.total, 45)
  for (const name of ['tokenColumns', 'auditColumns']) {
    const owner = component.computed[name].call(instance).find(column => column.dataIndex === 'username')
    assert.equal(owner.title, 'Owner')
  }
})

test('search resets both pages, applies to the selected tab and clearing removes the filter', async () => {
  const { instance, calls } = harness()
  instance.tokenPagination.current = 4
  instance.auditPagination.current = 5
  instance.activeTab = 'audit'
  instance.search = ' bob '
  await instance.applySearch()
  assert.equal(instance.tokenPagination.current, 1)
  assert.equal(instance.auditPagination.current, 1)
  assert.deepEqual(calls[0], ['audit', { page: 1, page_size: 20, search: 'bob' }])
  instance.activeTab = 'tokens'
  await instance.loadTokens()
  assert.equal(calls[1][1].search, 'bob')
  instance.search = ''
  await instance.onSearchChange({ target: { value: '' } })
  assert.equal(calls[2][1].search, '')
})

test('changing page size starts at page one', async () => {
  const { instance, calls } = harness()
  await instance.onTokensChange({ current: 4, pageSize: 50 })
  await instance.onAuditChange({ current: 3, pageSize: 100 })
  assert.deepEqual(calls.map(c => c[1]), [{ page: 1, page_size: 50, search: '' }, { page: 1, page_size: 100, search: '' }])
})

test('combined filters apply before pagination and tab-specific filters stay on their tab', async () => {
  const { instance, calls } = harness()
  Object.assign(instance.filters, { scope: 'B', status: 'active', paper_only: 'false', method: 'POST', result: '429' })
  instance.search = 'alice'
  instance.tokenPagination.current = 4
  await instance.applySearch()
  assert.deepEqual(calls[0], ['tokens', { page: 1, page_size: 20, search: 'alice', scope: 'B', status: 'active', paper_only: 'false' }])
  await instance.onTokensChange({ current: 2, pageSize: 20 })
  assert.equal(calls[1][1].scope, 'B')
  instance.activeTab = 'audit'
  await instance.loadAudit()
  assert.deepEqual(calls[2], ['audit', { page: 1, page_size: 20, search: 'alice', scope: 'B', method: 'POST', result: '429' }])
  await instance.resetFilters()
  assert.deepEqual(calls[3], ['audit', { page: 1, page_size: 20, search: '' }])
  instance.activeTab = 'tokens'
  await instance.loadTokens()
  assert.deepEqual(calls[4], ['tokens', { page: 1, page_size: 20, search: '' }])
})

test('type filters ignore stale responses when the selection changes', async () => {
  const pending = []
  const { instance } = harness({ listAgentAudit: () => new Promise(resolve => pending.push(resolve)) })
  instance.activeTab = 'audit'
  instance.filters.scope = 'R'
  const previous = instance.applySearch()
  instance.filters.scope = 'T'
  const current = instance.applySearch()
  pending[1]({ data: [{ scope_class: 'T' }], pagination: { total: 1 } })
  await current
  pending[0]({ data: [{ scope_class: 'R' }], pagination: { total: 8 } })
  await previous
  assert.equal(instance.audit[0].scope_class, 'T')
  assert.equal(instance.auditPagination.total, 1)
})

for (const kind of ['tokens', 'audit']) {
  const apiName = kind === 'tokens' ? 'listAgentTokens' : 'listAgentAudit'
  const load = kind === 'tokens' ? 'loadTokens' : 'loadAudit'
  const pagination = kind === 'tokens' ? 'tokenPagination' : 'auditPagination'
  const change = kind === 'tokens' ? 'onTokensChange' : 'onAuditChange'

  test(`${kind}: clearing search waits for refresh and reports request failures`, async () => {
    let rejectRequest
    const { instance, errors } = harness({ [apiName]: () => new Promise((resolve, reject) => { rejectRequest = reject }) })
    instance.activeTab = kind
    instance.appliedSearch = 'alice'
    instance[pagination].current = 3
    const refresh = instance.onSearchChange({ target: { value: '' } })
    assert.equal(typeof refresh?.then, 'function')
    assert.equal(instance.appliedSearch, '')
    assert.equal(instance[pagination].current, 1)
    assert.deepEqual(errors, [])
    rejectRequest(new Error('refresh failed'))
    await refresh
    assert.equal(instance[kind].length, 0)
    assert.equal(instance[pagination].total, 0)
    assert.equal(instance[kind === 'tokens' ? 'loadingTokens' : 'loadingAudit'], false)
    assert.equal(errors.length, 1)
  })

  test(`${kind}: a legacy response retains records and paginates locally without claiming platform coverage`, async () => {
    const rows = Array.from({ length: 45 }, (_, id) => ({ id, name: 'legacy' }))
    let requests = 0
    const { instance, component, errors } = harness({ [apiName]: async () => {
      requests++
      return { code: 0, data: rows }
    } })
    instance.activeTab = kind
    await instance[load]()
    assert.equal(instance[kind], rows)
    assert.equal(instance[pagination].total, 45)
    assert.equal(component.computed.legacyList.call(instance), true)
    await instance[change]({ current: 2, pageSize: 20 })
    assert.equal(instance[pagination].current, 2)
    assert.equal(requests, 1)
    assert.deepEqual(errors, [])
  })

  test(`${kind}: empty legacy data loads and refreshing after a backend upgrade restores server pagination`, async () => {
    let response = { code: 0, data: [] }
    const { instance, component, errors } = harness({ [apiName]: async () => response })
    instance.activeTab = kind
    await instance[load]()
    assert.equal(instance[pagination].total, 0)
    assert.equal(component.computed.legacyList.call(instance), true)
    response = { code: 0, data: [{ id: 4, user_id: 8 }], pagination: { total: 71 } }
    await instance[load]()
    assert.equal(instance[pagination].total, 71)
    assert.equal(component.computed.legacyList.call(instance), false)
    assert.deepEqual(errors, [])
  })

  test(`${kind}: business failures and malformed payloads are not treated as empty successful lists`, async () => {
    for (const response of [undefined, { code: 403, message: 'denied', data: [] }, { code: 0, data: {} }]) {
      const { instance, errors } = harness({ [apiName]: async () => response })
      instance[kind] = [{ id: 99 }]
      await instance[load]()
      assert.equal(instance[kind].length, 0)
      assert.equal(instance[pagination].total, 0)
      assert.equal(errors.length, 1)
      assert.doesNotMatch(errors[0], /Cannot read properties/)
    }
  })

  test(`${kind}: a slower previous search cannot overwrite the new user's results`, async () => {
    const pending = []
    const { instance } = harness({ [apiName]: () => new Promise(resolve => pending.push(resolve)) })
    instance.activeTab = kind
    const old = instance[load]()
    instance.search = 'alice'
    const current = instance.applySearch()
    pending[1]({ data: [{ username: 'alice' }], pagination: { total: 1 } })
    await current
    pending[0]({ data: [{ username: 'bob' }], pagination: { total: 100 } })
    await old
    assert.equal(instance[kind][0].username, 'alice')
    assert.equal(instance[pagination].total, 1)
  })

  test(`${kind}: failed requests clear previous results and report failure`, async () => {
    const { instance, errors } = harness({ [apiName]: async () => { throw new Error('denied') } })
    instance[kind] = [{ username: 'previous' }]
    await instance[load]()
    assert.equal(instance[kind].length, 0)
    assert.equal(instance[pagination].total, 0)
    assert.equal(errors.length, 1)
  })
}

test('all supported languages cover the added admin copy and status values', () => {
  const keys = Object.keys(messages['en-US']).sort()
  assert.equal(Object.keys(messages).length, 11)
  for (const [locale, copy] of Object.entries(messages)) {
    assert.deepEqual(Object.keys(copy).sort(), keys, locale)
    assert.ok(keys.every(key => typeof copy[key] === 'string' && copy[key].length > 0), locale)
  }
})
