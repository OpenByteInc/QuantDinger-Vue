import { readFileSync } from 'node:fs'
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
  const returned = extractObjectRange(objectSource, 'return')
  if (objectSource.slice(1, returned.start).trim() !== 'return' ||
      objectSource.slice(returned.end, -1).trim()) {
    throw new Error('Unsupported localeOverrides function body')
  }
  const layers = returned.objectSource.slice(1, -1).trim().split(/\r?\n/).map(line => {
    const match = /^\.\.\.\((\w+)\[lang\] \|\| (?:(\1)\['en-US'\]|\{\})\),?$/.exec(line.trim())
    if (!match) throw new Error(`Unsupported locale bundle expression: ${line.trim()}`)
    return { name: match[1], fallback: Boolean(match[2]) }
  })
  const names = new Set(layers.map(layer => layer.name))
  const bundles = new Map()
  for (const match of source.matchAll(/^import (.+) from ['"](.+)['"]\r?$/gm)) {
    const bindings = match[1].replace(/[{}]/g, '').split(',').map(value => value.trim())
    const used = bindings.filter(name => names.has(name))
    if (!used.length) continue
    const path = match[2]
    if (!/^\.\/(?:[\w-]+\/)*[\w-]+(?:\.(?:m?js|json))?$/.test(path)) {
      throw new Error(`Unsupported locale bundle path: ${path}`)
    }
    const url = new URL(/\.(?:m?js|json)$/.test(path) ? path : `${path}.js`, entry)
    const module = url.pathname.endsWith('.json')
      ? { default: JSON.parse(readFileSync(url, 'utf8')) }
      : await import(url)
    for (const name of used) {
      const bundle = name === bindings[0] && !match[1].startsWith('{') ? module.default : module[name]
      if (!bundle) throw new Error(`Missing locale bundle: ${name}`)
      bundles.set(name, bundle)
      names.delete(name)
    }
  }
  if (names.size) throw new Error(`Unresolved locale bundles: ${[...names].join(', ')}`)
  return lang => Object.fromEntries(layers.flatMap(({ name, fallback }) => {
    const bundle = bundles.get(name)
    return Object.entries(bundle[lang] || (fallback ? bundle['en-US'] : null) || {})
  }))
}
