export function factorPortfolio (result) {
  if (result && result.portfolio) return result.portfolio
  const groups = (result && result.groupCurves) || []
  const top = groups.slice().sort((a, b) => b.group - a.group)[0]
  if (!top) return null
  let peak = 1
  let drawdown = 0
  for (const point of top.points || []) { peak = Math.max(peak, point.net); drawdown = Math.max(drawdown, 1 - point.net / peak) }
  return { curve: top.points || [], netReturn: top.finalNet - 1, maxDrawdown: drawdown, averageTurnover: result.averageTurnover, rebalanceCount: (top.points || []).length, historical: true }
}

export function factorResultRows (result) {
  if (!result) return []
  if (result.researchMode !== 'benchmark') return [{ ...result, portfolio: factorPortfolio(result) }]
  const portfolios = new Map((result.portfolios || []).map(item => [item.factorId, item]))
  return (result.rankings || []).map(item => ({ ...item, ...portfolios.get(item.factorId) }))
}

export function sortedFactorRows (rows, field = 'netReturn', ascending = false) {
  return rows.slice().sort((a, b) => {
    const left = field in (a.portfolio || {}) ? a.portfolio[field] : a[field]
    const right = field in (b.portfolio || {}) ? b.portfolio[field] : b[field]
    const validLeft = left != null && Number.isFinite(Number(left))
    const validRight = right != null && Number.isFinite(Number(right))
    if (validLeft !== validRight) return validLeft ? -1 : 1
    return (validLeft ? (Number(left) - Number(right)) * (ascending ? 1 : -1) : 0) || String(a.factorId).localeCompare(String(b.factorId))
  })
}

export function researchSpecifications (result, factorId) {
  if (factorId === 'combined') return (result.factorSpecifications || []).map(item => ({ ...item }))
  const saved = (result.factorSpecifications || []).find(item => item.factorId === factorId)
  if (saved) return [{ ...saved }]
  const row = result.researchMode === 'benchmark' ? (result.rankings || []).find(item => item.factorId === factorId) : result
  return row ? [{ factorId, factorParams: row.factorParams || {}, direction: row.direction === -1 ? -1 : 1, weight: 1 }] : []
}

export function factorResearchSignature (context) {
  if (!context) return ''
  const multiple = context.factors.length > 1
  const canonical = value => {
    if (Array.isArray(value)) return value.map(canonical)
    if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort((a, b) => a.localeCompare(b, 'en')).map(key => [key, canonical(value[key])]))
    return value
  }
  return JSON.stringify(canonical({
    ...context,
    factors: context.factors.map(item => ({ ...item, weight: multiple && context.combine ? item.weight : 1 })),
    combine: multiple && context.combine,
    segmented: multiple && context.segmented,
    validation: multiple && context.segmented ? context.validation : null
  }))
}
