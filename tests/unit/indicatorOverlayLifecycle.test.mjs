import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import { computed, reactive, ref, set, unref } from 'vue'

const source = fs.readFileSync(new URL('../../src/views/indicator-analysis/components/KlineChart.vue', import.meta.url), 'utf8')

test('replay indicator drafts react to edits and only commit the selected instance on confirmation', () => {
  const ema = { id: 'ema', instanceId: 'second', params: { length: 20 }, style: { color: '#2962ff', lineWidth: 2 } }
  const macd = { id: 'macd', instanceId: 'other' }
  const events = []
  const context = vm.createContext({
    computed, reactive, ref, unref,
    props: { activeIndicators: [{ ...ema, instanceId: 'first' }, ema, macd] },
    getIndicatorColor: () => '#2962ff',
    emit: (name, payload) => events.push([name, payload])
  })
  const definitions = source.slice(source.indexOf('    const indicatorButtons ='), source.indexOf('    const indicatorEditorModalWrapClass ='))
  const start = source.indexOf('    const openIndicatorEditor =')
  const actions = source.slice(start, source.indexOf('    const {', start))
  vm.runInContext(`${definitions}\n${actions}
    this.open = openIndicatorEditor
    this.cancel = closeIndicatorEditor
    this.apply = applyIndicatorEditor
    this.form = () => unref(indicatorEditorForm)`, context)

  context.open(ema)
  const displayed = computed(() => {
    const draft = context.form()
    return [draft.length, draft._styleColor, draft._styleLineWidth]
  })
  assert.deepEqual(displayed.value, [20, '#2962ff', 2])
  set(context.form(), 'length', 35)
  set(context.form(), '_styleColor', '#118844')
  set(context.form(), '_styleLineWidth', 4)
  assert.deepEqual(displayed.value, [35, '#118844', 4])
  assert.equal(ema.params.length, 20)
  assert.equal(events.length, 0)
  context.apply()
  assert.equal(events.length, 1)
  const [name, { action, indicator }] = events[0]
  assert.equal(name, 'indicator-toggle')
  assert.equal(action, 'update')
  assert.equal(indicator.instanceId, 'second')
  assert.equal(indicator.params.length, 35)
  assert.equal(indicator.style.color, '#118844')
  assert.equal(indicator.style.lineWidth, 4)

  context.open(macd)
  assert.equal(context.form().length, undefined)
  set(context.form(), 'fast', 10)
  context.cancel()
  context.open(macd)
  assert.equal(context.form().fast, 12)
  assert.equal(events.length, 1)
})

test('indicator overlay groups can be removed independently from other chart overlays', () => {
  const start = source.indexOf('    const removeIndicatorOverlayGroup =')
  const end = source.indexOf('    const clearQuickTradePositionOverlays =', start)
  const removed = []
  const context = vm.createContext({
    chartRef: { value: { removeOverlay: filter => removed.push(filter) } }
  })
  vm.runInContext(`${source.slice(start, end)}\nthis.removeGroup = removeIndicatorOverlayGroup`, context)

  context.removeGroup('qd-indicator-runtime-7')
  assert.equal(removed.length, 1)
  assert.equal(removed[0].groupId, 'qd-indicator-runtime-7')
})

test('indicator changes clear the active runtime group before rendering the replacement', () => {
  const watcherStart = source.indexOf('    watch(getIndicatorConfigSignature')
  const watcherEnd = source.indexOf('    watch(() => props.quickTradePositions', watcherStart)
  const watcher = source.slice(watcherStart, watcherEnd)

  assert.match(watcher, /removeIndicatorOverlayGroup\(activeIndicatorOverlayGroupId\)/)
  assert.match(watcher, /activeIndicatorOverlayGroupId = ''/)
  assert.match(watcher, /updateIndicators\(\{ force: true \}\)/)
})

test('indicator signals and layers share a cycle-scoped runtime group', () => {
  assert.match(source, /const nextIndicatorOverlayGroupId = `qd-indicator-runtime-\$\{renderCycleId\}`/)
  assert.match(source, /groupId: renderingIndicatorOverlayGroupId \|\| overlayConfig\.groupId/)
  assert.match(source, /name: 'signalTag',[\s\S]*?groupId: renderingIndicatorOverlayGroupId \|\| undefined/)
  assert.match(source, /removeIndicatorOverlayGroup\(previousIndicatorOverlayGroupId\)/)
  assert.match(source, /activeIndicatorOverlayGroupId = nextIndicatorOverlayGroupId/)
})
