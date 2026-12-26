import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

const chart = read('src/views/indicator-analysis/components/KlineChart.vue')

function drawingTools () {
  const overlays = new Map()
  const active = { value: null }
  let sequence = 0
  const api = {
    createOverlay (options) {
      const id = 'draw-' + ++sequence
      overlays.set(id, { ...options, id })
      return id
    },
    removeOverlay (filter) {
      for (const [id, overlay] of overlays) {
        if (id === filter || (filter?.groupId && overlay.groupId === filter.groupId)) {
          overlays.delete(id)
          overlay.onRemoved?.({ overlay })
        }
      }
    }
  }
  const start = chart.indexOf('    const drawingGroupId =')
  const end = chart.indexOf('    const toggleIndicator =', start)
  assert.ok(start >= 0 && end > start)
  const create = new Function('chartRef', 'activeDrawingTool', 'getMeasureOverlayTheme',
    chart.slice(start, end) + ';return {selectDrawingTool, clearAllDrawings, shiftMeasurePointerDownHandler}')
  const tools = create({ value: api }, active, () => ({ color: 'test' }))
  return { ...tools, overlays, active, api }
}

test('finishing keeps a drawing, reselecting cancels only the unfinished shape', () => {
  const { selectDrawingTool, active, overlays } = drawingTools()
  selectDrawingTool('line')
  const line = overlays.get('draw-1')
  line.onDrawEnd({ overlay: line })
  assert.equal(active.value, null)
  selectDrawingTool('rectangle')
  selectDrawingTool('rectangle')
  assert.equal(active.value, null)
  assert.deepEqual([...overlays.keys()], [line.id])
})

test('switching tools cancels the old overlay and ignores late callbacks from it', () => {
  const { selectDrawingTool, active, overlays, api } = drawingTools()
  selectDrawingTool('line')
  const line = overlays.get('draw-1')
  selectDrawingTool('measure')
  assert.equal(overlays.has(line.id), false)
  const measure = overlays.get('draw-2')
  assert.equal(measure.name, 'priceRangeMeasure')
  assert.equal(measure.styles.color, 'test')
  line.onDrawEnd({ overlay: line })
  assert.equal(active.value, 'measure')
  api.removeOverlay(measure.id)
  assert.equal(active.value, null)
})

test('clear removes pending and completed drawings without touching signal and position overlays', () => {
  const { selectDrawingTool, clearAllDrawings, active, overlays } = drawingTools()
  overlays.set('signal', { groupId: 'qd-indicator-runtime-7' })
  overlays.set('position', { groupId: 'quick-trade' })
  selectDrawingTool('measure')
  const measure = overlays.get('draw-1')
  measure.onDrawEnd({ overlay: measure })
  assert.equal(active.value, null)
  selectDrawingTool('line')
  clearAllDrawings()
  assert.equal(active.value, null)
  assert.deepEqual([...overlays.keys()], ['signal', 'position'])
})

test('shift measurement shares the toolbar lifecycle and ignores repeated pointer downs', () => {
  const { shiftMeasurePointerDownHandler, active, overlays } = drawingTools()
  const click = { button: 0, shiftKey: true }
  shiftMeasurePointerDownHandler({ ...click, shiftKey: false })
  assert.equal(overlays.size, 0)
  shiftMeasurePointerDownHandler(click)
  shiftMeasurePointerDownHandler(click)
  assert.equal(overlays.size, 1)
  assert.equal(active.value, 'measure')
  const measure = overlays.get('draw-1')
  measure.onDrawEnd({ overlay: measure })
  assert.equal(active.value, null)
})

test('only klinecharts 9 action types are subscribed', () => {
  const subscribed = [...chart.matchAll(/subscribeAction\('([^']+)'/g)].map(match => match[1])
  const supported = new Set([
    'onDataReady',
    'onZoom',
    'onScroll',
    'onVisibleRangeChange',
    'onTooltipIconClick',
    'onCrosshairChange',
    'onCandleBarClick',
    'onPaneDrag'
  ])
  assert.deepEqual(subscribed.filter(name => !supported.has(name)), [])
})
