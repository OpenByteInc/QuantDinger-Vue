import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import { positionPagination } from '../../src/utils/brokerAccountDisplay.js'
import workspaceMessages from '../../src/locales/lang/broker-account-workspace.js'
import venueOverrides from '../../src/locales/venue-research-copy-overrides.js'

function options (file, mocks = {}) {
  let script = fs.readFileSync(new URL('../../src/' + file, import.meta.url), 'utf8').match(/<script>([\s\S]*?)<\/script>/)[1]
  const scope = { ...mocks, console, setTimeout, clearTimeout }
  script = script.replace(/^import\s+([\s\S]*?)\s+from\s+['"][^'"]+['"]\s*$/gm, (_, names) => {
    for (const item of names.replace(/[{}]/g, '').split(',')) {
      const name = item.trim().split(/\s+as\s+/).pop()
      if (!(name in scope)) scope[name] = () => ({})
    }
    return ''
  })
  vm.runInNewContext(script.replace('export default', 'result ='), scope)
  return scope.result
}

function page (broker) {
  const component = options('views/broker-accounts/index.vue', {
    broker,
    BROKER_META: Object.fromEntries(Object.keys(broker).map(id => [id, { id }]))
  })
  const state = { ...component.data(), $set: (object, key, value) => { object[key] = value } }
  for (const [name, method] of Object.entries(component.methods)) state[name] = method.bind(state)
  state.isBrokerBlocked = () => false
  return state
}

test('Tiger accepts a PEM block or its Base64 body without changing the selected account mode', () => {
  const component = options('views/broker-accounts/components/forms/TigerConnectForm.vue')
  const state = component.data()
  const sent = []
  state.$emit = (event, payload) => { if (event === 'submit') sent.push(payload) }
  Object.defineProperty(state, 'canSubmit', { get: component.computed.canSubmit })
  Object.assign(state.form, { tigerId: 't', accountId: 'a', privateKey: '  ' })
  component.methods.submit.call(state)
  assert.equal(sent.length, 0)
  for (const privateKey of ['YWJjZA==', ['-----BEGIN', 'PRIVATE KEY-----\nYWJjZA==\n-----END', 'PRIVATE KEY-----'].join(' ')]) {
    state.form.privateKey = ' ' + privateKey + ' '
    component.methods.submit.call(state)
    assert.equal(sent.at(-1).privateKey, privateKey)
    assert.equal(sent.at(-1).environment, 'paper')
  }
  for (const [locale, base] of Object.entries(workspaceMessages)) {
    const messages = { ...base, ...venueOverrides[locale] }
    assert.match(messages['brokerAccounts.tiger.privateKeyPh'], /PEM.*Base64/, locale)
    assert.match(messages['brokerAccounts.tiger.privateKeyHint'], /PKCS#1.*PKCS#8/, locale)
    assert.match(messages['brokerAccounts.tiger.invalidPrivateKey'], /Base64/, locale)
  }
})

test('account status requests carry the selected credential and ignore late responses', async () => {
  const calls = []
  let resolveFirst
  const state = page({ alpaca: {
    accounts: async () => ({ data: [{ id: 11 }, { id: 22 }] }),
    status: params => {
      calls.push(params.credential_id)
      if (params.credential_id === 11) return new Promise(resolve => { resolveFirst = resolve })
      return Promise.resolve({ data: { connected: true, account_id: 'account-B' } })
    }
  } })
  state.brokerCredentialIds.alpaca = 11
  const first = state.loadOne('alpaca')
  await new Promise(resolve => setImmediate(resolve))
  state.brokerCredentialIds.alpaca = 22
  await state.loadOne('alpaca')
  resolveFirst({ data: { connected: true, account_id: 'account-A' } })
  await first
  assert.deepEqual(calls, [11, 22])
  assert.equal(state.connectionMap.alpaca.accountId, 'account-B')
})

test('Forthright defaults to securities without overriding a selected futures account', async () => {
  const accounts = [
    { id: 1178, account_type: 'futures' },
    { id: 1177, account_type: 'securities' },
    { id: 1179, account_type: 'securities' }
  ]
  const calls = []
  const state = page({ forthright: {
    accounts: async () => ({ data: { data: accounts } }),
    status: async params => {
      calls.push(params.credential_id)
      return { data: { connected: true } }
    }
  } })
  await state.loadOne('forthright')
  assert.equal(state.brokerCredentialIds.forthright, 1177)
  assert.deepEqual(Array.from(state.brokerAccounts.forthright, row => row.id), [1177, 1179, 1178])
  assert.deepEqual(accounts.map(row => row.id), [1178, 1177, 1179])
  state.brokerCredentialIds.forthright = 1178
  await state.loadOne('forthright')
  assert.equal(state.brokerCredentialIds.forthright, 1178)
  state.brokerCredentialIds.forthright = 9999
  await state.loadOne('forthright')
  assert.deepEqual(calls, [1177, 1178, 1177])
})

test('account defaults support futures-only, empty and other broker lists', async () => {
  for (const [id, accounts, expected] of [
    ['forthright', [{ id: 1178, account_type: 'futures' }], 1178],
    ['forthright', [], null],
    ['alpaca', [{ id: 22 }, { id: 11 }], 22],
    ['tiger', [{ id: 22, account_type: 'futures' }, { id: 11, account_type: 'securities' }], 22]
  ]) {
    const state = page({ [id]: {
      accounts: async () => ({ data: accounts }),
      status: async () => ({ data: { connected: false } })
    } })
    await state.loadOne(id)
    assert.equal(state.brokerCredentialIds[id], expected)
    assert.deepEqual(Array.from(state.brokerAccounts[id], row => row.id), accounts.map(row => row.id))
  }
})

test('quick trade balance uses selected credential and discards stale account data', async () => {
  let finish
  const calls = []
  const component = options('components/QuickTradePanel/QuickTradePanel.vue', { broker: { alpaca: {
    account: params => {
      calls.push(params.credential_id)
      return new Promise(resolve => { finish = resolve })
    }
  } } })
  const state = { selectedCredentialId: 11, isStockMarket: true, balance: { total: 0 }, apiPayload: res => res.data }
  const pending = component.methods.loadBalance.call(state)
  state.selectedCredentialId = 22
  finish({ data: { equity: 10000, buying_power: 20000 } })
  await pending
  assert.deepEqual(calls, [11])
  assert.equal(state.balance.total, 0)
})

test('account overview shows true zero and unknown counts separately', () => {
  const component = options('views/broker-accounts/components/BrokerAccountCard.vue')
  const metrics = info => component.computed.metrics.call({ info, brokerId: 'alpaca', $t: key => key })
  assert.equal(metrics({ position_count: 0 }).find(item => item.key === 'positions').value, '0')
  assert.equal(metrics({ position_count: null }).find(item => item.key === 'positions').value, '--')
  assert.equal(metrics({ recent_filled_order_count: 0 }).find(item => item.key === 'fills').value, '0')
})


test('credential submission clears the retained form but preserves the in-flight payload', () => {
  const component = options('views/broker-accounts/components/BrokerPanel.vue')
  const form = { name: 'Account', privateKey: 'private-marker', tradePassword: 'password-marker', appSecret: 'app-marker' }
  let sent
  const state = { $refs: { connectForm: { form } }, $emit: (event, payload) => { sent = payload } }
  state.clearConnectionSecrets = component.methods.clearConnectionSecrets.bind(state)
  component.methods.submitConnection.call(state, { ...form })
  assert.equal(form.privateKey, '')
  assert.equal(form.tradePassword, '')
  assert.equal(form.appSecret, '')
  assert.equal(form.name, 'Account')
  assert.equal(sent.privateKey, 'private-marker')
  form.privateKey = 'later-marker'
  component.deactivated.call(state)
  assert.equal(form.privateKey, '')
})

function snapshotCard (getAccountSnapshot) {
  const component = options('views/broker-accounts/components/CryptoExchangeAccountsCard.vue', { getAccountSnapshot })
  const notices = []
  const state = {
    ...component.data(), notices, $te: () => false, $t: key => key,
    $message: { error: msg => notices.push(msg), warning: msg => notices.push(msg) }
  }
  for (const [name, method] of Object.entries(component.methods)) state[name] = method.bind(state)
  Object.defineProperty(state, 'spotOrderRows', { get: component.computed.spotOrderRows.bind(state) })
  return state
}

test('broker positions keep the full count, paginate longer lists and distinguish failures from zero', async () => {
  const positions = Array.from({ length: 31 }, (_, i) => ({ symbol: 'S' + i }))
  const replies = [{ data: { positions } }, { data: null }, { success: false, data: [] }, { data: [] }]
  const broker = { forthright: { positions: async params => {
    assert.equal(params.credential_id, 18)
    return replies.shift()
  } } }
  const component = options('views/broker-accounts/components/BrokerPositionsTable.vue', { broker, positionPagination })
  const table = { ...component.data(), brokerId: 'forthright', credentialId: 18 }
  const load = component.methods.load.bind(table)
  const pagination = component.computed.pagination.bind(table)
  await load()
  assert.equal(table.rows.length, 31)
  assert.equal(pagination().defaultPageSize, 10)
  assert.deepEqual(pagination().pageSizeOptions, ['10', '20', '50'])
  assert.equal(pagination().showSizeChanger, true)
  table.compact = true
  assert.equal(pagination().simple, true)
  await load(true)
  assert.equal(table.loadFailed, true)
  await load()
  assert.equal(table.loadFailed, true)
  await load()
  assert.equal(table.loadFailed, false)
  assert.equal(table.rows.length, 0)
  assert.equal(pagination(), false)
  assert.equal(positionPagination(10), false)
  assert.equal(positionPagination(11).defaultPageSize, 10)
})

test('broker order failures are distinct from a confirmed empty list and recover on refresh', async () => {
  const replies = [
    new Error('timeout'),
    { success: true, data: [] },
    { success: false, data: [] },
    { success: true, data: { orders: [{ id: 'recent' }] } },
    { success: true, data: null }
  ]
  const broker = { forthright: { orders: async params => {
    assert.equal(params.credential_id, 18)
    const reply = replies.shift()
    if (reply instanceof Error) throw reply
    return reply
  } } }
  const component = options('views/broker-accounts/components/BrokerOrdersTable.vue', { broker })
  const table = { ...component.data(), brokerId: 'forthright', credentialId: 18 }
  const load = component.methods.load.bind(table)
  await load()
  assert.equal(table.loadFailed, true)
  assert.equal(table.loading, false)
  await load()
  assert.equal(table.loadFailed, false)
  assert.equal(table.rows.length, 0)
  await load()
  assert.equal(table.loadFailed, true)
  await load()
  assert.equal(table.loadFailed, false)
  assert.equal(table.rows[0].id, 'recent')
  await load(true)
  assert.equal(table.loadFailed, true)
})

const snapshotWith = symbol => ({ code: 1, data: { swap_positions: [{ symbol }], spot_positions: [], open_orders: [] } })

test('a delayed account response cannot replace the newer snapshot or finish its spinner', async () => {
  const replies = []
  const card = snapshotCard(() => new Promise(resolve => replies.push(resolve)))
  const old = card.openSnapshotModal({ id: 1 })
  const next = card.openSnapshotModal({ id: 2 })
  replies[0](snapshotWith('OLD'))
  await old
  assert.equal(card.snapshotLoading, true)
  assert.equal(card.swapRows.length, 0)
  replies[1](snapshotWith('NEW'))
  await next
  assert.equal(card.swapRows[0].symbol, 'NEW')
  assert.equal(card.snapshotLoading, false)
})

test('same-account retry and closing the snapshot ignore stale errors', async () => {
  const rejectors = []
  const card = snapshotCard(() => new Promise((resolve, reject) => rejectors.push(reject)))
  const first = card.openSnapshotModal({ id: 1 })
  const second = card.openSnapshotModal({ id: 1 })
  rejectors[0](new Error())
  await first
  assert.equal(card.notices.length, 0)
  card.closeSnapshotModal()
  rejectors[1](new Error())
  await second
  assert.equal(card.notices.length, 0)
  assert.equal(card.snapshotModalVisible, false)
})

test('missing snapshot fields never mean a successfully read empty account', async () => {
  for (const response of [null, { code: 0, data: snapshotWith('X').data }, { code: 1, data: {} }]) {
    const card = snapshotCard(async () => response)
    await card.openSnapshotModal({ id: 1 })
    assert.equal(card.snapshotScopeFailed('spotPositions'), true)
    assert.equal(card.snapshotScopeFailed('swapOrders'), true)
  }
  const valid = snapshotWith('X')
  valid.data.warnings = ['brokerAccounts.snapshotSpotOrdersFailed']
  const card = snapshotCard(async () => valid)
  await card.openSnapshotModal({ id: 1 })
  assert.equal(card.snapshotScopeFailed('spotPositions'), false)
  assert.equal(card.snapshotScopeFailed('spotOrders'), true)
  assert.equal(card.swapRows.length, 1)
})

test('hedged positions, same-id instruments and small amounts remain distinct', () => {
  const card = snapshotCard()
  const positions = card.mapPositionRows(['long', 'short'].map(side => ({ inst_id: 'A', side, size: '0.00000013' })))
  assert.notEqual(positions[0].rowKey, positions[1].rowKey)
  assert.equal(Number(positions[0].sizeLabel), 0.00000013)
  const orders = card.mapOrderRows(['A', 'B'].map(symbol => ({ symbol, exchange_order_id: '8', amount: '0.00000003', price: '0.00000021' })))
  assert.notEqual(orders[0].rowKey, orders[1].rowKey)
  assert.equal(Number(orders[0].amountLabel), 0.00000003)
  assert.equal(orders[0].priceLabel, '$0.00000021')
  assert.equal(orders[0].filledLabel, '--')
  const mixed = card.mapOrderRows([{ symbol: 'A', exchange_order_id: '1' }, { symbol: 'A' }])
  assert.notEqual(mixed[0].rowKey, mixed[1].rowKey)
})
