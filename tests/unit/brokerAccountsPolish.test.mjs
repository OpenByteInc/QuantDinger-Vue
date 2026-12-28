import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

test('broker accounts use the compact workspace polish layer', () => {
  const page = read('src/views/broker-accounts/index.vue')
  const polish = read('src/views/broker-accounts/broker-accounts-polish.less')

  assert.match(page, /@import '\.\/broker-accounts-polish\.less'/)
  assert.match(page, /\$router.push\('\/portfolio'\)/)
  assert.doesNotMatch(page, /connectedCount > 0/)
  assert.match(page, /selectRequestedAccount\(\)/)
  assert.match(polish, /--ba-radius-sm: 6px;/)
  assert.match(polish, /--ba-radius-md: var\(--qd-radius-sm\);/)
  assert.match(polish, /--ba-radius-lg: var\(--qd-radius\);/)
  assert.match(polish, /\.ba-workbench \{[\s\S]*?grid-template-columns: 284px minmax\(0, 1fr\);[\s\S]*?box-shadow: none;/)
  assert.match(polish, /\.ba-provider-row,[\s\S]*?min-height: 50px;/)
  assert.match(polish, /\.ba-provider-row[\s\S]*?&\.active[\s\S]*?box-shadow: inset 2px 0 0/)
  assert.match(polish, /\.crypto-grid \{[\s\S]*?minmax\(320px, 420px\)/)
  assert.match(polish, /\.crypto-item \{[\s\S]*?border-radius: var\(--ba-radius-lg\);[\s\S]*?box-shadow: none;/)
  assert.match(polish, /\.account-grid \{[\s\S]*?minmax\(~"min\(100%, 220px\)", 1fr\)/)
  assert.match(polish, /\.metric-card \{[\s\S]*?min-height: 92px;[\s\S]*?border-radius: var\(--ba-radius-md\)/)
  assert.match(polish, /\.ant-table-tbody > tr > td \{[\s\S]*?height: 44px;[\s\S]*?padding: 7px 9px;/)
})

test('dark broker pagers cover numbers, navigation, the page size dropdown and focus in all account tables', () => {
  const styles = read('src/views/broker-accounts/broker-pagination.less')
  for (const table of ['BrokerPositionsTable', 'BrokerOrdersTable', 'CryptoExchangeAccountsCard']) {
    assert.ok(read(`src/views/broker-accounts/components/${table}.vue`).includes('src="../broker-pagination.less"'))
  }
  for (const selector of ['.bp-table-wrapper.theme-dark', '.exchange-account-snapshot-modal--dark',
    '.ant-pagination-item a', '.ant-pagination-item-active', '.ant-pagination-item-link',
    '.ant-pagination-disabled', '.ant-select-selection', '.ant-select-arrow',
    '.ant-select-dropdown-menu-item', '.ant-pagination-simple-pager input', ':focus-visible']) {
    assert.ok(styles.includes(selector), selector)
  }
  assert.match(styles, /color: var\(--page-text\)/)
  assert.match(styles, /background: var\(--page-surface\)/)
})

test('dark account workspace uses neutral backgrounds for the page, rail, detail and selection', () => {
  const polish = read('src/views/broker-accounts/broker-accounts-polish.less')
  const tokens = read('src/styles/workspace-system.less').split('body.realdark {')[1].split('}')[0]
  for (const [name, token, hex] of [
    ['page', 'page', '#0d0d0d'],
    ['surface-muted', 'surface-subtle', '#222'],
    ['surface', 'surface', '#191919'],
    ['surface-hover', 'selected', '#292929']
  ]) {
    assert.ok(polish.includes('--ba-' + name + ': var(--qd-' + token + ');'))
    assert.ok(tokens.includes('--qd-' + token + ': ' + hex + ';'))
  }
})
