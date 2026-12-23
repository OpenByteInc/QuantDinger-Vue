import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

const view = read('src/views/strategy-ide/index.vue')

test('reactivating the cached strategy tab reopens the pending indicator conversion', () => {
  const activated = view.match(/activated \(\) \{[\s\S]*?\n {2}\},/)
  assert.ok(activated, 'strategy IDE should declare an activated hook')
  assert.match(activated[0], /applyIndicatorConvertRouteOnActivate\(\)/)
})

test('the same conversion request is only applied once', () => {
  assert.match(view, /indicatorConvertRouteSignature \(\) \{/)
  assert.match(view, /applyIndicatorConvertRouteOnce \(\) \{[\s\S]{0,300}?this\._appliedIndicatorConvertSignature = signature/)
  assert.match(
    view,
    /applyIndicatorConvertRouteOnActivate \(\) \{[\s\S]*?signature === this\._appliedIndicatorConvertSignature\) return/
  )
})

test('in-place navigation to a new convert request also opens the modal', () => {
  assert.match(view, /'\$route\.query\.convert_key' \(\) \{\n\s+this\.applyIndicatorConvertRouteOnActivate\(\)/)
})
