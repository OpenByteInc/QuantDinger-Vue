import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { extractObjectRange } from './i18n-utils.mjs'

// Vue I18n resolves nested paths before falling back to dotted literal keys.
export function flattenMessages (messages) {
  const result = Object.fromEntries(Object.entries(messages).filter(([, value]) => !value || typeof value !== 'object'))
  for (const [key, value] of Object.entries(messages)) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue
    for (const [child, text] of Object.entries(flattenMessages(value))) result[`${key}.${child}`] = text
  }
  return result
}

// Inspect the actual runtime composition so new feature bundles cannot bypass audits.
export async function loadRuntimeOverrides () {
  const entry = new URL('../src/locales/index.js', import.meta.url)
  const source = readFileSync(entry, 'utf8')
  const { objectSource } = extractObjectRange(source, 'function localeOverrides')
  const names = new Set([...objectSource.matchAll(/\b(\w+)\[lang\]/g)].map(match => match[1]))
  const context = {}
  for (const match of source.matchAll(/^import (.+) from ['"](.+)['"]\r?$/gm)) {
    const bindings = match[1].replace(/[{}]/g, '').split(',').map(value => value.trim())
    const used = bindings.filter(name => names.has(name))
    if (!used.length) continue
    const path = /\.m?js$/.test(match[2]) ? match[2] : `${match[2]}.js`
    const module = await import(new URL(path, entry))
    for (const name of used) {
      context[name] = name === bindings[0] && !match[1].startsWith('{') ? module.default : module[name]
      if (!context[name]) throw new Error(`Missing locale bundle: ${name}`)
      names.delete(name)
    }
  }
  if (names.size) throw new Error(`Unresolved locale bundles: ${[...names].join(', ')}`)
  const compose = vm.runInNewContext(`(lang) => ${objectSource}`, context)
  return lang => ({ ...compose(lang) })
}
