export function formatAiCredits (value, locale) {
  if (value == null || String(value).trim() === '' || !Number.isFinite(Number(value))) return '—'
  const amount = Number(value)
  const options = { minimumFractionDigits: 2, maximumFractionDigits: 2 }
  if (amount > 0 && amount < 0.01) return `< ${(0.01).toLocaleString(locale, options)}`
  return amount.toLocaleString(locale, options)
}

export function messageAiUsage (message) {
  if (!message) return null
  const receipt = message.ai_usage || (message.report && message.report.ai_usage) ||
    ((message.actions || []).find(action => action.type === 'ai_usage_receipt') || {}).payload || null
  return mergeAiUsage(message.taskAiUsage, receipt)
}

export function mergeAiUsage (...receipts) {
  const ids = new Set()
  const selected = receipts.filter(Boolean).sort((a, b) => (b.attempt_ids || []).length - (a.attempt_ids || []).length).filter(receipt => {
    const attempts = receipt.attempt_ids || []
    if (attempts.length && attempts.every(id => ids.has(id))) return false
    attempts.forEach(id => ids.add(id))
    return true
  })
  if (!selected.length) return null
  if (selected.length === 1) return selected[0]
  const sum = key => selected.reduce((total, receipt) => total + (Number(receipt[key]) || 0), 0)
  const complete = selected.every(receipt => receipt.usage_complete)
  const known = selected.reduce((total, receipt) => total + (receipt.known_tokens ?? receipt.total_tokens ?? 0), 0)
  return {
    ...Object.fromEntries(['input_tokens', 'output_tokens', 'cache_read_tokens', 'cache_write_tokens', 'calls'].map(key => [key, sum(key)])),
    total_tokens: complete ? known : null,
    known_tokens: known,
    charged_credits: String(sum('charged_credits')),
    usage_complete: complete,
    pending: selected.some(receipt => receipt.pending),
    attempt_ids: [...ids]
  }
}
