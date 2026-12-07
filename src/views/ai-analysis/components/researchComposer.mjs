export function referenceKey (item) {
  return item.kind === 'symbol' ? `symbol:${item.market}:${item.symbol}` : `${item.kind}:${item.id}`
}

export function researchRequest (draft, references, t) {
  const resources = references.filter(item => item.kind !== 'symbol')
  if (!resources.length) return draft.trim()
  const lines = resources.map(item => `${t(`researchComposer.${item.kind}`)}: ${item.label} (${item.kind === 'strategy' ? 'source_id' : 'run_id'}=${item.id})`)
  return `${draft.trim()}\n\n${t('researchComposer.references')}:\n${lines.join('\n')}`
}

export function mergeResearchReference (references, item) {
  if (references.some(existing => referenceKey(existing) === referenceKey(item))) return references
  return [...references, item]
}
