import assert from 'node:assert/strict'
import test from 'node:test'
import vm from 'node:vm'
import { build } from 'vite'
import { localePacks } from '../../scripts/locale-packs.mjs'
import { localeTargets } from '../../scripts/i18n-utils.mjs'

async function bundle (plugins) {
  const [result] = await build({
    configFile: false,
    envFile: false,
    logLevel: 'silent',
    plugins,
    build: {
      lib: { entry: 'src/locales/overrides.js', name: 'Packs', formats: ['iife'] },
      rollupOptions: { output: { inlineDynamicImports: true } },
      minify: false,
      write: false
    }
  })
  return vm.runInNewContext(result.output[0].code + '\nPacks')
}

test('production locale packs preserve every message and fallback from the development modules', async () => {
  const source = await bundle([])
  const compiled = await bundle([localePacks()])
  for (const lang of ['en-US', ...Object.keys(localeTargets)]) {
    const messages = pack => lang === 'en-US' ? pack.englishOverrides : pack.loadOverrides(lang)
    const original = await messages(source)
    const built = await messages(compiled)
    assert.ok(Object.keys(original).length > 0)
    assert.deepEqual(structuredClone(built), structuredClone(original), lang)
  }
})
