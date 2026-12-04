import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
import Vue from 'vue'
import compiler from 'vue-template-compiler'
import * as execution from '../../src/utils/tradeExecution.js'
import messages from '../../src/locales/lang/strategy-trade-records.js'

const source = readFileSync(new URL('../../src/views/strategy-center/components/TradingRecords.vue', import.meta.url), 'utf8')
const script = source.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/^import .*$/gm, '').replace('export default', 'globalThis.component =')
const context = vm.createContext({ ...execution })
vm.runInContext(script, context)
const options = context.component
const t = key => messages['zh-CN'][key] || key
const instance = () => new Vue({ ...options, watch: {}, propsData: { strategyId: 1 }, methods: { ...options.methods, $t: t }, ...compiler.compileToFunctions(source.slice(source.indexOf('<template>') + 10, source.indexOf('\n<script>')).replace(/<\/template>\s*$/, '')) })

test('settlement exposes the adjustment and preserves the backend net total', () => {
  const view = instance()
  view.costSummary = { gross_realized_pnl: -110, opening_commission: 2, closing_commission: 3, funding_payment: -5, account_adjustment: 20, net_realized_pnl: -100 }
  const items = view.costSummaryItems
  const adjustment = items.find(item => item.key === 'adjustment')
  assert.equal(adjustment.label, '模拟账户调整')
  assert.equal(adjustment.tone, 'cost-neutral')
  assert.match(adjustment.hint, /不属于交易盈利/)
  assert.equal(items.at(-1).value, view.formatSignedMoney(-100))
  assert.equal(items.find(item => item.key === 'funding').value, view.formatSignedMoney(-5))
  for (const value of [undefined, null, 0, '0', 'invalid']) {
    view.costSummary = { account_adjustment: value }
    assert.equal(view.costSummaryItems.some(item => item.key === 'adjustment'), false)
  }
})

test('adjustment cells do not render execution prices, fees or exchange PnL', () => {
  const view = instance()
  const row = { id: 1, type: 'bad_debt', symbol: '', price: 0, amount: 0, commission: 0, net_pnl: 20, profit_gross: 20, close_reason: 'bad_debt' }
  view.records = [row]
  const tree = view._render()
  const table = tree.children.find(node => node.data?.scopedSlots?.execution)
  assert.ok(table)
  for (const name of ['execution', 'execution_quality', 'commission', 'exchange_pnl']) {
    const nodes = table.data.scopedSlots[name](null, row)
    assert.equal(nodes[0].tag, 'span')
    assert.equal(nodes[0].children[0].text, '—')
  }
  assert.equal(view.getTradeTypeText(row.type), '模拟穿仓余额调整')
  assert.equal(view.formatTradeInstrument(row), '—')
  assert.equal(view.getTradeActionDescription({ type: 'close_long', close_reason: 'liquidation' }), '强制平仓')
  assert.equal(view.isAccountAdjustment({ type: 'close_long' }), false)
})

test('all desktop locales translate adjustment and liquidation descriptions', () => {
  for (const [locale, copy] of Object.entries(messages)) {
    for (const key of ['trading-assistant.costs.accountAdjustment', 'trading-assistant.execution.badDebt', 'trading-assistant.execution.accountAdjustmentHint', 'trading-assistant.tradeReason.liquidation']) {
      assert.ok(copy[key], `${locale}: ${key}`)
      if (locale !== 'en-US') assert.notEqual(copy[key], messages['en-US'][key])
    }
  }
})
