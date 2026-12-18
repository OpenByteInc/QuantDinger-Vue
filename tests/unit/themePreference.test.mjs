import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { fileURLToPath } from 'node:url'
import defaultSettings, { resolvePrimaryColor } from '../../src/config/defaultSettings.js'
import { dingerPalette } from '../../src/components/DingerChart/palette.mjs'

const preferencePath = fileURLToPath(new URL('../../src/utils/themePreference.js', import.meta.url))
const preferenceSource = fs.readFileSync(preferencePath, 'utf8')
const bootstrapPath = fileURLToPath(new URL('../../src/core/bootstrap.js', import.meta.url))
const bootstrapSource = fs.readFileSync(bootstrapPath, 'utf8')
const appStorePath = fileURLToPath(new URL('../../src/store/modules/app.js', import.meta.url))
const appStoreSource = fs.readFileSync(appStorePath, 'utf8')
const layoutPath = fileURLToPath(new URL('../../src/layouts/BasicLayout.vue', import.meta.url))
const layoutSource = fs.readFileSync(layoutPath, 'utf8')
const drawerPath = fileURLToPath(new URL('../../src/components/SettingDrawer/SettingDrawer.vue', import.meta.url))
const drawerSource = fs.readFileSync(drawerPath, 'utf8')
const indexPath = fileURLToPath(new URL('../../index.html', import.meta.url))
const indexSource = fs.readFileSync(indexPath, 'utf8')

test('the initial loading screen and workspace share the light silver default', () => {
  assert.equal(defaultSettings.navTheme, 'light')
  assert.equal(defaultSettings.primaryColor, '#E6E6E6')
  assert.equal(resolvePrimaryColor(undefined, defaultSettings.navTheme), '#303030')
  assert.equal(resolvePrimaryColor(undefined, 'realdark'), '#E6E6E6')
  assert.equal(resolvePrimaryColor('#e6e6e6', 'light'), '#303030')
  for (const theme of ['light', 'realdark']) {
    assert.equal(resolvePrimaryColor('#1890FF', theme), '#1890FF')
    assert.equal(resolvePrimaryColor('#13C2C2', theme), '#13C2C2')
  }
  assert.ok(indexSource.includes(`var theme = '${defaultSettings.navTheme}'`))
  assert.ok(indexSource.includes(`var accent = '${defaultSettings.primaryColor}'`))
  assert.match(preferenceSource, /return DEFAULT_PRIMARY_COLOR/)
})

test('Dinger controls and path stay neutral while gains and losses remain distinct', () => {
  for (const theme of ['realdark', 'light']) {
    const palette = dingerPalette(resolvePrimaryColor(null, theme), theme === 'light')
    for (const value of [palette.css['--dg-active'], palette.css['--dg-fill'], palette.path]) {
      assert.match(value, /^#([0-9a-f]{2})\1\1$/)
    }
    assert.notEqual(palette.surface.up, palette.surface.down)
    assert.notEqual(palette.upText, palette.downText)
  }
})

test('theme color uses a durable namespaced preference with legacy fallback', () => {
  assert.match(preferenceSource, /THEME_COLOR_STORAGE_KEY = 'qd-ui-primary-color'/)
  assert.match(preferenceSource, /storage\.get\(THEME_COLOR_STORAGE_KEY\)/)
  assert.match(preferenceSource, /storage\.get\(TOGGLE_COLOR\)/)
  assert.match(preferenceSource, /storage\.set\(THEME_COLOR_STORAGE_KEY, nextColor\)/)
  assert.match(preferenceSource, /storage\.set\(TOGGLE_COLOR, nextColor\)/)
})

test('startup restores every valid saved palette color instead of rewriting cyan', () => {
  assert.match(bootstrapSource, /getStoredThemeColor\(defaultSettings\.primaryColor\)/)
  assert.doesNotMatch(bootstrapSource, /legacyDefaultColor/)
  assert.match(appStoreSource, /color: getStoredThemeColor\(DEFAULT_PRIMARY_COLOR\)/)
  assert.match(appStoreSource, /state\.color = persistThemeColor\(color, DEFAULT_PRIMARY_COLOR\)/)
})

test('saved theme color is applied once by the layout in production and during loading', () => {
  assert.match(layoutSource, /updateTheme\(val, this\.isInitialThemeColorLoad\)/)
  assert.doesNotMatch(layoutSource, /process\.env\.NODE_ENV !== 'production'[\s\S]{0,160}updateTheme\(val/)
  assert.doesNotMatch(drawerSource, /updateTheme\(this\.currentPrimaryColor, true\)/)
  assert.doesNotMatch(drawerSource, /updateTheme\(color\)/)
})

test('first paint respects saved modes and colors and tolerates unavailable preferences', () => {
  const script = indexSource.match(/<script>([\s\S]*?)<\/script>/)[1]
  function firstPaint (values) {
    const result = {}
    const documentElement = {
      classList: { add: value => { result.mode = value } },
      style: { setProperty: (name, value) => { result[name] = value } }
    }
    const localStorage = { getItem: key => values[key] }
    runInNewContext(script, { document: { documentElement }, window: { localStorage } })
    return [result.mode, result['--qd-loading-accent']]
  }
  const fresh = ['qd-loading-light', '#303030']
  assert.deepEqual(firstPaint({}), fresh)
  assert.deepEqual(firstPaint(null), fresh)
  assert.deepEqual(firstPaint({ nav_theme: '"unknown"', color: '"invalid"' }), fresh)
  assert.deepEqual(firstPaint({ nav_theme: '"realdark"' }), ['qd-loading-dark', '#E6E6E6'])
  assert.deepEqual(firstPaint({ nav_theme: '"dark"', color: '"#13c2c2"' }), ['qd-loading-dark', '#13C2C2'])
  assert.deepEqual(firstPaint({ nav_theme: '"light"', 'qd-ui-primary-color': '"#1890FF"', color: '"#13C2C2"' }), ['qd-loading-light', '#1890FF'])
})
