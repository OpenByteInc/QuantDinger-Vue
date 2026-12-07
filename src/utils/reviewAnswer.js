// Keep legacy evidence tokens out of prose without rewriting saved conversations.
export function reviewAnswer (content) {
  const references = new Set()
  const text = String(content || '').split(/(```[\s\S]*?```|`[^`\n]*`|\[[^\]\n]+\]\[(?!(?:facts|settings|source|trade:|log:|check:))[^\]\n]*\])/g).map((part, index) => {
    if (index % 2) return part
    return part.replace(/\[((?:facts|settings|source|(?:trade|log):\d+|check:[\w\\-]+)(?:\s*,\s*(?:facts|settings|source|(?:trade|log):\d+|check:[\w\\-]+))*)\](?!\()/g, (_, group) => {
      group.split(',').forEach(ref => references.add(ref.trim().replace(/\\_/g, '_')))
      return ''
    })
  }).join('')
  return { text, references: Array.from(references) }
}

export function reviewReferences (message) {
  return Array.from(new Set([
    ...(message.evidence_refs || []),
    ...reviewAnswer(message.content).references,
    ...(message.proposals || []).flatMap(item => item.evidence_refs || [])
  ]))
}
