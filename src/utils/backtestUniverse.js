export function findBacktestUniverse (universes, reference) {
  const ref = String(reference || '').trim().toUpperCase().replace(/^POOL:/, '')
  if (!ref) return null
  const symbol = ref.split(':').pop()
  const aliases = { '000300.SH': 'CSI300', '000905.SH': 'CSI500', SPX: 'SP500', NDX: 'NASDAQ100' }
  return universes.find(item => {
    const code = String(item.code || '').trim().toUpperCase()
    const source = String(item.source_ref || '').trim().toUpperCase()
    return code === ref || source === ref || code === symbol || source === symbol || code === aliases[symbol]
  }) || null
}

export function hasCurrentUniverseMembers (universe) {
  return universe && (universe.universe_type === 'watchlist' || universe.source === 'symbol_master')
}

// Share concurrent requests between the source summary and the workbench, without a global user cache.
export function createUniverseMemberLoader (request) {
  const pending = new Map()
  return (id, asOf) => {
    const key = JSON.stringify([id, asOf])
    if (!pending.has(key)) {
      const promise = Promise.resolve().then(() => request(id, asOf ? { as_of: asOf } : {}))
        .then(response => {
          if (!Array.isArray(response && response.data && response.data.members)) throw new Error('Invalid universe members response')
          return response.data.members
        })
        .finally(() => pending.delete(key))
      pending.set(key, promise)
    }
    return pending.get(key)
  }
}
