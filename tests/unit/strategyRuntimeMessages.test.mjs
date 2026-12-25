import assert from 'node:assert/strict'
import test from 'node:test'

import messages from '../../src/locales/lang/strategy-live-risk.js'
import { translateStrategyRuntimeMessage } from '../../src/utils/strategyLogs.js'
import entryMessages from '../../src/locales/lang/binance-tradfi-agreement.js'

test('Binance agreement warnings stay readable without masking unrelated close failures', () => {
  const raw = "Exchange order failed (binance XAU/USDT open_long): WebSocket order rejected: {'code': -4411, 'rateLimits': []}"
  const close = 'Exchange order failed (binance BTC/USDT close_long): ReduceOnly Order is rejected'
  for (const dict of Object.values(entryMessages)) {
    const t = key => dict[key] || key
    const expected = dict['quickTrade.errorHints.binanceTradFiAgreement']
    assert.ok(expected)
    assert.equal(translateStrategyRuntimeMessage(raw, t), expected)
    assert.equal(translateStrategyRuntimeMessage('Order rejected', t, {
      category: 'exchange_rejected', technical_detail: raw
    }), expected)
    assert.notEqual(translateStrategyRuntimeMessage(close + ' | debug: -4411', t), expected)
  }
})

test('runtime failures retain the actual cause and replay notices are localized', () => {
  const key = 'strategyV2.rebalanceReplaySkipped'
  for (const locale of Object.keys(messages)) {
    const translate = value => messages[locale][value] || value
    const raw = 'Runtime cycle failed: strategyV2.rebalanceBatchClosed'
    assert.match(translateStrategyRuntimeMessage(raw, translate), /strategyV2.rebalanceBatchClosed/)
    const multiline = 'Runtime cycle failed: example error\ncontext detail'
    assert.match(translateStrategyRuntimeMessage(multiline, translate), /example error\ncontext detail/)
    assert.equal(translateStrategyRuntimeMessage(raw, value => value), raw)
    assert.ok(messages[locale][key])
    const replay = translateStrategyRuntimeMessage(`${key}:2026-11-25T14:35:49Z`, translate)
    assert.ok(replay.includes(messages[locale][key]))
    assert.ok(replay.includes('2026-11-25T14:35:49Z'))
  }
})

test('Gate stock account environment errors are readable in logs', () => {
  const key = 'strategyV2.gateStockTestnetUnsupported'
  for (const locale of ['en-US', 'zh-CN']) {
    assert.equal(translateStrategyRuntimeMessage(key, key => messages[locale][key]), messages[locale][key])
    assert.ok(messages[locale][key].length > 30)
  }
})

test('technical runtime lines remain intact', () => {
  const message = 'unrecognized technical runtime detail'
  assert.equal(translateStrategyRuntimeMessage(message, () => assert.fail('Unexpected translation')), message)
  assert.equal(translateStrategyRuntimeMessage('strategyRuntime.leaseLost', key => `translated:${key}`), 'translated:strategyRuntime.leaseLost')
})

test('common live order logs are localized with actionable summaries', () => {
  const translate = (key, params = {}) => `${key}:${JSON.stringify(params)}`
  const invalidSymbol = 'Leverage or margin-mode setup failed for XAUT/USDT: Binance margin mode setup failed: Binance HTTP 400: {"code":-1121,"msg":"Invalid symbol."}'
  const queued = 'Order queued: open_long XAUT/USDT quantity=0.2294 pending_id=154712 client_order_id=test'

  assert.match(translateStrategyRuntimeMessage(invalidSymbol, translate), /invalid_symbol.*XAUT\/USDT/)
  assert.match(translateStrategyRuntimeMessage(queued, translate), /orderQueued.*open_long.*154712/)
  assert.match(
    translateStrategyRuntimeMessage('strategyV2.dualDirectionHedgeModeRequired:binance_one_way_mode', translate),
    /dualDirectionHedgeModeRequired.*positionModeDetail\.binanceOneWay/
  )
})

test('common exchange API failures use stable actionable categories', () => {
  const translate = (key, params = {}) => `${key}:${JSON.stringify(params)}`
  const examples = [
    [
      'Auto-stopped (position_sync_binance): Binance HTTP 401: {"code":-2015,"msg":"Invalid API-key, IP, or permissions for action"}',
      'credentialsStopped'
    ],
    [
      'Exchange order failed (gate BTC/USDT close_short): Gate HTTP 400: {"label":"MARKET_PRICE_TOO_DEVIATED","message":"price deviates too much"}',
      'price_band'
    ],
    [
      'Exchange order failed (gate BTC/USDT open_short): Insufficient free balance or margin. Details: Gate HTTP 400: {"label":"INSUFFICIENT_AVAILABLE","message":"margin 950 while available 800"}',
      'insufficient_funds'
    ],
    [
      'Exchange order failed (bybit BTC/USDT open_long): Bybit {"retCode":10006,"retMsg":"Too many visits"}',
      'rate_limit'
    ]
  ]

  for (const [raw, category] of examples) {
    assert.match(translateStrategyRuntimeMessage(raw, translate), new RegExp(`exchangeError\\.${category}`))
  }

  const structured = {
    category: 'order_size',
    exchange: 'okx',
    context: 'okx BTC/USDT open_long'
  }
  assert.match(
    translateStrategyRuntimeMessage('future backend wording', translate, structured),
    /exchangeError\.order_size/
  )
})

test('spot sell failures are localized in runtime logs', () => {
  for (const suffix of ['spotBalanceUnavailable', 'spotBalanceInsufficient', 'spotCloseQuantityInvalid']) {
    const key = `strategyRuntime.${suffix}`
    for (const locale of Object.keys(messages)) {
      assert.ok(messages[locale][key])
      assert.equal(translateStrategyRuntimeMessage(key, value => messages[locale][value]), messages[locale][key])
    }
    assert.notEqual(messages['zh-CN'][key], messages['en-US'][key])
    assert.notEqual(messages['zh-TW'][key], messages['zh-CN'][key])
  }
})

const render = (locale, message, exchangeError) => translateStrategyRuntimeMessage(message, (key, params = {}) => {
  let value = messages[locale][key] || key
  for (const [name, replacement] of Object.entries(params)) {
    value = value.replaceAll(`{${name}}`, String(replacement))
  }
  return value
}, exchangeError)

test('order summaries use the venue minimum and keep zero-quantity exits separate', () => {
  const context = 'gate PYTH/USDT close_long'
  const raw = `Exchange order failed (${context}): Gate WebSocket order rejected: ` +
    "{'header': {'x_gate_ratelimit_limit': 10}, 'data': {'errs': {'label': 'INVALID_PARAM_VALUE', " +
    "'message': 'Your order size 2.7851824 USDT is too small. The minimum is 3 USDT'}}}" +
    '; actual notional is about 2.8207 USDT; minimum notional is about 3.0000 USDT at the current price'
  const structured = { category: 'order_size', exchange: 'gate', context, technical_detail: raw }
  const skipped = 'Close skipped: invalid amount; actual order quantity is 0; minimum notional is about 3.0000 USDT ' +
    'at the current price for PYTH/USDT close_long (no position after sync; check exchange/DB alignment)'
  for (const locale of Object.keys(messages)) {
    const summary = render(locale, raw)
    assert.match(summary, /PYTH\/USDT/)
    assert.match(summary, /3 USDT/)
    assert.doesNotMatch(summary, /close_long|INVALID_PARAM_VALUE|2\.8207|\{\w+\}/)
    assert.equal(render(locale, 'Order failed', structured), summary)
    const empty = render(locale, skipped)
    assert.match(empty, /PYTH\/USDT/)
    assert.doesNotMatch(empty, /USDT at|3\.0000|close_long|invalid amount/)
  }
  assert.equal(render('zh-CN', raw), 'PYTH/USDT 订单金额低于最低交易额 3 USDT，未成交。')
  assert.doesNotMatch(render('zh-CN', raw, { ...structured, category: 'transport' }), /最低交易额|未成交/)
  assert.equal(render('zh-CN', skipped), 'PYTH/USDT 暂无可平仓数量，已跳过本次平仓。')
  assert.equal(render('en-US', raw.replaceAll('USDT', 'USDC').replace('3 USDC', '5 USDC')),
    'The PYTH/USDC order was below the 5 USDC minimum and did not fill.')
})

test('a sizing estimate alone does not establish a minimum order rejection', () => {
  const raw = 'Exchange order failed (gate PYTH/USDT close_long): too many decimals; ' +
    'actual notional is about 2.8207 USDT; minimum notional is about 3.0000 USDT at the current price'
  assert.equal(render('zh-CN', raw), 'PYTH/USDT 的订单数量或金额不符合 gate 的要求。')
})
