export function parseFlag (value, fallback = false) {
  if (value === true || value === 1) return true
  if (value === false || value === 0) return false
  if (typeof value !== 'string') return fallback
  const token = value.trim().toLowerCase()
  if (['true', '1', 'on', 'yes'].includes(token)) return true
  if (['false', '0', 'off', 'no'].includes(token)) return false
  return fallback
}

export function savedLeverage (enabled, multiplier) {
  const value = Number(multiplier)
  if (!Number.isFinite(value) || value <= 1) return 1
  return enabled === undefined || parseFlag(enabled) ? value : 1
}
