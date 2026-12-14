const DAY = 86400000
const LIMIT = 192
const STORE = 'icons'
let database

function openDatabase () {
  if (!database) {
    database = new Promise((resolve, reject) => {
      const request = indexedDB.open('qd-asset-icons', 1)
      request.onupgradeneeded = () => {
        request.result.createObjectStore(STORE).createIndex('expires', 'expires')
      }
      request.onerror = request.onblocked = () => reject(new Error())
      request.onsuccess = () => {
        const db = request.result
        db.onversionchange = () => { db.close(); database = null }
        resolve(db)
      }
    })
  }
  return database
}

async function readIcon (url) {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE).objectStore(STORE).get(url)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function writeIcon (url, entry) {
  const db = await openDatabase()
  const store = db.transaction(STORE, 'readwrite').objectStore(STORE)
  store.put(entry, url)
  const index = store.index('expires')
  const count = index.count()
  count.onsuccess = () => {
    let excess = count.result - LIMIT
    const cursor = index.openCursor()
    cursor.onsuccess = () => {
      const row = cursor.result
      if (row && (row.key <= Date.now() || excess > 0)) {
        row.delete()
        excess--
        row.continue()
      }
    }
  }
}

async function downloadIcon (url) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)
  try {
    const response = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal })
    if ([404, 410].includes(response.status)) return ''
    if (!response.ok) throw new Error()
    const blob = await response.blob()
    if (!blob.size || blob.size > 96 * 1024 || !/^image\/(png|svg\+xml|webp|jpeg)(;|$)/i.test(blob.type)) return ''
    const data = await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = () => reject(reader.error)
      reader.readAsDataURL(blob)
    })
    return await new Promise(resolve => {
      const image = new Image()
      image.onload = () => resolve(data)
      image.onerror = () => resolve('')
      image.src = data
    })
  } finally {
    clearTimeout(timeout)
  }
}

export function createLogoCache ({ read = readIcon, write = writeIcon, download = downloadIcon, now = Date.now } = {}) {
  const memory = new Map()
  const pending = new Map()

  function remember (key, entry) {
    memory.set(key, entry)
    if (memory.size > LIMIT) memory.delete(memory.keys().next().value)
    return entry.data
  }

  async function resolveIcon (key, sources) {
    let entry = memory.get(key)
    if (!entry) {
      try { entry = await read(key) } catch { /* Storage can be disabled in a webview. */ }
    }
    if (entry?.expires > now()) return remember(key, entry)

    // Cache the winning image for the whole chain, even if the primary CDN timed out.
    let transient = false
    let data = ''
    for (const url of sources) {
      try {
        data = await download(url)
        if (data) break
      } catch { transient = true }
    }
    if (!data && transient) return remember(key, { data: entry?.data || '', expires: now() + 60000 })
    entry = { data, expires: now() + (data ? 7 * DAY : DAY / 2) }
    write(key, entry).catch(() => {})
    return remember(key, entry)
  }

  function load (sources) {
    if (!sources.length) return Promise.resolve('')
    const key = sources.join('\n')
    if (!pending.has(key)) pending.set(key, resolveIcon(key, sources).finally(() => pending.delete(key)))
    return pending.get(key)
  }
  load.peek = sources => {
    const entry = memory.get(sources.join('\n'))
    return entry?.expires > now() ? entry.data : undefined
  }
  return load
}

const loadLogo = createLogoCache()

export function observeLogo (element, sources, show) {
  const cached = loadLogo.peek(sources)
  if (cached !== undefined) {
    show(cached)
    return () => {}
  }
  let active = true
  let observer
  function load () {
    observer?.disconnect()
    if (active) loadLogo(sources).then(data => { if (active) show(data) })
  }
  if (typeof IntersectionObserver === 'function') {
    observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) load()
    }, { rootMargin: '180px' })
    observer.observe(element)
  } else load()
  return () => { active = false; observer?.disconnect() }
}
