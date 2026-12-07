export function normalizeLocale (locale, supported, fallback) {
  return typeof locale === 'string' && supported.includes(locale) ? locale : fallback
}

// Vue I18n 8 has no supported security release. Do not let inherited property
// names reach its message/format mutation APIs (GHSA-mp7h-j8pr-w35w).
export function guardLocaleMutations (i18n, supported) {
  const allowed = new Set(supported)
  for (const name of [
    'setLocaleMessage', 'mergeLocaleMessage',
    'setDateTimeFormat', 'mergeDateTimeFormat',
    'setNumberFormat', 'mergeNumberFormat'
  ]) {
    const original = i18n[name]
    i18n[name] = function (locale, ...args) {
      if (typeof locale !== 'string' || !allowed.has(locale)) {
        throw new RangeError('Unsupported locale')
      }
      return original.call(this, locale, ...args)
    }
  }
  return i18n
}
