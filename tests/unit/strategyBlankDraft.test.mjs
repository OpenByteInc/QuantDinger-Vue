import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import onboardingMessages from '../../src/locales/strategy-onboarding-overrides.js'

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

test('new strategy drafts start with a genuinely empty editor', () => {
  const workspace = read('src/views/strategy-ide/index.vue')
  const editor = read('src/views/strategy-ide/components/StrategyEditor.vue')

  assert.match(workspace, /const EMPTY_DRAFT_CODE = ''/)
  assert.match(workspace, /scriptCode: EMPTY_DRAFT_CODE/)
  assert.match(workspace, /createNewDraft[\s\S]*this\.scriptCode = EMPTY_DRAFT_CODE/)
  assert.match(workspace, /String\(source\.code \|\| ''\)/)

  assert.match(editor, /value: String\(this\.value \|\| ''\)/)
  assert.match(editor, /loadBlankTemplate[\s\S]*this\.setCode\(''\)/)
  assert.doesNotMatch(editor, /_getDefaultCode/)
  assert.doesNotMatch(editor, /My Custom Strategy/)
  assert.doesNotMatch(editor, /single_ma_regime/)
})

test('the starter replaces the empty editor and uses the configured catalog and marketplace', () => {
  const workspace = read('src/views/strategy-ide/index.vue')
  const editor = read('src/views/strategy-ide/components/StrategyEditor.vue')
  const starter = read('src/views/strategy-ide/components/StrategyStart.vue')

  assert.match(workspace, /:first-run-empty="showStrategyOnboarding"/)
  assert.match(workspace, /showStrategyOnboarding \(\)[\s\S]*this\.scriptOptions\.length === 0/)
  assert.match(workspace, /createNewDraft\(\{ openTemplate: false, showOnboarding: true \}\)/)
  assert.match(workspace, /@start-ai="handleStrategyStartAi"/)
  assert.match(workspace, /<a-button class="ide-icon-btn" @click="createNewDraft\(\{ openTemplate: true \}\)">\s*<a-icon type="plus"/)

  assert.match(editor, /<strategy-start\s+v-if="isStarting"/)
  assert.match(editor, /v-show="!isStarting"\s+class="editor-layout"/)
  assert.match(editor, /@template="loadTemplate\(\$event, \{ focusParams: true \}\)"/)
  assert.match(editor, /this\.visibleTemplates\.map/)
  assert.match(starter, /v-for="\(item, index\) in templates\.slice\(0, 3\)"/)
  assert.match(starter, /@click="\$emit\('template', item\.key\)"/)
  assert.match(starter, /v-if="marketplace".*@click="\$emit\('market'\)"/)
  assert.match(starter, /v-if="!portfolio".*@click="\$emit\('robot'\)"/)
  assert.match(starter, /@click="\$emit\('retry'\)"/)
  assert.match(starter, /strategyIde\.onboarding\.aiTitle/)
  assert.match(starter, /strategyIde\.onboarding\.blankTitle/)
  assert.match(editor, /class="template-card template-card--blank"/)
  assert.match(editor, /grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/)
  assert.doesNotMatch(editor, /:title="\$t\('trading-assistant\.editor\.templateTab'\)"/)

  for (const [locale, messages] of Object.entries(onboardingMessages)) {
    for (const key of Object.keys(onboardingMessages['en-US'])) {
      assert.ok(messages[key]?.trim(), locale + ' ' + key)
    }
  }
})

test('a failed lookup cannot create a new draft, and saved portfolios remain discoverable', async () => {
  const page = read('src/views/strategy-ide/index.vue')
  const init = new Function('return ({' + page.slice(page.indexOf('    async initPage ()'), page.indexOf('    async loadSources ()')) + '}).initPage')()
  const opened = []
  const vm = {
    loadSources: async () => false,
    isIndicatorConvertRoute: () => false,
    isDraftRoute: () => false,
    hasCopilotScriptDraft: () => false,
    getInitialRouteSourceId: () => '',
    getRouteAssetType () { return this.$route.query.assetType || 'script' },
    $route: { query: {} },
    get scriptOptions () { return this.allScriptOptions.filter(item => item.asset_type === this.currentAssetType) },
    allScriptOptions: [{ id: 'portfolio', asset_type: 'portfolio_strategy' }],
    openSource (id) {
      assert.equal(this.sourceState, 'loading')
      opened.push(id)
      return !this.failDetail
    },
    createNewDraft: options => opened.push(options),
    applyIndicatorConvertRouteOnce () {}
  }
  await init.call(vm)
  assert.equal(vm.sourceState, 'failed')
  assert.deepEqual(opened, [])
  vm.loadSources = async () => true
  await init.call(vm)
  assert.deepEqual(opened, ['portfolio'])
  assert.equal(vm.sourceState, 'ready')
  vm.allScriptOptions.unshift({ id: 'single', asset_type: 'script' })
  vm.$route.query.assetType = 'portfolio_strategy'
  vm.failDetail = true
  await init.call(vm)
  assert.equal(vm.sourceState, 'failed')
  assert.deepEqual(opened, ['portfolio', 'portfolio'])
  vm.failDetail = false
  await init.call(vm)
  assert.equal(vm.sourceState, 'ready')
  assert.deepEqual(opened, ['portfolio', 'portfolio', 'portfolio'])
  vm.allScriptOptions = []
  await init.call(vm)
  assert.equal(vm.currentAssetType, 'portfolio_strategy')
  assert.deepEqual(opened.at(-1), { openTemplate: false, showOnboarding: true })
})

test('only an explicit empty source list can start a new workspace', () => {
  const page = read('src/views/strategy-ide/index.vue')
  const extract = new Function('return ({' + page.slice(page.indexOf('    extractSources (res)'), page.indexOf('    getInitialRouteSourceId ()')) + '}).extractSources')()
  assert.deepEqual(extract({ data: [] }), [])
  assert.deepEqual(extract({ data: { items: [] } }), [])
  assert.throws(() => extract.call({ text: { loadScriptsFailed: 'invalid response' } }, { data: null }), /invalid response/)
  assert.throws(() => extract.call({ text: { loadScriptsFailed: 'failure' } }, { code: 0, data: { items: [] } }), /failure/)
})

test('starter cards distinguish template instruments and avoid assigning a single stock to a portfolio', async () => {
  const { extractStrategyRuntimeContractFromCode } = await import('../../src/views/strategy-ide/components/scriptTemplateCatalog.js')
  const page = read('src/views/strategy-ide/components/StrategyStart.vue').replaceAll('\r\n', '\n')
  const summary = new Function('extractStrategyRuntimeContractFromCode', 'return ({' +
    page.slice(page.indexOf('    templateSummary (item)'), page.indexOf('\n  }\n}\n</script>')) +
    '}).templateSummary')(extractStrategyRuntimeContractFromCode)
  const vm = { portfolio: false, $t: key => key.split('.').pop() }
  const item = { code: 'g.symbol = "USStock:SPY"\ncontext.subscribe(frequency="1d")', params: 2 }
  assert.equal(summary.call(vm, item), 'SPY · 1d')
  item.code = 'g.symbol = "Crypto:BTC/USDT@swap"\ncontext.subscribe(frequency="1h")'
  assert.equal(summary.call(vm, item), 'BTC/USDT · swap · 1h')
  vm.portfolio = true
  assert.equal(summary.call(vm, item), 'paramsTab · 2')
})

test('opening a template keeps its own instrument and frequency until the user applies settings', () => {
  const editor = read('src/views/strategy-ide/components/StrategyEditor.vue')
  const template = { key: 'daily', code: 'USStock:SPY / 1d' }
  const methods = editor.slice(editor.indexOf('    loadTemplate (key,'), editor.indexOf('    resetTemplateParams ()'))
  const bind = new Function('getScriptTemplateByKey', 'buildTemplateParamValues', 'buildTemplateCode',
    'applyStrategyRuntimeConfigToCode', 'return ({' + methods + '})')
  const vm = {
    ...bind(() => template, () => ({}), tpl => tpl.code, (_, config) => config.symbol),
    selectedTemplate: template,
    activeParamTemplate: template,
    assetType: 'script',
    runtimeConfig: { symbol: 'BTC/USDT' },
    value: '',
    scheduleEditorRefresh () {},
    $emit (name, value) { if (name === 'input') this.value = value }
  }
  vm.loadTemplate(template.key)
  assert.equal(vm.value, template.code)
  vm.applySelectedTemplateToCode({ silent: true })
  assert.equal(vm.value, 'BTC/USDT')
})
