import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import test from 'node:test'
import sha256 from 'crypto-js/sha256.js'
import moment from 'moment'
import evolutionMessages from '../../src/locales/lang/evolution-ai.js'
import { evolutionObjective, rankEvolutionCandidates, evolutionIsFullPeriod, evolutionCandidateMetrics } from '../../src/utils/evolutionCandidates.mjs'

const read = file => readFileSync(new URL(`../../src/views/backtest-center/${file}.vue`, import.meta.url), 'utf8')
const method = (file, name, next, scope = {}) => {
  const source = read(file)
  const start = source.indexOf(`    async ${name} (`)
  const end = source.indexOf(`    ${next} (`, start)
  return runInNewContext(`({${source.slice(start, end)}})`, scope)[name]
}

test('applying parameters refuses a changed strategy before navigating or mutating the backtest', async () => {
  const apply = method('index', 'applyEvolutionParams', 'async handleSourceCategoryChange', {
    sha256, getScriptSourceDetail: async () => ({ data: { code: 'changed' } })
  })
  const warnings = []
  const vm = { sources: [{ id: 31 }], mode: 'evolution', $t: key => key, $message: { warning: text => warnings.push(text) } }
  await apply.call(vm, { sourceId: 31, sourceHash: sha256('original').toString(), params: { fast: 12 } })
  assert.equal(vm.mode, 'evolution')
  assert.equal(vm.params, undefined)
  assert.deepEqual(warnings, ['evolutionAi.sourceChanged'])
})

test('applying a valid candidate works without cached sources and retains its research context', async () => {
  const apply = method('index', 'applyEvolutionParams', 'async handleSourceCategoryChange', {
    sha256, moment, getScriptSourceDetail: async () => ({ data: { code: 'original' } })
  })
  const events = []
  const vm = {
    sources: [], form: { sourceId: 2 }, mode: 'evolution',
    $route: { query: { sourceId: '2' } }, $router: { replace: async route => events.push(['route', route.query.sourceId]) },
    $nextTick: async () => {}, $t: key => key, $message: { success: text => events.push(['success', text]), warning: text => events.push(['warning', text]) },
    selectSource: async id => events.push(['load', id]), paramDefinitions: [{ name: 'fast', default: 5 }, { name: 'slow', default: 30 }]
  }
  await apply.call(vm, { sourceId: 31, sourceHash: sha256('original').toString(), params: { fast: 12 }, context: { startDate: '2024-01-01', endDate: '2025-12-31', commission: 0.001, slippage: 0.002, initialCapital: 12000 } })
  assert.equal(vm.mode, 'portfolio')
  assert.equal(vm.applyingEvolution, false)
  assert.equal(vm.sources[0].id, 31)
  assert.equal(vm.form.sourceId, 31)
  assert.equal(vm.params.fast, 12)
  assert.equal(vm.params.slow, 30)
  assert.equal(vm.form.startDate.format('YYYY-MM-DD'), '2024-01-01')
  assert.equal(vm.form.endDate.format('YYYY-MM-DD'), '2025-12-31')
  assert.equal(vm.form.commission, 0.001)
  assert.equal(vm.form.slippage, 0.002)
  assert.equal(vm.form.initialCapital, 12000)
  assert.deepEqual(events.slice(0, 2), [['load', 31], ['route', 31]])
})

test('candidate handoff rejects duplicate clicks and releases loading state after failure', async () => {
  let calls = 0
  const apply = method('index', 'applyEvolutionParams', 'async handleSourceCategoryChange', {
    getScriptSourceDetail: async () => { calls += 1; throw Error('unavailable') }
  })
  const errors = []
  const vm = { applyingEvolution: true, mode: 'evolution', $t: key => key, $message: { error: text => errors.push(text) } }
  await apply.call(vm, { sourceId: 31 })
  assert.equal(calls, 0)
  vm.applyingEvolution = false
  await apply.call(vm, { sourceId: 31 })
  assert.equal(calls, 1)
  assert.equal(vm.applyingEvolution, false)
  assert.equal(vm.mode, 'evolution')
  assert.deepEqual(errors, ['strategyEvolution.runFailed'])
})

test('stale polling responses cannot replace a newly selected study', async () => {
  let resolve
  const poll = method('StrategyEvolution', 'pollStudy', 'async cancelStudy', {
    getStrategyEvolutionJob: () => new Promise(done => { resolve = done }), window: { setTimeout: () => { throw Error('stale poll rescheduled') } }
  })
  const vm = { running: true, jobId: 'old', progress: { completed: 4 } }
  const pending = poll.call(vm)
  vm.jobId = 'new'
  resolve({ data: { status: 'succeeded', result: { stale: true } } })
  await pending
  assert.equal(vm.result, undefined)
  assert.equal(vm.progress.completed, 4)
})

test('double submission and failed preflight never create another evolution job', async () => {
  const run = method('StrategyEvolution', 'runStudy', 'async pollStudy', { runStrategyEvolution: () => { throw Error('must not submit') } })
  await run.call({ running: true, canRun: true })
  await run.call({ running: false, canRun: false })
})

test('switching result tabs renders only the latest pane without replacing study data', async () => {
  const change = method('StrategyEvolution', 'changeResultTab', 'renderCharts')
  const result = { bestParams: { fast: 12 } }
  const events = []
  const vm = {
    result, resultTab: 'overview', $refs: { resultPanel: { scrollTop: 800 } },
    $nextTick: async () => {}, disposeCharts: () => events.push('dispose'),
    renderCharts () { events.push(this.resultTab) }
  }
  await Promise.all([change.call(vm, 'process'), change.call(vm, 'robustness')])
  assert.deepEqual(events, ['dispose', 'dispose', 'robustness'])
  assert.equal(vm.result, result)
  assert.equal(vm.$refs.resultPanel.scrollTop, 0)
  await change.call(vm, 'robustness')
  assert.equal(events.length, 3)
})

test('all search methods submit the optimization objective, but only AI submits research instructions', async () => {
  const requests = []
  const run = method('StrategyEvolution', 'runStudy', 'async pollStudy', {
    sha256, runStrategyEvolution: async request => { requests.push(request); return { data: { jobId: 'test' } } }
  })
  for (const searchMethod of ['ai', 'random', 'grid', 'tpe']) {
    const vm = {
      running: false, canRun: true, trialMinimum: 1, source: { code: 'strategy' }, $i18n: { locale: 'zh-CN' },
      form: { sourceId: 31, method: searchMethod, evaluationMode: 'full', objective: 'drawdown', goal: 'Reduce turnover', trials: 24, autoPrune: true, startDate: moment('2024-01-01'), endDate: moment('2025-12-31') },
      parameterPayload: () => ({ fast: { min: 5, max: 20 } }), disposeCharts: () => {}, rememberStudy: () => {}, loadHistory: async () => {}, pollStudy: async () => {},
      $message: { error: message => assert.fail(message) }, $t: key => key
    }
    await run.call(vm)
    const request = requests.at(-1)
    assert.equal(request.config.method, searchMethod)
    assert.equal(request.config.objective, 'drawdown')
    assert.equal(request.config.evaluationMode, 'full')
    assert.equal(request.config.autoPrune, false)
    assert.equal(request.goal, searchMethod === 'ai' ? 'Reduce turnover' : '')
    assert.equal(vm.form.goal, 'Reduce turnover')
  }
  assert.equal(requests.length, 4)
})

test('comparison chart retains all candidates and supports reversible per-candidate filters', () => {
  const source = read('EvolutionResearch').split('<script>')[1].split('</script>')[0]
    .replace(/^import .*$/gm, '').replace('export default', 'const component =')
  let option
  const chartElement = {}
  const component = runInNewContext(`${source}; component`, {
    EvolutionInfo: {}, evolutionIsFullPeriod, evolutionCandidateMetrics, moment, echarts: { format: { encodeHTML: value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') } },
    getComputedStyle: () => ({ getPropertyValue: () => '#777' })
  })
  const vm = {
    study: { summary: { completedTrials: 24 }, comparisonCurves: Array.from({ length: 25 }, (_, number) => ({ number, params: { period: number + 5 }, points: [{ time: '2025-01-01', value: 0 }, { time: '2025-01-02', value: 1 }] })) },
    hiddenCurves: [], dark: true, accent: '#1677ff', view: 'comparison', $i18n: { locale: 'en-US' },
    $t: (key, params) => key + JSON.stringify(params || {}),
    $refs: { comparisonChart: chartElement }, $el: {},
    chart: { getDom: () => chartElement, setOption: value => { option = value } }
  }
  for (const [key, fn] of Object.entries(component.methods)) vm[key] = fn.bind(vm)
  for (const [key, fn] of Object.entries(component.computed)) Object.defineProperty(vm, key, { get: () => fn.call(vm) })
  vm.draw()
  assert.equal(option.series.length, 25)
  assert.equal(option.tooltip.trigger, 'axis')
  assert.match(option.tooltip.triggerOn, /mousemove/)
  assert.equal(option.tooltip.enterable, true)
  assert.equal(option.tooltip.axisPointer.snap, true)
  assert.match(option.tooltip.extraCssText, /max-height:200px;overflow-y:auto/)
  const hoverItems = vm.study.comparisonCurves.map(row => ({ seriesId: String(row.number), seriesName: row.number === 0 ? '<Original>' : '#' + row.number, value: ['2025-01-02', row.number === 4 ? -2.5 : 1.2] }))
  const tooltip = option.tooltip.formatter(hoverItems)
  assert.match(tooltip, /01\/02\/2025/)
  assert.match(tooltip, /&lt;Original&gt;/)
  assert.match(tooltip, /-2.50%/)
  assert.match(tooltip, /\+1.20%/)
  assert.equal((tooltip.match(/margin-top:6px/g) || []).length, 25)
  assert.equal(option.tooltip.formatter([]), '')
  assert.equal(vm.visibleCurveNumbers.length, 25)
  assert.equal(new Set(option.color).size, 25)
  assert.equal(option.color[1], '#1677ff')
  assert.equal(vm.canCompareSelected, false)
  vm.study.topCandidates = [{ number: 7 }]
  vm.toggleComparison()
  assert.equal(vm.comparingSelected, true)
  assert.deepEqual([...vm.visibleCurveNumbers], [0, 7])
  assert.equal(option.legend.selected['#7'], true)
  assert.equal(option.legend.selected[vm.curveName(vm.curves[0])], true)
  assert.equal(option.series[0].lineStyle.type, 'dashed')
  assert.ok(option.series[7].lineStyle.width > option.series[1].lineStyle.width)
  assert.equal((option.tooltip.formatter(hoverItems).match(/margin-top:6px/g) || []).length, 2)
  vm.toggleComparison()
  assert.equal(vm.visibleCurveNumbers.length, 25)
  vm.study.topCandidates = [{ number: 27 }]
  assert.equal(vm.canCompareSelected, false)
  vm.toggleCurve(4)
  assert.equal(option.legend.selected['#4'], false)
  assert.equal(vm.visibleCurveNumbers.length, 24)
  assert.doesNotMatch(option.tooltip.formatter(hoverItems), /#4<|<Original>/)
  vm.selectCurves(true)
  assert.deepEqual([...vm.visibleCurveNumbers], [4])
  assert.equal(option.legend.selected['#4'], true)
  vm.selectCurves(false)
  assert.equal(vm.visibleCurveNumbers.length, 25)
  assert.doesNotMatch(vm.comparisonHint, /storedCurves/)
  vm.study.comparisonCurves = vm.study.comparisonCurves.slice(0, 4)
  assert.match(vm.comparisonHint, /storedCurves.*"stored":3,"completed":24/)

  vm.study.topCandidates = [{ number: 2 }]
  vm.hiddenCurves = [2, 3]
  assert.equal(vm.comparingSelected, false)
  vm.hiddenCurves = [0, 3]
  assert.equal(vm.comparingSelected, false)
  vm.$nextTick = callback => callback()
  vm.view = 'live'
  component.watch.study.call(vm)
  assert.deepEqual([...vm.visibleCurveNumbers], [1, 2])
  vm.view = 'comparison'
  component.watch.study.call(vm)
  assert.deepEqual([...vm.visibleCurveNumbers], [0, 1, 2, 3])
  assert.equal(option.legend.selected['#3'], true)
})

test('diagnostic number colors distinguish negative, positive, zero and missing values', () => {
  const source = read('StrategyEvolution')
  const start = source.indexOf('    valueTone (')
  const end = source.indexOf('\n    },', start) + 7
  const tone = runInNewContext(`({${source.slice(start, end)}})`).valueTone
  assert.equal(tone(-19.98), 'metric-negative')
  assert.equal(tone(3.2), 'metric-positive')
  for (const value of [0, null, undefined, NaN, Infinity]) assert.equal(tone(value), 'metric-muted')
})

test('comparison controls and diagnostic explanations have matching placeholders in all eleven locales', () => {
  const keys = ['diagnosticTitle', 'detailsFor', 'curveCount', 'showAll', 'invertSelection', 'storedCurves', 'comparisonScope', 'dataSamples', 'candidateSearch', 'executionStats', 'nonAiBilling', 'candidateRanking', 'candidateScope', 'candidateSelected', 'candidateState.pruned', 'candidateState.unavailable', 'candidateState.inactive']
  assert.equal(Object.keys(evolutionMessages).length, 11)
  for (const messages of Object.values(evolutionMessages)) {
    for (const key of keys.map(key => `evolutionAi.${key}`)) {
      assert.ok(messages[key])
      assert.deepEqual((messages[key].match(/\{\w+\}/g) || []).sort(), (evolutionMessages['en-US'][key].match(/\{\w+\}/g) || []).sort())
    }
  }
})

const candidate = (number, values = {}) => ({
  number, params: { period: number + 5 }, searchScore: number * 2,
  components: { oosReturn: number, qualityScore: number, maxDrawdown: 10, validationActivity: 5, validationFolds: 1, positiveValidationFolds: 1, ...values }
})

test('pagination retains global ranks, bounds the last page, and resets when page size changes', async () => {
  const source = read('StrategyEvolution')
  const computed = source.match(/    pagedCandidates \(\) \{[^\n]+/)[0]
  const paged = runInNewContext(`({${computed}})`).pagedCandidates
  const change = method('StrategyEvolution', 'changeCandidatePage', 'valueTone')
  const methodsStart = source.indexOf('    changeCandidatePageSize (')
  const size = runInNewContext(`({${source.slice(methodsStart, source.indexOf('    valueTone (', methodsStart))}})`).changeCandidatePageSize
  let scrolls = 0
  const vm = { rankedCandidates: rankEvolutionCandidates({ trials: Array.from({ length: 24 }, (_, i) => candidate(i + 1)) }),
    candidatePage: 1, candidatePageSize: 10, $nextTick: async () => {}, $refs: { candidateCard: { scrollIntoView: () => { scrolls++ } } } }
  vm.changeCandidatePage = change.bind(vm)
  assert.deepEqual(Array.from(paged.call(vm), row => row.rank), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  await change.call(vm, 99)
  assert.equal(vm.candidatePage, 3)
  assert.deepEqual(Array.from(paged.call(vm), row => row.rank), [21, 22, 23, 24])
  size.call(vm, 3, 20)
  assert.equal(vm.candidatePage, 1)
  assert.equal(paged.call(vm).length, 20)
  await change.call(vm, 2)
  assert.equal(paged.call(vm).length, 4)
  assert.ok(scrolls >= 2)
})

test('full-period candidates rank on actual net backtest returns without inventing validation metrics', () => {
  const trials = [1, 2, 3].map(number => ({ number, evaluationMode: 'full', params: { period: number },
    backtestMetrics: { valid: 1, return: number * 10, activity: 8, sharpe: 1.2, winRate: 60 },
    components: { maxDrawdown: 5, qualityScore: number } }))
  const result = { evaluationMode: 'full', summary: { objective: 'return' }, trials }
  assert.equal(evolutionIsFullPeriod(result), true)
  assert.equal(evolutionIsFullPeriod({ summary: { oosReturn: 8 } }), false)
  const ranked = rankEvolutionCandidates(result)
  assert.deepEqual(ranked.map(row => [row.number, row.metrics.return, row.rank]), [[3, 30, 1], [2, 20, 2], [1, 10, 3]])
  assert.equal(evolutionCandidateMetrics(trials[0]).return, 10)
  assert.equal(evolutionCandidateMetrics(candidate(1)).return, 1)
})

test('new evaluation copy and period placeholders are complete across eleven locales', () => {
  const keys = ['fullPeriod', 'segmented', 'segmentedOption', 'modeHelp', 'fullPreflight', 'resultBasis', 'fullResultHelp', 'segmentedResultHelp',
    'backtestReturn', 'validationReturn', 'trainingReturn', 'pageRange', 'fullComparisonScope', 'fullScoreHelp', 'fullMcDetail', 'fullDsrDetail', 'fullPboDetail', 'parameterSelectionHelp']
  for (const messages of Object.values(evolutionMessages)) {
    for (const key of keys.map(key => `evolutionAi.${key}`)) {
      assert.ok(messages[key])
      assert.deepEqual((messages[key].match(/\{\w+\}/g) || []).sort(), (evolutionMessages['en-US'][key].match(/\{\w+\}/g) || []).sort())
    }
  }
})

test('parameter selection cannot exceed the limit and can swap in later definitions', () => {
  const source = read('StrategyEvolution')
  const start = source.indexOf('    toggleParameter (')
  const end = source.indexOf('    parameterStepMinimum (', start)
  const toggle = runInNewContext(`({${source.slice(start, end)}})`).toggleParameter
  const vm = {
    parameterSelectionLimit: 8,
    parameterEnabled: Object.fromEntries(Array.from({ length: 12 }, (_, index) => [`p${index}`, index < 8])),
    get selectedParameterCount () { return Object.values(this.parameterEnabled).filter(Boolean).length }
  }
  toggle.call(vm, 'p11', true)
  assert.equal(vm.parameterEnabled.p11, false)
  toggle.call(vm, 'p0', false)
  toggle.call(vm, 'p11', true)
  assert.equal(vm.selectedParameterCount, 8)
  assert.equal(vm.parameterEnabled.p11, true)
  assert.equal(vm.parameterEnabled.p0, false)
})

test('candidate table retains every trial, ranks beyond the shortlist, and does not rewrite the saved study', () => {
  const trials = Array.from({ length: 24 }, (_, index) => candidate(index + 1))
  const result = { summary: { objective: 'return' }, trials, topCandidates: trials.slice(0, 5), bestParams: trials[4].params }
  const before = JSON.stringify(result)
  const ranked = rankEvolutionCandidates(result)
  assert.equal(ranked.length, 24)
  assert.deepEqual(ranked.map(row => row.number), Array.from({ length: 24 }, (_, index) => 24 - index))
  assert.deepEqual(ranked.map(row => row.rank), Array.from({ length: 24 }, (_, index) => index + 1))
  assert.equal(JSON.stringify(result), before)
  assert.equal(ranked[0].validationState, 'complete')
  assert.equal(rankEvolutionCandidates(null).length, 0)
  assert.equal(rankEvolutionCandidates({ topCandidates: [trials[0]] }).length, 1)
})

test('candidate ranking follows the saved objective and gives equal objective results equal ranks', () => {
  const trials = [candidate(1, { oosReturn: 2, qualityScore: 75, maxDrawdown: 15 }), candidate(2, { oosReturn: 5, qualityScore: 50, maxDrawdown: 8 }), candidate(3, { oosReturn: 5, qualityScore: 60, maxDrawdown: 2 })]
  const returns = rankEvolutionCandidates({ trials, summary: { objective: 'return' } })
  assert.deepEqual(returns.map(row => [row.number, row.rank, row.validationTieCount]), [[3, 1, 2], [2, 1, 2], [1, 3, 1]])
  const balanced = rankEvolutionCandidates({ trials, config: { objective: 'balanced' } })
  assert.deepEqual(balanced.map(row => row.number), [1, 3, 2])
  const drawdown = rankEvolutionCandidates({ trials: [...trials, candidate(4, { oosReturn: -1, maxDrawdown: 1 })], summary: { objective: 'drawdown' } })
  assert.deepEqual(drawdown.map(row => row.number), [3, 2, 1, 4])
  assert.equal(evolutionObjective({ summary: { objective: 'balanced' }, config: { objective: 'return' } }), 'balanced')
})

test('pruned, inactive and missing validation trials stay visible without a completed rank', () => {
  const result = { trials: [
    candidate(1, { oosReturn: -5 }),
    { ...candidate(2, { oosReturn: 200 }), pruned: true },
    candidate(3, { oosReturn: 0, validationActivity: 0 }),
    candidate(4, { oosReturn: null }),
    { number: 5, params: {}, pruned: true }
  ] }
  const ranked = rankEvolutionCandidates(result)
  assert.equal(ranked.length, 5)
  assert.equal(ranked[0].number, 1)
  assert.equal(ranked[0].rank, 1)
  assert.equal(ranked.find(row => row.number === 3).validationState, 'inactive')
  assert.equal(ranked.find(row => row.number === 4).validationState, 'unavailable')
  assert.equal(ranked.find(row => row.number === 5).validationState, 'pruned')
  assert.ok(ranked.slice(1).every(row => row.rank === null && row.validationTieCount === 0))
})
