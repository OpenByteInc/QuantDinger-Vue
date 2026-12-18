import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import postcss from 'postcss'
import themeColor from '../../src/components/SettingDrawer/themeColor.js'

const componentPath = fileURLToPath(
  new URL('../../src/components/SettingDrawer/SettingDrawer.vue', import.meta.url)
)
const source = fs.readFileSync(componentPath, 'utf8')

async function themeRules (color) {
  const previousDocument = globalThis.document
  const style = { textContent: '' }
  globalThis.document = {
    documentElement: { style: { setProperty () {} } },
    getElementById: () => style
  }
  try {
    await themeColor.changeColor(color)
    return postcss.parse(style.textContent).nodes.filter(node => node.type === 'rule')
  } finally {
    if (previousDocument === undefined) delete globalThis.document
    else globalThis.document = previousDocument
  }
}

test('theme accent text never overrides the filled radio foreground in first, hover or focus states', async () => {
  for (const color of ['#52c41a', '#1890ff', '#ff4d4f', '#e6e6e6', '#303030', '#722ed1', '#f5222d', '#fa541c', '#faad14', '#13c2c2', '#2f54eb']) {
    const ink = ['#e6e6e6', '#faad14', '#13c2c2', '#52c41a'].includes(color) ? '#0d0d0d' : '#fff'
    const rules = await themeRules(color)
    const root = rules.find(rule => rule.selector === ':root')
    const fill = root.nodes.find(node => node.prop === '--primary-fill').value
    assert.equal(root.nodes.find(node => node.prop === '--primary-color').value, color)
    assert.equal(root.nodes.find(node => node.prop === '--primary-foreground').value, ink)
    const primary = rules.find(rule => rule.selectors.includes('.ant-tag-checkable-checked') && rule.selectors.some(s => s.startsWith('.ant-btn-primary')) && rule.nodes.some(n => n.prop === 'background-color'))
    assert.equal(primary.nodes.find(node => node.prop === 'background-color').value, fill)
    const accentSelectors = rules
      .filter(rule => rule.nodes.some(node => node.prop === 'color' && [color, 'var(--primary-text)'].includes(node.value)))
      .flatMap(rule => rule.selectors)
      .filter(selector => selector.includes('.ant-radio-button-wrapper'))
    assert.deepEqual(accentSelectors, [
      '.ant-radio-button-wrapper:not(.ant-radio-button-wrapper-checked):not(.ant-radio-button-wrapper-disabled):hover'
    ])

    const filled = rules.find(rule => rule.selector === '.ant-radio-button-wrapper-checked:not(.ant-radio-button-wrapper-disabled)')
    assert.ok(filled, 'one shared checked rule covers first-child, hover and focus without raising specificity')
    for (const [property, value] of [['background-color', fill], ['color', ink]]) {
      const declaration = filled.nodes.find(node => node.prop === property)
      assert.equal(declaration?.value, value)
      assert.equal(declaration?.important, true)
    }
  }
})

test('accent labels and filled controls keep at least 4.5:1 contrast including hover and pressed states', async () => {
  const brightness = hex => {
    if (hex === '#fff') return 1.05
    const [r, g, b] = hex.slice(1).match(/../g).map(channel => {
      const x = parseInt(channel, 16) / 255
      return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05
  }
  for (const color of ['#e6e6e6', '#303030', '#f5222d', '#fa541c', '#faad14', '#13c2c2', '#52c41a', '#1890ff', '#2f54eb', '#722ed1']) {
    const rules = await themeRules(color)
    const token = name => rules.find(rule => rule.selector === ':root').nodes.find(node => node.prop === name).value
    const ink = brightness(token('--primary-foreground'))
    for (const state of ['--primary-fill', '--primary-color-hover', '--primary-color-active']) {
      const surface = brightness(token(state))
      assert.ok(Math.max(ink, surface) / Math.min(ink, surface) >= 4.5, color + ' ' + state)
    }
    const accent = selector => rules.find(rule => rule.selector === selector).nodes.find(node => node.prop === '--primary-text').value
    assert.ok(brightness('#f4f4f4') / brightness(accent(':root')) >= 4.5, color)
    assert.ok(brightness(accent('body.dark, body.realdark')) / brightness('#292929') >= 4.5, color)
  }
})

test('selected radio labels inherit their wrapper color for both solid and tinted controls', () => {
  const theme = fs.readFileSync(new URL('../../src/components/SettingDrawer/themeColor.js', import.meta.url), 'utf8')
  const editor = fs.readFileSync(new URL('../../src/views/strategy-center/components/LiveStrategyEditor.vue', import.meta.url), 'utf8')
  assert.match(theme, /\.ant-radio-button-wrapper-checked:not\(\.ant-radio-button-wrapper-disabled\) \{[\s\S]*?color: \$\{ink\} !important;/)
  assert.match(theme, /\.ant-radio-button-wrapper-checked:not\(\.ant-radio-button-wrapper-disabled\) > span,[\s\S]*?:focus-within > span \{\s*color: inherit !important;/)
  assert.match(editor, /\.strategy-runtime-product \.ant-radio-button-wrapper-checked[^\{]*\{[^}]*color: var\(--primary-text\) !important;/)
})

test('asset heading icon inherits the workspace glyph contrast without a white override', () => {
  const asset = fs.readFileSync(new URL('../../src/views/asset-overview/style.css', import.meta.url), 'utf8')
  const details = fs.readFileSync(new URL('../../src/styles/workspace-details.less', import.meta.url), 'utf8')
  assert.doesNotMatch(asset, /\.qd-page-heading__icon\s*\{[^}]*color:\s*(?:white|#fff)/i)
  assert.match(details, /color: var\(--glyph-fill, var\(--primary-text, var\(--qd-text\)\)\)/)
})

test('dark setting drawer uses the app black surface from its own theme state', () => {
  assert.match(source, /:class="\{ 'setting-drawer--dark': isDarkDrawer \}"/)
  assert.match(source, /&\.setting-drawer--dark \{[\s\S]*?--setting-drawer-bg: var\(--qd-side\);/)
  assert.match(source, /background: var\(--setting-drawer-bg\) !important;/)
  assert.match(source, /--setting-drawer-panel: var\(--qd-surface\);/)
  assert.match(source, /return resolvePrimaryColor\(this\.currentPrimaryColor, theme\)/)
  assert.doesNotMatch(source, /--setting-drawer-bg: #11161c;/)
  assert.doesNotMatch(source, /background: #171717 !important;/)
})

test('setting drawer uses a responsive desktop width and keeps page style labels on one line', () => {
  assert.match(source, /:width="drawerWidth"/)
  assert.match(source, /drawerWidth \(\) \{\s*return this\.isMobile \? '100%' : 380\s*\}/)
  assert.match(source, /> span:not\(\.appearance-preview\) \{[\s\S]*?font-weight: 600;[\s\S]*?white-space: nowrap;/)
  assert.doesNotMatch(source, /> span:not\(\.appearance-preview\) \{[\s\S]*?text-overflow: ellipsis;/)
})
