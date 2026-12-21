import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { formatMarketPrice } from '../../src/utils/marketPricePrecision.mjs'
import { chartSessionDates, reportQuote } from '../../src/utils/researchNote.js'

const require = createRequire(import.meta.url)
const compiler = require('vue/compiler-sfc')
const source = fs.readFileSync(new URL('../../src/views/ai-analysis/components/CopilotWorkbench.vue', import.meta.url), 'utf8')
const descriptor = compiler.parse({ source })
function extractMethods (descriptor, names) {
  const ast = compiler.compileScript(descriptor, { id: 'copilot-price-precision' }).scriptAst
  const declaration = ast.find(node => node.type === 'ExportDefaultDeclaration').declaration
  const methods = declaration.properties.find(node => node.key.name === 'methods').value.properties
  return methods.filter(node => names.includes(node.key.name))
    .map(node => descriptor.script.content.slice(node.start, node.end)).join(',')
}
const code = extractMethods(descriptor, ['formatPriceValue', 'reportCurrentPrice', 'reportPriceLabel'])
const vm = new Function('formatMarketPrice', 'reportQuote', `return ({${code}})`)(formatMarketPrice, reportQuote)

test('professional charts format price tooltips and crosshairs without rounding candles or volume', () => {
  const source = fs.readFileSync(new URL('../../src/views/ai-analysis/components/ProfessionalAnalysisReport.vue', import.meta.url), 'utf8')
  const code = extractMethods(compiler.parse({ source }), ['formatPrice', 'renderPriceChart', 'movingAverage'])
  let options
  const echarts = { init: () => ({ setOption: value => { options = value } }) }
  const window = { getComputedStyle: () => ({ getPropertyValue: () => '' }) }
  const vm = new Function('formatMarketPrice', 'chartSessionDates', 'echarts', 'window', `return ({${code}})`)(formatMarketPrice, chartSessionDates, echarts, window)
  const values = [25.36, 25.28, 24.92, 25.88].map(Math.fround)
  const [open, close, low, high] = values
  Object.assign(vm, {
    instrument: { market: 'HKStock', symbol: '09636.HK' }, $i18n: { locale: 'zh-CN' },
    $refs: { priceChart: {} }, $t: key => key, priceChart: { moving_average_periods: [1] },
    priceChartBars: [{ timestamp: '2026-11-05T08:00:00Z', open, close, low, high, volume: 969400 }]
  })
  vm.formatPrice = vm.formatPrice.bind(vm)
  vm.renderPriceChart()
  const [candles, ma, volume] = options.series
  assert.deepEqual(candles.data[0], values)
  assert.deepEqual(values.map(candles.tooltip.valueFormatter), ['25.36', '25.28', '24.92', '25.88'])
  assert.deepEqual(candles.tooltip.valueFormatter([]), [])
  assert.equal(ma.tooltip.valueFormatter(ma.data[0]), '25.28')
  assert.equal(options.yAxis[0].axisPointer.label.formatter({ value: Math.fround(0.805) }), '0.805')
  assert.equal(volume.data[0].value, 969400)
  assert.equal(volume.tooltip, undefined)
  vm.instrument.market = 'Crypto'
  vm.priceChartBars[0].close = 0.00001234
  assert.equal(ma.tooltip.valueFormatter(vm.movingAverage(1)[0]), '0.00001234')
  assert.equal(vm.formatPrice(1.234e-8), '0.00000001234')
  vm.instrument.market = 'USStock'
  assert.equal(vm.formatPrice(0.1234), '0.1234')
  assert.equal(vm.formatPrice(Math.fround(219.24)), '219.24')
})

test('the watchlist supplies contract identity to the price formatter', () => {
  assert.match(descriptor.template.content, /formatPriceValue\(priceFor\(item\) && priceFor\(item\)\.price, item\.market, item\.symbol\)/)
  assert.equal(vm.formatPriceValue(0.66549999, 'Futures', '6AZ26'), '0.66550')
})

test('watchlist and holdings show prices without an inline snapshot label', () => {
  const prices = descriptor.template.content.match(/<strong class="watch-price"[^>]*>[\s\S]*?<\/strong>/g)
  assert.equal(prices.length, 2)
  for (const price of prices) {
    assert.match(price, /formatPriceValue\(/)
    assert.doesNotMatch(price, /quoteSnapshot|<small/)
  }
})

test('a daily close is distinguished from a current quote in report cards', () => {
  const context = { ...vm, professionalArtifact: value => value, $t: key => key, text: { currentPrice: 'current' } }
  const price = { basis: 'daily_close', price: 24.7 }
  const report = { evidence_snapshot: { collection: { equity: { price } } } }
  assert.equal(context.reportPriceLabel({ report }), 'fastAnalysis.refClose')
  delete price.basis
  assert.equal(context.reportPriceLabel({ report }), 'current')
  assert.equal(context.reportPriceLabel({ report: {} }), 'current')
  const chart = { evidence_snapshot: { observations: [{ metric: 'indicator.current_price', value: 23 }] } }
  assert.equal(context.reportPriceLabel({ report: chart }), 'fastAnalysis.publication.chartPrice')
})

test('research report price cards use the same futures precision as the watchlist', () => {
  const report = {
    instrument: { market: 'Futures', symbol: '6JZ26' },
    evidence_snapshot: { observations: [{ metric: 'quote.price', value: Math.fround(0.0066555) }] }
  }
  const context = { ...vm, professionalArtifact: value => value }
  assert.equal(context.reportCurrentPrice({ report }), '0.0066555')
  report.evidence_snapshot.observations = []
  assert.equal(context.reportCurrentPrice({ report }), '--')
})
