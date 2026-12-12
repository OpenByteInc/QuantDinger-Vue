import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { localeTargets } from './i18n-utils.mjs'
import { loadRuntimeOverrides } from './runtime-locales.mjs'

const prefix = 'virtual:locale-pack/'
const languages = Object.keys(localeTargets)

// Use the same ordered composition as the translation audit. During development
// Vite serves the source module directly so edits still invalidate its imports.
export function localePacks () {
  let entry
  let compose
  return {
    name: 'locale-packs',
    apply: 'build',
    enforce: 'pre',
    configResolved ({ root }) {
      entry = resolve(root, 'src/locales/overrides.js')
    },
    resolveId (id) {
      if (id.startsWith(prefix) && languages.includes(id.slice(prefix.length))) return '\0' + id
    },
    async load (id) {
      if (id.startsWith('\0' + prefix)) {
        const lang = id.slice(prefix.length + 1)
        return 'export default ' + JSON.stringify(compose(lang))
      }
      if (resolve(id) !== entry) return
      compose = await loadRuntimeOverrides(pathToFileURL(entry))
      const loaders = languages.map(lang => `"${lang}": () => import("${prefix}${lang}")`)
      return `
        export const englishOverrides = ${JSON.stringify(compose('en-US'))}
        const loaders = { ${loaders.join(', ')} }
        export async function loadOverrides (lang) {
          return (await loaders[lang]()).default
        }
      `
    }
  }
}
