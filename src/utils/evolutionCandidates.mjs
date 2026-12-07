const finite = value => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))
const number = value => finite(value) ? Number(value) : 0

export function evolutionObjective (result) {
  const objective = result?.summary?.objective || result?.config?.objective || 'return'
  return ['return', 'drawdown', 'balanced'].includes(objective) ? objective : 'return'
}

export function evolutionIsFullPeriod (result) {
  return result?.evaluationMode === 'full'
}

export function evolutionCandidateMetrics (row) {
  if (row?.evaluationMode === 'full') return row.backtestMetrics || {}
  const c = row?.components || {}
  return { return: c.oosReturn, sharpe: c.oosSharpe, drawdown: c.maxDrawdown, activity: c.validationActivity }
}

export function rankEvolutionCandidates (result) {
  const objective = evolutionObjective(result)
  const candidates = new Map()
  for (const row of [...(result?.topCandidates || []), ...(result?.trials || [])]) {
    candidates.set(row.number, row)
  }
  const rows = [...candidates.values()].map(row => {
    const components = { ...row.components }
    const metrics = evolutionCandidateMetrics(row)
    const hasValidation = row.evaluationMode === 'full' ? number(metrics.valid) > 0 && finite(metrics.return) : number(components.validationFolds) > 0 && finite(components.oosReturn)
    const state = row.pruned ? 'pruned' : !hasValidation ? 'unavailable' : number(metrics.activity) <= 0 ? 'inactive' : 'complete'
    let score = number(metrics.return)
    if (objective === 'balanced') score = number(components.qualityScore)
    if (objective === 'drawdown') score = score > 0 ? -number(components.maxDrawdown) : -1000 + score
    return { ...row, components, metrics, validationState: state, objectiveScore: score, rank: null, validationTieCount: 0 }
  })
  const stateOrder = { complete: 0, inactive: 1, pruned: 2, unavailable: 3 }
  rows.sort((left, right) => stateOrder[left.validationState] - stateOrder[right.validationState] ||
    right.objectiveScore - left.objectiveScore ||
    number(left.components.maxDrawdown) - number(right.components.maxDrawdown) ||
    number(right.metrics.activity) - number(left.metrics.activity) ||
    number(right.searchScore) - number(left.searchScore) || number(left.number) - number(right.number))
  const ties = new Map()
  for (const row of rows.filter(row => row.validationState === 'complete')) {
    const bucket = row.objectiveScore.toFixed(4)
    ties.set(bucket, (ties.get(bucket) || 0) + 1)
  }
  let previousBucket
  let rank = 0
  rows.forEach((row, index) => {
    if (row.validationState !== 'complete') return
    const bucket = row.objectiveScore.toFixed(4)
    if (bucket !== previousBucket) rank = index + 1
    previousBucket = bucket
    row.rank = rank
    row.validationTieCount = ties.get(bucket)
  })
  return rows
}
