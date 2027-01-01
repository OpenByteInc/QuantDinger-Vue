import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { fileURLToPath } from 'node:url'

const source = fs.readFileSync(
  fileURLToPath(new URL('../../src/views/strategy-ide/index.vue', import.meta.url)),
  'utf8'
)

test('strategy source picker exposes a localized search field and filters the rendered list', () => {
  assert.match(source, /v-model="strategySearchQuery"/)
  assert.match(source, /:placeholder="\$t\('strategyCenter\.console\.searchPlaceholder'\)"/)
  assert.match(source, /v-else-if="!filteredScriptOptions\.length"[\s\S]*?strategyIde\.marketPicker\.empty/)
  assert.match(source, /v-for="item in filteredScriptOptions"/)
  assert.match(source, /filteredScriptOptions \(\)[\s\S]*?strategySearchQuery[\s\S]*?optionLabel/)
})

test('personal drafts can save and configure a run directly, including edits with no backtest history', async () => {
  const body = (start, end) => source.slice(source.indexOf(start), source.indexOf(end))
  const code = [
    body('    validateScriptCode ()', '    async verifyScriptCode ('),
    body('    async saveScript (', '    async saveHiddenScriptParams ('),
    body('    async createLiveFromScript ()', '    openVersionDrawer ()')
  ].join('\n')
  assert.match(source, /class="script-live-button"\s+type="primary"[\s\S]*?@click="createLiveFromScript"/)
  assert.match(source, /@click="openBacktestCenter\(\)"/)
  for (const existing of [false, true]) {
    const events = []
    const save = async id => {
      events.push(id ? 'update' : 'create')
      return { code: 1, data: { id: id || 51 } }
    }
    const methods = runInNewContext('({' + code + '})', {
      createScriptSource: () => save(), updateScriptSource: save
    })
    const vm = {
      ...methods,
      currentSourceId: existing ? 72 : null, hasUnsavedScriptChanges: true,
      currentAssetType: existing ? 'portfolio_strategy' : 'script',
      scriptCode: 'def handle_data(context, data): pass',
      buildPayload () { return { code: this.scriptCode } },
      getScriptSourceId: source => source.id,
      loadSources: async () => {},
      async openSource (id) { this.currentSourceId = id },
      $router: { push: async route => events.push([route.path, route.query.mode, route.query.sourceId]) },
      $message: { warning: () => events.push('warning'), error: () => events.push('error') },
      text: {}
    }
    await vm.createLiveFromScript()
    assert.deepEqual(events, [existing ? 'update' : 'create', ['/strategy-center', 'create', existing ? '72' : '51']])
    vm.scriptCode = ''
    await vm.createLiveFromScript()
    assert.equal(events.length, 3)
    assert.equal(events[2], 'warning')
  }
})
