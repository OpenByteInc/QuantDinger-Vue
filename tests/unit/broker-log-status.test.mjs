import assert from 'node:assert/strict'
import test from 'node:test'
import { translateStrategyRuntimeMessage } from '../../src/utils/strategyLogs.js'
import messages from '../../src/locales/lang/strategy-live-risk.js'

test('quote warnings and fallback events retain their diagnostic details in each locale', () => {
  const detail = 'USStock:META[source=forthright,age=74239s]'
  const cases = [
    ['Live price is stale; scope=execution, unavailable=1/2, max_age=960s; ' + detail, '1/2', '960', detail],
    ['Daily signal skipped 2 order intent(s) without fresh quotes: USStock:META, USStock:V', '2', 'USStock:META, USStock:V'],
    [`Live price is stale; scope=positions, unavailable=4/5, max_age=1800s; portfolio_risk=waiting_for_quotes; daily_signals=per_symbol; ${detail}`, '4/5', '1800', detail],
    [`Daily signal waiting for fresh quotes: 99/99; ${detail}`, '99/99', detail],
    [`Daily signal skipping unavailable quotes: 98/99; ${detail}`, '98/99', detail],
    ['Daily signal evaluated: session=2026-12-30, instruments=99, intents=0, broker=alpaca, priced=1/99, fallback=1', '2026-12-30', 'alpaca', '1/99'],
    ['Live quote fallback active: 4/5; USStock:META[alpaca->yahoo:minute,reason=stale]', '4/5', 'alpaca->yahoo:minute'],
    ['Primary live quote source restored'],
    ['Live price feed recovered'],
    ['Daily signal quote requirements recovered']
  ]
  for (const [locale, strings] of Object.entries(messages)) {
    const translate = (key, params = {}) => (strings[key] || key).replace(/\{(\w+)\}/g, (_, name) => params[name])
    for (const [raw, ...details] of cases) {
      const result = translateStrategyRuntimeMessage(raw, translate)
      assert.notEqual(result, raw, locale)
      assert.doesNotMatch(result, /undefined|\{\w+\}/)
      for (const part of details) assert.ok(result.includes(part), locale)
      assert.equal(translateStrategyRuntimeMessage(raw, key => key), raw)
    }
    const legacy = 'Daily signal evaluated: session=2026-12-30, instruments=99, intents=0, broker=alpaca'
    assert.equal(translateStrategyRuntimeMessage(legacy, translate), legacy)
  }
})

test('submission acknowledgments are not broker rejections, including legacy logs', () => {
  for (const broker of ['Alpaca', 'IBKR', 'forthright', 'tiger', 'webull']) {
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
  for (const broker of ['forthright', 'tiger', 'webull', 'alpaca', 'ibkr']) {
    const raw = `${broker} order exception (00941.HK open_long): brokerAccounts.forthright.belowBoardLot`
    const rendered = translateStrategyRuntimeMessage(raw, (key, params = {}) => `${key}:${JSON.stringify(params)}`)
    assert.match(rendered, /exchangeError.order_size/)
    assert.ok(rendered.includes(`"exchange":"${broker}"`))
  }
})
