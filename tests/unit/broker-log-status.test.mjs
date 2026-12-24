import assert from 'node:assert/strict'
import test from 'node:test'
import { translateStrategyRuntimeMessage } from '../../src/utils/strategyLogs.js'
import messages from '../../src/locales/lang/strategy-live-risk.js'

test('submission acknowledgments are not broker rejections, including legacy logs', () => {
  for (const broker of ['Alpaca', 'IBKR', 'forthright', 'tiger', 'webull', 'futu']) {
    const raw = `${broker} order submitted: open_long 00780.HK status=submitted, awaiting fill`
    for (const locale of Object.keys(messages)) {
      const key = 'trading-assistant.logs.message.brokerOrderSubmitted'
      assert.ok(messages[locale][key], locale)
      const rendered = translateStrategyRuntimeMessage(raw, (key, params = {}) => {
        let result = messages[locale][key] || key
        for (const [name, value] of Object.entries(params)) result = result.replaceAll(`{${name}}`, value)
        return result
      }, { category: 'exchange_rejected', exchange: 'alpaca' })
      assert.ok(rendered.includes('00780.HK'))
      assert.ok(rendered.includes('submitted'))
      assert.ok(!rendered.includes('alpaca'))
    }
    assert.equal(translateStrategyRuntimeMessage(raw, key => key), raw)
    const sent = `${broker} order sent: id=1`
    assert.equal(translateStrategyRuntimeMessage(sent, key => key), sent)
  }
})

test('actual broker failures still show the broker and size category', () => {
  for (const broker of ['forthright', 'tiger', 'webull', 'alpaca', 'ibkr', 'futu']) {
    const raw = `${broker} order exception (00941.HK open_long): brokerAccounts.forthright.belowBoardLot`
    const rendered = translateStrategyRuntimeMessage(raw, (key, params = {}) => `${key}:${JSON.stringify(params)}`)
    assert.match(rendered, /exchangeError.order_size/)
    assert.ok(rendered.includes(`"exchange":"${broker}"`))
  }
})
