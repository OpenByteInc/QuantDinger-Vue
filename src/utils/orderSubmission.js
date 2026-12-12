const submissions = new Map()

// Order identity must not depend on the browser's language or collation rules.
function compareKeys (left, right) {
  if (left === right) return 0
  return left < right ? -1 : 1
}

function stable (value) {
  if (Array.isArray(value)) return value.map(stable)
  if (!value || typeof value !== 'object') return value
  return Object.fromEntries(Object.keys(value).sort(compareKeys).map(key => [key, stable(value[key])]))
}

/** One network request per click burst, including an acknowledgement faster than a double click. */
export function submitOrderOnce (route, payload, send, now = Date.now) {
  // Snapshot the JSON body before a reactive form can change it in the next microtask.
  const body = JSON.parse(JSON.stringify(payload))
  const intent = { ...body }
  delete intent.reference_price
  delete intent.reference_price_at_ms
  const key = route + ':' + JSON.stringify(stable(intent))
  const existing = submissions.get(key)
  if (existing && (existing.pending || now() < existing.until)) return existing.promise
  const bytes = new Uint8Array(16)
  globalThis.crypto.getRandomValues(bytes)
  const requestId = Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('')
  const entry = { pending: true, until: now() + 800 }
  submissions.set(key, entry)
  // Store the promise before invoking the request, so reentrant handlers coalesce too.
  entry.promise = Promise.resolve().then(() => send(body, { 'Idempotency-Key': requestId })).finally(() => {
    entry.pending = false
    entry.until = Math.max(entry.until, now() + 250)
    setTimeout(() => { if (submissions.get(key) === entry) submissions.delete(key) }, Math.max(0, entry.until - now()))
  })
  return entry.promise
}
