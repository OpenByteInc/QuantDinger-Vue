const version = 'qd-run-sha256-v1'

// Snapshot keys must keep their UTF-16 order across all user locales.
function compareKeys (left, right) {
  if (left === right) return 0
  return left < right ? -1 : 1
}

function canonical (value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']'
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).sort(compareKeys).map(k => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}'
  }
  if (typeof value === 'number' && !Number.isFinite(value)) throw new Error('number')
  return JSON.stringify(value)
}

async function hash (value) {
  const input = new TextEncoder().encode(canonical(value))
  const digest = await globalThis.crypto.subtle.digest('SHA-256', input)
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

export async function verifyFrame (frame) {
  const { proof, ...data } = frame
  const { digest, ...meta } = proof
  if (meta.version !== version || !Number.isFinite(Date.parse(data.asOf)) ||
    digest !== await hash({ ...data, proof: meta })) throw new Error('snapshot')
  if (!data.trades) {
    if ('head' in meta) throw new Error('scope')
    return []
  }
  if (!Array.isArray(data.trades) || !data.referralCode) throw new Error('trades')
  const { offset, anchor } = meta
  if (!Number.isSafeInteger(offset) || offset < 0 || !/^[0-9a-f]{64}$/.test(anchor) ||
    (!offset && anchor !== await hash([version, data.referralCode])) ||
    (offset && !data.earlierTrades)) throw new Error('anchor')
  const chain = [anchor]
  for (const trade of [...data.trades].reverse()) {
    chain.push(await hash([version, offset + chain.length, chain[chain.length - 1], trade]))
  }
  if (chain[chain.length - 1] !== meta.head) throw new Error('trades')
  return chain
}

export async function compareFrame (saved, current) {
  const [oldChain, chain] = await Promise.all([verifyFrame(saved), verifyFrame(current)])
  if (saved.referralCode !== current.referralCode || !oldChain.length || !chain.length ||
    !saved.trades.length || Date.parse(saved.asOf) > Date.parse(current.asOf)) return 'noOverlap'
  if (saved.earlierTrades && !current.earlierTrades) {
    // Legacy exports started at an arbitrary fill. Match only their disclosed rows.
    const rows = canonical(saved.trades).slice(1, -1)
    return canonical(current.trades).includes(rows) ? 'sameHistory' : 'changedHistory'
  }
  const index = saved.proof.offset + saved.trades.length - current.proof.offset
  if (index < 0) return 'noOverlap'
  return saved.proof.head === chain[index] ? 'sameHistory' : 'changedHistory'
}

export async function verifyVisit (frame, token, isCurrent) {
  const chain = await verifyFrame(frame)
  if (!token || !chain.length || frame.earlierTrades) return 'verified'
  const key = 'qd.run.' + await hash([version, token])
  if (!isCurrent()) return 'verified'
  try {
    const storage = globalThis.localStorage
    const saved = JSON.parse(storage.getItem(key))
    if (saved) {
      if (Date.parse(saved.asOf) > Date.parse(frame.asOf)) return 'noOverlap'
      if (chain[saved.count] !== saved.head) return 'changedHistory'
      if (saved.count === frame.trades.length) return 'sameHistory'
    }
    if (!frame.trades.length) return 'verified'
    storage.setItem(key, JSON.stringify({
      asOf: frame.asOf, count: frame.trades.length, head: frame.proof.head
    }))
    return saved ? 'sameHistory' : 'recorded'
  } catch {
    // Storage may be disabled. File comparison remains available.
    return 'verified'
  }
}
