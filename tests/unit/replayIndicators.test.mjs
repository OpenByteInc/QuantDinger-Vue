import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
import { createReplayIndicator, replayIndicatorCode, replayIndicatorParams } from '../../src/utils/replayIndicators.mjs'
import { parseIndicatorParamSpecs } from '../../src/utils/indicatorParams.mjs'
import { buildIndicatorContextRequest, indicatorReplayCutoff } from '../../src/utils/indicatorRuntimeContext.mjs'

const code = '# @param length int 20 Period range=1:200:1\n# @param enabled bool true Enabled\n# @param source str close Source values=close,open'

test('replay uses the shared parameter declarations and casts edited values', () => {
  const specs = parseIndicatorParamSpecs(code, 'Range')
  assert.equal(specs[0].min, 1)
  assert.equal(specs[0].max, 200)
  assert.equal(specs[0].step, 1)
  assert.deepEqual(specs[2].values, ['close', 'open'])
  assert.deepEqual(replayIndicatorParams(code, { length: '50', enabled: false, ignored: 1 }), { length: 50, enabled: false, source: 'close' })
})

test('protected indicators run only their authorized runtime stub', () => {
  const hidden = { id: 9, name: 'Protected', code_hidden: 1, code: 'private source', runtime_code: code }
  const indicator = createReplayIndicator(hidden)
  assert.equal(indicator.code, code)
  assert.equal(indicator.originalId, 9)
  assert.equal(indicator.type, 'python')
  assert.equal(createReplayIndicator({ ...hidden, runtime_code: '' }), null)
  assert.equal(replayIndicatorCode({ is_buy: 1, is_encrypted: 1, code: 'encrypted' }), '')
})

test('custom parameters and removal preserve built-in indicators and other custom instances', () => {
  const source = fs.readFileSync(new URL('../../src/views/backtest-center/PortfolioResult.vue', import.meta.url), 'utf8')
  const method = source.slice(source.indexOf('    handleReviewIndicatorToggle ('), source.indexOf('    reviewMarkerKey ('))
  const ctx = vm.createContext({ state: { reviewIndicators: [{ id: 'ema', instanceId: 'ema-1' }] } })
  vm.runInContext(`this.change = ({${method}}).handleReviewIndicatorToggle.bind(state)`, ctx)
  const first = createReplayIndicator({ id: 1, code })
  const second = createReplayIndicator({ id: 2, code })
  ctx.change({ action: 'add', indicator: first })
  ctx.change({ action: 'add', indicator: second })
  ctx.change({ action: 'update', indicator: { ...first, params: { length: 50 } } })
  assert.equal(ctx.state.reviewIndicators[1].params.length, 50)
  assert.equal(ctx.state.reviewIndicators[2].params.length, 20)
  ctx.change({ action: 'remove', indicator: first })
  assert.deepEqual(Array.from(ctx.state.reviewIndicators, item => item.id), ['ema', second.id])
})

test('replay context carries a historical cutoff and live context remains unchanged', () => {
  const args = { code: '# @timeframe 1D', timeframe: '1h', baseCount: 1500 }
  assert.equal(buildIndicatorContextRequest({ ...args, beforeTime: 1750000000 }).before_time, 1750000000)
  assert.equal('before_time' in buildIndicatorContextRequest(args), false)
  assert.equal(indicatorReplayCutoff(1750000000, '1h'), 1750003600)
  assert.equal(indicatorReplayCutoff(1750000000, '4H'), 1750014400)
  assert.equal(indicatorReplayCutoff(1750000000, '1d'), 1750086400)
})
