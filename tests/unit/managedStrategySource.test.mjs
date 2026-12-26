import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const code = readFileSync(new URL('../../src/api/strategy.js', import.meta.url), 'utf8')
  .replace(/^import .*$/gm, '').replace(/export function /g, 'function ')
const managed = { id: 1, name: 'AI', template_key: 'ai_investment' }
const normal = { id: 2, name: 'AI', asset_type: 'script' }
const portfolio = { id: 3, asset_type: 'portfolio_strategy' }
const api = data => runInNewContext(code + '\n;({getScriptSourceList, getScriptSourceDetail})', {
  request: async () => ({ code: 1, data }), i18n: { t: key => key }
})

test('all source pickers omit only managed templates, including on older servers', async () => {
  const items = [managed, normal, portfolio, { id: 4, templateKey: 'ai_investment' }]
  assert.deepEqual((await api({ items }).getScriptSourceList()).data.items, [normal, portfolio])
  assert.deepEqual((await api(items).getScriptSourceList()).data, [normal, portfolio])
  assert.equal((await api(null).getScriptSourceList()).data, null)
  assert.equal((await api(normal).getScriptSourceDetail(2)).data, normal)
  await assert.rejects(api(managed).getScriptSourceDetail(1), /sourceNotFound/)
})

function viewMethods (path, start, end, scope) {
  const source = readFileSync(new URL(`../../src/views/${path}.vue`, import.meta.url), 'utf8')
  const offset = source.indexOf(start)
  const limit = source.indexOf(end, offset)
  assert.ok(offset >= 0 && limit > offset)
  return runInNewContext('({' + source.slice(offset, limit) + '})', scope)
}

test('the strategy editor never opens managed code from a saved URL, even with an empty library', async () => {
  for (const items of [[managed], [managed, normal, portfolio]]) {
    const options = viewMethods('strategy-ide/index', '    allScriptOptions ()', '    filteredScriptOptions ()')
    const methods = viewMethods('strategy-ide/index', '    async initPage ()', '    async openSource (', api({ items }))
    const editor = {
      ...methods, $route: { query: { sourceId: '1' } },
      get allScriptOptions () { return options.allScriptOptions.call(this) },
      get scriptOptions () { return options.scriptOptions.call(this) },
      applyIndicatorConvertRouteOnce () {},
      createNewDraft () { this.opened = 'draft' },
      async openSource (id) { this.opened = id; return true }
    }
    await editor.initPage()
    assert.equal(editor.sourceState, 'ready')
    assert.equal(editor.opened, items.length === 1 ? 'draft' : '2')
    assert.equal(editor.allScriptOptions.length, items.length - 1)
  }
})

test('switching an evolution URL only selects an available strategy', () => {
  const watcher = viewMethods('backtest-center/StrategyEvolution', '    initialSourceId (value)', '    form: { handler:')
  const selected = []
  const page = { form: { sourceId: 3 }, sources: [normal, portfolio], selectSource: id => selected.push(id) }
  watcher.initialSourceId.call(page, '1')
  assert.equal(page.form.sourceId, 3)
  watcher.initialSourceId.call(page, '2')
  assert.deepEqual(selected, [2])
})

test('a managed source cannot be preselected for a regular deployment', async () => {
  const methods = viewMethods('strategy-center/components/LiveStrategyEditor',
    '    async initialize ()', '    onSourceDropdownVisibleChange (', api({ items: [managed, normal] }))
  const loaded = []
  const page = {
    ...methods, defaultModel: () => ({ scriptSourceId: '1' }),
    loadNotifications () {}, loadCredentials () {}, loadSourceDetail: id => loaded.push(id)
  }
  await page.initialize()
  assert.equal(page.model.scriptSourceId, '')
  page.defaultModel = () => ({ scriptSourceId: '2' })
  await page.initialize()
  assert.deepEqual(loaded, ['2'])
})
