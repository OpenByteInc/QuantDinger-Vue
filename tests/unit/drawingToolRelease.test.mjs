import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

const chart = read('src/views/indicator-analysis/components/KlineChart.vue')

test('a finished drawing releases the armed toolbar tool', () => {
  assert.match(chart, /const releaseDrawingTool = \(\) => \{[\s\S]*?activeDrawingTool\.value = null[\s\S]*?overrideOverlay\(null\)/)
  assert.match(chart, /name: overlayName,[\s\S]{0,160}?onDrawEnd: releaseDrawingTool/)
})

test('the shift-drag measure overlay releases the tool too', () => {
  assert.match(chart, /name: 'priceRangeMeasure',[\s\S]{0,200}?onDrawEnd: releaseDrawingTool/)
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
