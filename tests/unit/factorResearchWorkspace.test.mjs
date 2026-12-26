import test from 'node:test'
import assert from 'node:assert/strict'
import { sortedFactorRows, researchSpecifications, factorPortfolio, factorResearchSignature } from '../../src/utils/factorResearchPresentation.js'
import { ratioPercentInputFormatter, ratioPercentInputParser } from '../../src/utils/numberFormat.js'
import messages from '../../src/locales/lang/factor-lab.js'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import compiler from 'vue-template-compiler'
import moment from 'moment'

const plain = value => JSON.parse(JSON.stringify(value))
const vueSource = name => readFileSync(new URL(`../../src/views/backtest-center/${name}.vue`, import.meta.url), 'utf8')
function component (name, overrides = {}) {
  const script = compiler.parseComponent(vueSource(name)).script.content
  const scope = { moment, factorResearchSignature, ratioPercentInputFormatter, ratioPercentInputParser, window: { localStorage: { getItem: () => null, setItem: () => {} } }, ...overrides }
  const code = script.replace(/import\s+([\s\S]*?)\s+from\s+['"][^'"]+['"]\s*\r?\n/g, (_, imported) => {
    const names = imported.includes('{') ? imported.replace(/[{}\s]/g, '').split(',') : [imported.replace(/\* as /, '').trim()]
    for (const name of names) if (!(name in scope)) scope[name] = () => ({})
    return ''
  }).replace('export default', 'const component =')
  return runInNewContext(`${code}\ncomponent`, scope)
}
function lab (overrides = {}) {
  const options = component('index', overrides)
  const vm = { $route: { query: { mode: 'factor' } }, $set: (target, key, value) => { target[key] = value }, $t: key => key, $te: () => false, $message: { error: () => {}, warning: () => {}, info: () => {} } }
  Object.assign(vm, options.data.call(vm))
  for (const [key, method] of Object.entries(options.methods)) vm[key] = method.bind(vm)
  for (const [key, getter] of Object.entries(options.computed)) Object.defineProperty(vm, key, { get: () => getter.call(vm) })
  vm.startRunTimer = () => {}
  vm.stopRunTimer = () => {}
  vm.stopJobPolling = () => {}
  vm.scheduleJobPoll = () => {}
  vm.ensureBacktestRangeAllowed = () => true
  return vm
}

const first = { factorId: 'momentum_20', factorParams: { period: 30 }, direction: -1, weight: 2 }
const second = { factorId: 'volatility_20', factorParams: { period: 40 }, direction: 1, weight: 3 }

test('running jobs keep their submitted source, reject resubmission and show queued state', async () => {
  const vm = lab({
    startStrategyBacktestJob: () => assert.fail('duplicate submission'),
    getStrategyBacktestJob: async () => ({ data: { status: 'queued', progress: { phase: 'preparing', percent: 2 } } })
  })
  vm.mode = 'portfolio'
  vm.form.sourceId = 7
  vm.manifest = { codeHash: 'a' }
  vm.activeJobId = 'pending'
  vm.running = true
  vm.$route.query.sourceId = 9
  assert.equal(vm.runDisabled, true)
  await vm.syncRouteSource({ fallback: true, forceReload: true })
  await vm.selectSource(9)
  await vm.run()
  await vm.pollBacktestJob()
  assert.equal(vm.form.sourceId, 7)
  assert.equal(vm.manifest.codeHash, 'a')
  assert.equal(vm.currentProgressLabel, 'evolutionAi.phase.queued')
  assert.equal(vm.runProgressPercent, 0)
})

test('portfolio history follows the saved name, run number and results even for identical returns', async () => {
  const vm = lab({
    getStrategyBacktestRun: async id => ({ data: {
      id, source_id: id === 5407 ? 0 : 7, strategy_name: 'Saved rotation',
      result: { totalReturn: id === 5410 ? 4.72 : -2.44, manifest: { markets: ['USStock'] } }
    } }),
    getScriptSourceDetail: async () => ({ data: { id: 7, name: 'Renamed', asset_type: 'portfolio_strategy' } }),
    compileScriptSource: async () => ({ data: { manifest: { markets: ['Crypto'] } } })
  })
  vm.mode = 'portfolio'
  vm.sources = [{ id: 7 }]
  for (const id of [5410, 5408, 5407]) {
    await vm.openRun({ id })
    assert.equal(vm.selectedRunLabel, '#' + id)
    assert.equal(vm.resultSourceName, 'Saved rotation')
    assert.equal(vm.result.totalReturn, id === 5410 ? 4.72 : -2.44)
    assert.equal(vm.summaryMarketLabel, 'USStock')
    assert.equal(vm.form.sourceId, id === 5407 ? null : 7)
  }
  assert.equal(vm.runDisabled, true)
})

test('history remains readable without reopening a managed source', async () => {
  const vm = lab({
    getStrategyBacktestRun: async () => ({ data: { id: 80, source_id: 3, result: { totalReturn: 0 } } })
  })
  vm.mode = 'portfolio'
  vm.sources = [{ id: 7 }]
  vm.form.sourceId = 7
  vm.source = vm.sources[0]
  vm.manifest = { codeHash: 'unrelated' }
  await vm.openRun({ id: 80 })
  assert.equal(vm.form.sourceId, null)
  assert.equal(vm.source, null)
  assert.equal(vm.manifest, null)
  assert.equal(vm.result.totalReturn, 0)
  assert.equal(vm.runDisabled, true)
})

test('failed history source preparation cannot relabel an unrelated result', async () => {
  const vm = lab({
    getStrategyBacktestRun: async () => ({ data: { source_id: 7, result: { runId: 100 } } }),
    getScriptSourceDetail: async () => ({ data: { id: 7, name: 'B' } }),
    compileScriptSource: async () => { throw new Error('compile failed') }
  })
  vm.mode = 'portfolio'
  vm.sources = [{ id: 7 }, { id: 9 }]
  vm.form.sourceId = 9
  vm.source = { id: 9, name: 'A' }
  vm.result = { runId: 99 }
  await vm.openRun({ id: 100 })
  assert.equal(vm.source.id, 9)
  assert.equal(vm.form.sourceId, 9)
  assert.equal(vm.result.runId, 99)
  assert.equal(vm.historyDetailLoading, false)
})

test('strategy labels distinguish identical names within a type only', () => {
  const vm = lab()
  vm.sources = [1, 2, 3].map(id => ({ id, name: 'Demo', asset_type: id === 3 ? 'portfolio_strategy' : 'script' }))
  assert.deepEqual(vm.sources.map(vm.sourceDisplayName), ['Demo #1', 'Demo #2', 'Demo'])
})

test('one selection list handles single, comparison and empty states without losing active parameters', () => {
  const vm = lab()
  vm.universes = [{ id: 5, member_count: 20 }]
  vm.factorForm.universeId = 5
  vm.researchFactors = [{ factor_id: 'momentum_20', default_params: { period: 20 }, direction_hint: 'lower_is_bullish' }]
  assert.equal(vm.factorSpecifications[0].factorParams.period, 20)
  assert.equal(vm.factorSpecifications[0].direction, -1)
  vm.setFactorSpecifications([first])
  assert.equal(vm.factorResearchMode, 'single')
  vm.setFactorSpecifications([first, second])
  assert.equal(vm.factorResearchMode, 'benchmark')
  assert.deepEqual(plain(vm.factorSpecifications), [first, second])
  vm.factorCombine = true
  vm.factorSegmented = true
  vm.setFactorSpecifications([second])
  assert.equal(vm.factorResearchMode, 'single')
  assert.equal(vm.factorCombine, false)
  assert.equal(vm.factorSegmented, false)
  assert.deepEqual(plain(vm.factorSpecifications), [second])
  assert.equal(vm.runDisabled, false)
  vm.setFactorSpecifications([])
  assert.equal(vm.runDisabled, true)
  assert.equal(vm.emptyResultTitle, 'factorLab.selectFactors')
  assert.equal(vm.emptyResultDescription, 'factorLab.selectionSingle')
})

test('single research submits the selected factor with its edited parameters and common context', async () => {
  const calls = []
  const vm = lab({ runStrategyFactorResearch: async payload => { calls.push(plain(payload)); return { data: { jobId: 'single-job' } } }, runStrategyFactorBenchmark: () => assert.fail('wrong endpoint') })
  vm.factorForm.universeId = 5
  vm.form.startDate = moment('2024-01-01')
  vm.form.endDate = moment('2025-01-01')
  vm.setFactorSpecifications([first])
  await vm.runFactorResearch()
  assert.deepEqual(calls, [{ universeId: 5, frequency: '1d', startDate: '2024-01-01', endDate: '2025-01-01', commission: 0.0005, slippage: 0.0005, groups: 5, holdingPeriod: 5, neutralizeIndustry: false, factorId: first.factorId, factorParams: first.factorParams, direction: -1 }])
  assert.equal(vm.activeJobId, 'single-job')
  await vm.runFactorResearch()
  assert.equal(calls.length, 1)
})

test('multiple research keeps all factor specifications and only combines when requested', async () => {
  const calls = []
  const vm = lab({ runStrategyFactorBenchmark: async payload => { calls.push(plain(payload)); return { data: { jobId: 'multi-job' } } }, runStrategyFactorResearch: () => assert.fail('wrong endpoint') })
  vm.factorForm.universeId = 5
  vm.setFactorSpecifications([first, second])
  await vm.runFactorResearch()
  assert.deepEqual(calls[0].factors, [first, second])
  assert.equal(calls[0].combine, false)
  assert.equal(calls[0].evaluationMode, 'full')
  vm.running = false
  vm.factorCombine = true
  vm.factorSegmented = true
  await vm.runFactorResearch()
  assert.equal(calls[1].combine, true)
  assert.equal(calls[1].evaluationMode, 'segmented')
  assert.deepEqual(calls[1].factors, [first, second])
})

test('empty selection does not dispatch and a failed request releases the run state', async () => {
  let calls = 0
  const vm = lab({ runStrategyFactorResearch: async () => { calls++; throw new Error('offline') } })
  vm.factorForm.universeId = 5
  vm.setFactorSpecifications([])
  await vm.runFactorResearch()
  assert.equal(calls, 0)
  assert.equal(vm.running, false)
  vm.setFactorSpecifications([first])
  await vm.runFactorResearch()
  assert.equal(calls, 1)
  assert.equal(vm.running, false)
  assert.equal(vm.activeJobId, null)
})

test('unified history includes both calculation types in date order regardless of current selection', () => {
  const vm = lab()
  vm.factorHistory = [{ id: 1, created_at: '2025-01-03', history_type: 'single' }, { id: 2, created_at: '2025-01-01', history_type: 'single' }]
  vm.factorBenchmarkHistory = [{ id: 'multi', created_at: '2025-01-02', history_type: 'benchmark' }]
  vm.loadHistory = async () => {}
  for (const specs of [[first], [first, second]]) {
    vm.setFactorSpecifications(specs)
    vm.openHistoryDrawer()
    assert.deepEqual(plain(vm.history.map(row => row.id)), [1, 'multi', 2])
    assert.equal(vm.totalFactorHistoryCount, 3)
    assert.equal(vm.historyButtonLabel, 'strategyV2.factorResearch.historyTitle')
  }
})

test('returning to a backtest restores the assistant run after viewing factor and evolution tabs', async () => {
  const vm = lab({
    getStrategyBacktestRun: async id => ({ data: { id, source_id: 7, result: { totalReturn: 3 } } }),
    getStrategyFactorResearchRun: async id => ({ data: { id, universe_id: 5, factor_id: first.factorId, result: { factorParams: first.factorParams } } }),
    getScriptSourceDetail: async id => ({ data: { id, asset_type: 'script' } }),
    compileScriptSource: async () => ({ data: { manifest: { codeHash: 'v1' } } })
  })
  vm.sources = [{ id: 7, asset_type: 'script' }]
  vm.$nextTick = fn => fn()
  vm.loadHistory = async () => {}
  vm.mode = 'portfolio'
  await vm.openRun({ id: 123 })
  const original = vm.selectedRun
  vm.mode = 'factor'
  await vm.handleModeChange()
  assert.equal(vm.selectedRun, null)
  await vm.openFactorRun({ id: 9 })
  assert.equal(vm.selectedRunLabel, 'FR-9')
  vm.mode = 'evolution'
  await vm.handleModeChange()
  assert.equal(vm.selectedRun, null)
  vm.mode = 'portfolio'
  await vm.handleModeChange()
  assert.equal(vm.selectedRun, original)
  assert.equal(vm.selectedRunLabel, '#123')
  assert.equal(vm.activeResult, original.result)
  await vm.selectSource(8)
  assert.equal(vm.selectedRun, null)
  assert.equal(vm.activeResult, null)
  vm.mode = 'factor'
  await vm.handleModeChange()
  assert.equal(vm.selectedRunLabel, 'FR-9')
  assert.equal(vm.activeResult, vm.selectedRun.result)
})

test('opening multi then single history restores saved parameters and clears inapplicable combination settings', async () => {
  const vm = lab({
    getStrategyFactorBenchmarkRun: async () => ({ data: { id: 'multi', universe_id: 5, result: { researchMode: 'benchmark', factorSpecifications: [first, second], combinationRequested: true, evaluationMode: 'segmented' } } }),
    getStrategyFactorResearchRun: async () => ({ data: { id: 7, universe_id: 5, factor_id: first.factorId, result: { factorParams: first.factorParams, direction: -1 } } })
  })
  await vm.openFactorBenchmarkRun({ id: 'multi', history_type: 'benchmark' })
  assert.deepEqual(plain(vm.factorSpecifications), [first, second])
  assert.equal(vm.factorCombine, true)
  assert.equal(vm.factorSegmented, true)
  assert.equal(vm.selectedRunLabel, 'MF-multi')
  await vm.openFactorRun({ id: 7, history_type: 'single' })
  assert.equal(vm.factorResearchMode, 'single')
  assert.deepEqual(plain(vm.factorSpecifications), [{ ...first, weight: 1 }])
  assert.equal(vm.factorCombine, false)
  assert.equal(vm.factorSegmented, false)
  assert.equal(vm.selectedRunLabel, 'FR-7')
  assert.equal(vm.factorResult.direction, -1)
  assert.equal(vm.historyDetailLoading, false)
})

test('library adds factors to the same selection and reselecting an existing factor preserves edits', async () => {
  const options = component('FactorSelection')
  const events = []
  const vm = { value: [first], libraryVisible: true, $emit: (name, value) => events.push([name, plain(value)]) }
  await options.methods.fromLibrary.call(vm, { factor_id: first.factorId, default_params: { period: 20 } })
  assert.equal(events.filter(([name]) => name === 'input').length, 0)
  await options.methods.fromLibrary.call(vm, { factor_id: second.factorId, default_params: { period: 40 }, direction_hint: 'lower_is_bullish' })
  assert.deepEqual(events.find(([name]) => name === 'input')[1], [first, { ...second, direction: -1, weight: 1 }])
  assert.equal(vm.libraryVisible, false)
})

test('selecting multiple factors preserves existing edits and uses catalog defaults for newly selected factors', () => {
  const options = component('FactorSelection')
  let selected
  const vm = { value: [first], factors: [{ factor_id: second.factorId, default_params: { period: 40 }, direction_hint: 'lower_is_bullish' }], $emit: (_, value) => { selected = plain(value) } }
  options.methods.select.call(vm, [first.factorId, second.factorId])
  assert.deepEqual(selected, [first, { ...second, direction: -1, weight: 1 }])
  options.methods.select.call(vm, [])
  assert.deepEqual(selected, [])
})

test('unified workspace and selection templates compile without errors', () => {
  for (const name of ['index', 'FactorSelection', 'FactorResearchWorkspace', 'FactorResearchResult']) {
    assert.deepEqual(compiler.compile(compiler.parseComponent(vueSource(name)).template.content).errors, [], name)
  }
})

test('changing research conditions keeps the completed result and restores all saved settings', () => {
  const vm = lab()
  vm.universes = [{ id: 5, name: 'Original pool' }, { id: 6, name: 'Edited pool' }]
  vm.factorForm.universeId = 5
  vm.setFactorSpecifications([first, second])
  vm.factorCombine = true
  vm.factorResult = { universe: { name: 'Original pool' }, portfolio: { netReturn: 0.1 } }
  vm.factorResultContext = plain(vm.currentFactorContext)
  const original = vm.factorResult
  assert.equal(vm.factorConditionsChanged, false)
  vm.form.commission = 0.002
  vm.form.startDate = moment('2023-01-01')
  vm.factorForm.universeId = 6
  vm.factorForm.groups = 3
  vm.setFactorSpecifications([])
  assert.equal(vm.factorConditionsChanged, true)
  assert.equal(vm.factorResult, original)
  assert.equal(vm.factorResultUniverseLabel, 'Original pool')
  assert.equal(vm.runDisabled, true)
  vm.restoreFactorContext()
  assert.equal(vm.factorConditionsChanged, false)
  assert.equal(vm.form.commission, 0.0005)
  assert.equal(vm.factorForm.universeId, 5)
  assert.equal(vm.factorForm.groups, 5)
  assert.deepEqual(plain(vm.factorSpecifications), [first, second])
  assert.equal(vm.factorCombine, true)
})

test('completed asynchronous research retains submitted conditions even if the form changed while running', async () => {
  const vm = lab({
    runStrategyFactorResearch: async () => ({ data: { jobId: 'pending' } }),
    getStrategyBacktestJob: async () => ({ data: { status: 'succeeded', kind: 'factor_research', result: { runId: 8 } } })
  })
  vm.factorForm.universeId = 5
  vm.setFactorSpecifications([first])
  await vm.runFactorResearch()
  vm.setFactorSpecifications([second])
  vm.form.slippage = 0.002
  vm.loadHistory = async () => {}
  await vm.pollBacktestJob()
  assert.equal(vm.factorResult.runId, 8)
  assert.equal(vm.factorResultContext.factors[0].factorId, first.factorId)
  assert.equal(vm.factorResultContext.slippage, 0.0005)
  assert.equal(vm.factorConditionsChanged, true)
  assert.equal(vm.pendingFactorContext, null)
})

test('inactive combination weights and advanced validation settings do not mark results stale', () => {
  const vm = lab()
  vm.setFactorSpecifications([first, second])
  vm.factorResult = {}
  vm.factorResultContext = plain(vm.currentFactorContext)
  vm.factorSpecOverrides[first.factorId].weight = 7
  vm.benchmarkValidation.trainFraction = 0.7
  assert.equal(vm.factorConditionsChanged, false)
  vm.factorCombine = true
  assert.equal(vm.factorConditionsChanged, true)
})

test('history search matches localized universes, identifiers and dates without changing ordering', () => {
  const vm = lab()
  vm.universes = [{ id: 5, name: 'Dow Jones 30', code: 'dow30' }]
  vm.factorHistory = [{ id: 7, universe_id: 5, universe_name: 'dow30', factor_id: first.factorId, created_at: '2025-06-01', start_date: '2024-01-01' }, { id: 8, universe_name: 'Other pool', created_at: '2025-06-02' }]
  vm.historyQuery = 'dow 2024'
  assert.deepEqual(plain(vm.filteredHistory.map(item => item.id)), [7])
  vm.historyQuery = 'FR-8'
  assert.deepEqual(plain(vm.filteredHistory.map(item => item.id)), [8])
  vm.historyQuery = 'not-found'
  assert.equal(vm.filteredHistory.length, 0)
  vm.historyQuery = ''
  assert.deepEqual(plain(vm.filteredHistory.map(item => item.id)), [8, 7])
})

test('fee percentages round-trip without changing the API ratio and zero remains valid', () => {
  const vm = lab()
  assert.equal(vm.formatFeePercent(0.0005), '0.05%')
  assert.equal(vm.formatFeePercent(0.00075), '0.075%')
  assert.equal(vm.parseRatioPercent('0.05%'), 0.0005)
  assert.equal(vm.parseRatioPercent('0%'), 0)
  assert.equal(vm.parseRatioPercent('0.075%'), 0.00075)
})

test('combination editor computes normalized shares from the actual weights', () => {
  const options = component('FactorSelection')
  const vm = { value: [{ ...first, weight: 1 }, { ...second, weight: 2 }] }
  vm.spec = options.methods.spec.bind(vm)
  assert.equal(options.methods.weightShare.call(vm, { factor_id: first.factorId }), '33.3')
  assert.equal(options.methods.weightShare.call(vm, { factor_id: second.factorId }), '66.7')
})

test('ranking preserves zero returns and puts missing evidence last in both directions', () => {
  const rows = [{ factorId: 'missing' }, { factorId: 'loss', portfolio: { netReturn: -0.1 } }, { factorId: 'zero', portfolio: { netReturn: 0 } }]
  assert.deepEqual(sortedFactorRows(rows).map(row => row.factorId), ['zero', 'loss', 'missing'])
  assert.deepEqual(sortedFactorRows(rows, 'netReturn', true).map(row => row.factorId), ['loss', 'zero', 'missing'])
  assert.equal(rows[0].factorId, 'missing')
})

test('historical curves retain their actual return and do not invent a benchmark', () => {
  const portfolio = factorPortfolio({ groupCurves: [{ group: 2, finalNet: 0.9, points: [{ time: '2025-01-01', net: 0.9 }] }] })
  assert.ok(Math.abs(portfolio.netReturn + 0.1) < 1e-10)
  assert.ok(Math.abs(portfolio.maxDrawdown - 0.1) < 1e-10)
  assert.equal(portfolio.baselineReturn, undefined)
})

test('research history preserves factor parameters, direction and weights', () => {
  const result = { universe: { code: 'research-pool' }, frequency: '1d', warmupBars: 260, executionAssumptions: { holdingPeriod: 10, groups: 4 }, factorSpecifications: [{ factorId: 'momentum', factorParams: { period: 200 }, direction: -1, weight: 3 }, { factorId: 'realized_volatility', factorParams: { period: 30 }, direction: 1, weight: 1 }] }
  const specifications = researchSpecifications(result, 'combined')
  assert.deepEqual(specifications, result.factorSpecifications)
  assert.notEqual(specifications[0], result.factorSpecifications[0])
  assert.deepEqual(researchSpecifications(result, 'momentum'), [result.factorSpecifications[0]])
})

test('factor workspace has complete copy for every supported locale', () => {
  const keys = Object.keys(messages['en-US']).sort()
  assert.equal(Object.keys(messages).length, 11)
  for (const [locale, values] of Object.entries(messages)) {
    assert.deepEqual(Object.keys(values).sort(), keys, locale)
    assert.ok(Object.values(values).every(value => typeof value === 'string' && value.length), locale)
  }
})
