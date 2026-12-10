export function castIndicatorParamValue (value, type) {
  const t = String(type || '').toLowerCase()
  if (t === 'bool') {
    return ['true', '1', 'yes', 'on'].includes(String(value).toLowerCase())
  }
  if (t === 'int') {
    const n = Number(value)
    return Number.isFinite(n) ? Math.round(n) : 0
  }
  if (t === 'float') {
    const n = Number(value)
    return Number.isFinite(n) ? n : 0
  }
  return value == null ? '' : String(value)
}

export function parseIndicatorParamSpecs (code, rangeLabel = '') {
  if (!code || typeof code !== 'string') return []
  const paramRe = /^\s*#\s*@param\s+(\w+)\s+(int|float|bool|str|string)\s+(\S+)\s*(.*)$/i
  const rangeRe = /(?:^|\s)range\s*=\s*(-?\d+(?:\.\d+)?)\s*:\s*(-?\d+(?:\.\d+)?)\s*:\s*(-?\d+(?:\.\d+)?)/i
  const valuesRe = /(?:^|\s)values\s*=\s*([^\s]+)/i
  const out = []
  for (const rawLine of code.split('\n')) {
    const m = rawLine.match(paramRe)
    if (!m) continue
    const name = m[1]
    const type = String(m[2] || '').toLowerCase().replace('string', 'str')
    const rawDefault = m[3]
    const rest = String(m[4] || '').trim()
    const rangeMatch = rest.match(rangeRe)
    const valuesMatch = rest.match(valuesRe)
    const values = valuesMatch
      ? valuesMatch[1].split(',').map(v => v.trim()).filter(Boolean).map(v => castIndicatorParamValue(v, type))
      : null
    let min
    let max
    let step
    if (rangeMatch) {
      min = Number(rangeMatch[1])
      max = Number(rangeMatch[2])
      step = Number(rangeMatch[3])
    }
    const description = rest
      .replace(rangeRe, '')
      .replace(valuesRe, '')
      .trim()
    out.push({
      name,
      type,
      defaultValue: castIndicatorParamValue(rawDefault, type),
      rawDefault,
      description,
      label: description ? description.replace(/[，,。.;；:：].*$/, '').trim() : name,
      values,
      min: Number.isFinite(min) ? min : undefined,
      max: Number.isFinite(max) ? max : undefined,
      step: Number.isFinite(step) && step > 0 ? step : undefined,
      rangeText: Number.isFinite(min) && Number.isFinite(max)
        ? `${rangeLabel}: ${min} - ${max}${Number.isFinite(step) ? ` / ${step}` : ''}`
        : ''
    })
  }
  return out
}
