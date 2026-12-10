import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const source = fs.readFileSync(new URL('../../src/views/indicator-analysis/components/KlineChart.vue', import.meta.url), 'utf8')
const historySource = source.slice(source.indexOf('    const loadMoreHistoryDataForScroll ='), source.indexOf('    const updateKlineRealtime ='))
const candle = timestamp => ({ timestamp, open: 1, high: 2, low: 1, close: 2 })

function historyRuntime () {
  let resolve; let reject
  const requests = []; const replacements = []; const indicators = []
  const context = vm.createContext({
    props: { symbol: 'BTC/USDT', dataLoader: args => {
      requests.push(args)
      return new Promise((ok, fail) => { resolve = ok; reject = fail })
    } },
    klineData: { value: [candle(3000), candle(4000)] }, loadingHistory: { value: false }, historyError: { value: false },
    hasMoreHistory: { value: true }, loadingHistoryPromise: null, loadGeneration: 1,
    lastHistoryBeforeTimestamp: null, lastHistoryLoadAt: 0, suppressHistoryRangeUntil: 0, HISTORY_LOAD_COOLDOWN_MS: 900,
    chartRef: { value: {} }, usesDerivedPriceBars: () => false, nextTick: async fn => { if (fn) fn() }, formatKlineData: data => data,
    normalizeKlineSequence: data => [...new Map(data.map(row => [row.timestamp, row])).values()].sort((a, b) => a.timestamp - b.timestamp),
    captureChartViewport: () => ({ timestamp: 4000 }), chartDisplayData: () => context.klineData.value,
    replaceChartData: (data, options) => { replacements.push({ data, options }); options.onComplete() },
    maybeUpdateIndicators: options => indicators.push(options)
  })
  vm.runInContext(`${historySource}\nthis.load = loadMoreHistoryData`, context)
  return { context, requests, replacements, indicators, reply: page => resolve(page), fail: err => reject(err) }
}

test('history prepends only older candles, preserves viewport and recalculates indicators', async () => {
  const runtime = historyRuntime()
  const pending = runtime.context.load()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(runtime.requests[0].limit, 1500)
  assert.equal(runtime.requests[0].beforeTime, 3)
  runtime.reply({ rows: [candle(1000), candle(2000), candle(3000)], hasMore: false })
  await pending
  assert.deepEqual(Array.from(runtime.context.klineData.value, row => row.timestamp), [1000, 2000, 3000, 4000])
  assert.equal(runtime.replacements[0].options.preserveViewport, true)
  assert.equal(runtime.replacements[0].options.viewport.timestamp, 4000)
  assert.equal(runtime.indicators[0].reason, 'history')
  assert.equal(runtime.context.hasMoreHistory.value, false)
  await runtime.context.load()
  assert.equal(runtime.requests.length, 1)
})

test('failed history keeps existing data and allows an explicit retry', async () => {
  const runtime = historyRuntime()
  const pending = runtime.context.load()
  await new Promise(resolve => setImmediate(resolve))
  runtime.fail(new Error('offline'))
  await pending
  assert.equal(runtime.context.historyError.value, true)
  assert.equal(runtime.context.klineData.value.length, 2)
  const retry = runtime.context.load()
  await new Promise(resolve => setImmediate(resolve))
  runtime.reply({ rows: [candle(2000)], hasMore: true })
  await retry
  assert.equal(runtime.context.historyError.value, false)
  assert.equal(runtime.context.klineData.value.length, 3)
})

test('replay appends history in place without resetting an active drag', async () => {
  const runtime = historyRuntime()
  const prepends = []
  runtime.context.chartRef.value.applyMoreData = (rows, more, complete) => {
    prepends.push({ rows, more })
    complete()
  }
  const pending = runtime.context.load()
  await new Promise(resolve => setImmediate(resolve))
  runtime.reply({ rows: [candle(2000), candle(3000)], hasMore: true })
  await pending
  assert.deepEqual(Array.from(prepends[0].rows, row => row.timestamp), [2000])
  assert.equal(prepends[0].more, true)
  assert.equal(runtime.replacements.length, 0)
  assert.equal(runtime.indicators[0].reason, 'history')
})

test('a stale history response cannot mutate a new symbol or unlock its in-flight request', async () => {
  const runtime = historyRuntime()
  const pending = runtime.context.load()
  await new Promise(resolve => setImmediate(resolve))
  runtime.context.loadGeneration = 2
  runtime.context.klineData.value = [candle(9000)]
  runtime.context.loadingHistory.value = true
  runtime.reply({ rows: [candle(1000)], hasMore: false })
  await pending
  assert.equal(runtime.context.klineData.value[0].timestamp, 9000)
  assert.equal(runtime.context.loadingHistory.value, true)
  assert.equal(runtime.context.hasMoreHistory.value, true)
  assert.equal(runtime.replacements.length, 0)
})

test('concurrent left-edge scrolls share one pending history request', async () => {
  const runtime = historyRuntime()
  const first = runtime.context.load()
  const second = runtime.context.load()
  await new Promise(resolve => setImmediate(resolve))
  runtime.reply({ rows: [], hasMore: false })
  await Promise.all([first, second])
  assert.equal(runtime.requests.length, 1)
  assert.equal(runtime.context.hasMoreHistory.value, false)
})
