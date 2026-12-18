import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import compiler from 'vue-template-compiler'
import strategyMessages from '../../src/locales/lang/strategy-v2.js'
import generatedMessages from '../../src/locales/generated-locale-overrides.js'

const view = readFileSync(new URL('../../src/views/backtest-center/index.vue', import.meta.url), 'utf8')
const navigation = readFileSync(new URL('../../src/views/backtest-center/ResearchModeTabs.vue', import.meta.url), 'utf8')
const styles = readFileSync(new URL('../../src/views/backtest-center/backtest-workspace.less', import.meta.url), 'utf8')

test('backtest tab names both strategy types without changing the existing route mode', () => {
  assert.match(navigation, /<a-radio-button value="portfolio">\{\{ \$t\('strategyV2.backtest.mode.portfolio'\) \}\}/)
  const expected = {
    'en-US': 'Strategy Backtest',
    'zh-CN': '策略回测',
    'zh-TW': '策略回測',
    'ar-SA': 'اختبار الاستراتيجية بأثر رجعي',
    'de-DE': 'Strategie-Backtest',
    'fr-FR': 'Backtest de stratégie',
    'ja-JP': '戦略バックテスト',
    'ko-KR': '전략 백테스트',
    'ru-RU': 'Бэктест стратегии',
    'th-TH': 'ทดสอบกลยุทธ์ย้อนหลัง',
    'vi-VN': 'Kiểm thử chiến lược'
  }
  for (const [language, label] of Object.entries(expected)) {
    const messages = { ...strategyMessages[language], ...generatedMessages[language] }
    assert.equal(messages['strategyV2.backtest.mode.portfolio'], label, language)
  }
})

test('source parameters are step three while factor settings remain step four', () => {
  const template = compiler.parseComponent(view).template.content
  const sections = template.match(/<section [^>]*class="config-section params-section[^"]*">[\s\S]*?<\/section>/g)
  assert.equal(sections.length, 2)
  const source = sections.find(section => section.includes('paramDefinitions.length'))
  const factor = sections.find(section => section.includes('factor-settings'))
  assert.match(source, /<span class="step-badge">3<\/span>/)
  assert.match(factor, /<span class="step-badge">4<\/span>/)
})

test('strategy evolution has one navigation entry, not a duplicate toolbar action', () => {
  const template = compiler.parseComponent(navigation).template.content
  assert.match(view, /<research-mode-tabs slot="navigation" v-model="mode" :disabled="workspaceBusy"/)
  assert.match(view, /<research-mode-tabs v-model="mode" :disabled="workspaceBusy"/)
  assert.deepEqual(compiler.compile(template).errors, [])
  assert.equal((template.match(/\$t\('strategyEvolution.tab'\)/g) || []).length, 1)
  assert.match(template, /<a-radio-button value="evolution">/)
})

test('toolbar statistics center their contents with a shared text line height', () => {
  assert.match(styles, /\.hero-stat \{[^}]*align-items: center;[^}]*line-height: 20px;[^}]*white-space: nowrap;/)
  assert.match(styles, /\.hero-stat strong \{[^}]*line-height: inherit;/)
})

test('the intro reuses existing saved runs and opens them without scheduling research', () => {
  const evolution = readFileSync(new URL('../../src/views/backtest-center/StrategyEvolution.vue', import.meta.url), 'utf8')
  for (const [source, action] of [[view, 'openRun(item)'], [evolution, 'openHistory(job)']]) {
    const recent = source.split('#recent>')[1].split('</template>')[0]
    assert.match(recent, /in history\.slice\(0, 4\)/)
    assert.ok(recent.includes(`@click="${action}"`))
  }
})

test('all three result views share a responsive summary based on the width available next to settings', () => {
  for (const component of ['PortfolioResult', 'FactorResearchWorkspace', 'StrategyEvolution']) {
    const source = readFileSync(new URL(`../../src/views/backtest-center/${component}.vue`, import.meta.url), 'utf8')
    assert.match(compiler.parseComponent(source).template.content, /class="[^"]*research-metrics"/)
  }
  assert.match(styles, /\.research-metrics \{\s*display: grid;\s*grid-template-columns: repeat\(6,/)
  assert.match(styles, /@container \(max-width: 710px\) \{\s*\.backtest-page.backtest-page \.research-metrics \{ grid-template-columns: repeat\(3,/)
})

test('empty-state universe link sits below its label instead of creating a second column', () => {
  assert.match(styles, /\.empty-preview-card > \.backtest-universe-preview \{[^}]*grid-column: 1;[^}]*grid-row: 2;/)
})

test('backtest, factor research and evolution share one intro with distinct icons', () => {
  const intro = readFileSync(new URL('../../src/views/backtest-center/WorkspaceIntro.vue', import.meta.url), 'utf8')
  const evolution = readFileSync(new URL('../../src/views/backtest-center/StrategyEvolution.vue', import.meta.url), 'utf8')
  for (const component of [intro, view, evolution]) {
    assert.deepEqual(compiler.compile(compiler.parseComponent(component).template.content).errors, [])
  }
  assert.match(view, /<workspace-intro[^>]*:mode="mode"/)
  assert.match(evolution, /<workspace-intro[^>]*mode="evolution"/)
  assert.match(intro, /:type="icons\[mode\]"/)
  assert.match(intro, /portfolio: 'line-chart', factor: 'experiment', evolution: 'branches'/)
  for (const key of ['form.method', 'form.objective', 'form.trials']) {
    assert.ok(evolution.split('<workspace-intro')[1].split('</workspace-intro>')[0].includes(key))
  }
})
