import { join, resolve } from 'node:path'
import {
  isTranslatableText,
  loadCoreLocale,
  localeTargets,
  placeholdersMatch
} from './i18n-utils.mjs'
import { flattenMessages, loadRuntimeOverrides } from './runtime-locales.mjs'
import { isInvariantMessage } from './i18n-invariant-messages.mjs'

const root = resolve(process.cwd())
const langDir = join(root, 'src', 'locales', 'lang')
const composeOverrides = await loadRuntimeOverrides()

async function finalMessages(localeName) {
  const assets = localeName === 'en-US'
    ? await import('../src/locales/asset-overview.js')
    : await import(`../src/locales/asset-overview/${localeName}.js`)
  return flattenMessages({
    ...loadCoreLocale(langDir, localeName).locale,
    ...composeOverrides(localeName),
    assetHome: assets.default
  })
}

const english = await finalMessages('en-US')
const failures = []
const coverage = []
const requestedLocale = process.env.QUANTDINGER_I18N_AUDIT_LOCALE
const localesToAudit = requestedLocale ? [requestedLocale] : Object.keys(localeTargets)

if (requestedLocale && !localeTargets[requestedLocale]) {
  throw new Error(`Unsupported locale requested for audit: ${requestedLocale}`)
}

for (const localeName of localesToAudit) {
  const locale = await finalMessages(localeName)
  const missingInEnglish = Object.keys(locale).filter(key => !Object.hasOwn(english, key))
  if (missingInEnglish.length) {
    failures.push(`en-US: missing ${missingInEnglish.length} keys from ${localeName} (${missingInEnglish.slice(0, 8).join(', ')})`)
  }
  const missing = []
  const placeholderMismatches = []
  const untranslated = []

  for (const [key, source] of Object.entries(english)) {
    const target = locale[key]
    if (target === undefined || target === null) {
      missing.push(key)
      continue
    }
    if (typeof source !== 'string') {
      if (typeof target !== typeof source) missing.push(key)
      continue
    }
    if (typeof target !== 'string' || (source.trim() && !target.trim())) {
      missing.push(key)
      continue
    }
    if (!placeholdersMatch(source, target)) {
      placeholderMismatches.push(key)
    }
    if (
      target === source &&
      isTranslatableText(source) &&
      !isInvariantMessage(localeName, key, source)
    ) {
      untranslated.push(key)
    }
  }

  coverage.push({
    locale: localeName,
    keys: Object.keys(locale).length,
    missing: missing.length,
    placeholderMismatches: placeholderMismatches.length,
    untranslated: untranslated.length
  })

  if (process.env.QUANTDINGER_I18N_AUDIT_DETAILS === localeName) {
    console.log(JSON.stringify({ locale: localeName, missing, placeholderMismatches, untranslated }, null, 2))
  }

  if (missing.length) {
    failures.push(`${localeName}: missing ${missing.length} keys (${missing.slice(0, 8).join(', ')})`)
  }
  if (placeholderMismatches.length) {
    failures.push(
      `${localeName}: ${placeholderMismatches.length} placeholder mismatches ` +
      `(${placeholderMismatches.slice(0, 8).join(', ')})`
    )
  }
  if (untranslated.length) {
    failures.push(
      `${localeName}: ${untranslated.length} unverified English fallbacks ` +
      `(${untranslated.slice(0, 8).join(', ')})`
    )
  }
}

console.table(coverage)

if (failures.length) {
  console.error('Locale completeness audit failed:')
  failures.forEach(failure => console.error(`- ${failure}`))
  process.exit(1)
}

console.log(`Locale completeness audit passed for ${localesToAudit.length} translated locale(s).`)
