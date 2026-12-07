import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
import messages from '../../src/locales/lang/strategy-v2.js'
import { translateStrategyRuntimeError } from '../../src/utils/strategyRuntimeError.js'

const source = readFileSync(new URL('../../src/views/backtest-center/index.vue', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const body = source.match(/async pollBacktestJob \(\) \{([\s\S]*?)\n    \},\n    async run/)[1]

for (const [locale, dictionary] of Object.entries(messages)) {
  test(`failed async backtest displays localized error and symbol in ${locale}`, async () => {
    const poll = vm.runInNewContext(`(async function () {${body}\n})`, {
      getStrategyBacktestJob: async () => ({ data: { status: 'failed', error: 'strategyV2.equityRawDataUnavailable:00100.HK' } }),
      translateStrategyRuntimeError
    })
    const errors = []
    let stopped = 0
    const state = {
      activeJobId: 'failed-job',
      running: true,
      $t: key => dictionary[key] || key,
      $message: { error: value => errors.push(value) },
      stopRunTimer: () => { stopped++ },
      stopJobPolling: () => { stopped++ }
    }
    await poll.call(state)
    assert.equal(errors[0], `${dictionary['strategyV2.equityRawDataUnavailable']} (00100.HK)`)
    assert.equal(state.activeJobId, null)
    assert.equal(state.running, false)
    assert.equal(stopped, 2)
  })
}
