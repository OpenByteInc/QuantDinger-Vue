const MAX_REQUESTS = 4
const GENERATED_PREVIEW = /^\/api\/indicator\/preview-images\/u[1-9][0-9]*-i[1-9][0-9]*-[0-9a-f]{16}\.(jpg|png|webp)$/

function isTransient (error) {
  return [502, 503, 504].includes(error?.response?.status) ||
    ['ERR_NETWORK', 'ECONNABORTED', 'ETIMEDOUT'].includes(error?.code)
}

export function createIndicatorPreviewDirective (fetchBlob, fallback = '') {
  const states = new WeakMap()
  const queue = new Set()
  let active = 0
  let observer

  function drain () {
    while (active < MAX_REQUESTS && queue.size) {
      const state = queue.values().next().value
      queue.delete(state)
      observer?.unobserve(state.element)
      active++
      state.pending = download(state).finally(() => {
        active--
        drain()
      })
    }
  }

  function enqueue (state) {
    queue.add(state)
    drain()
    return state.pending
  }

  async function download (state) {
    const { element, source, controller } = state
    try {
      const blob = await fetchBlob(source, controller.signal)
      if (states.get(element) !== state) return
      if (!blob?.size || !/^image\/(jpeg|png|webp)$/i.test(blob.type)) throw new Error('Invalid preview image')
      state.objectUrl = URL.createObjectURL(blob)
      element.src = state.objectUrl
    } catch (error) {
      if (states.get(element) !== state || controller.signal.aborted) return
      if (!state.retryTimer && isTransient(error)) {
        state.retryTimer = setTimeout(() => enqueue(state), 600)
        return
      }
      element.dispatchEvent(new Event('error'))
    }
  }

  function onVisibility (entries) {
    for (const entry of entries) {
      const state = states.get(entry.target)
      if (!state?.controller || state.pending) continue
      if (entry.isIntersecting) enqueue(state)
      else queue.delete(state)
    }
  }

  function dispose (element) {
    const state = states.get(element)
    if (!state) return
    observer?.unobserve(element)
    queue.delete(state)
    clearTimeout(state.retryTimer)
    state.controller?.abort()
    element.removeEventListener('load', state.onLoad)
    element.removeEventListener('error', state.onError)
    if (state.objectUrl) URL.revokeObjectURL(state.objectUrl)
    states.delete(element)
  }

  function load (element, binding) {
    const source = String(binding.value || fallback)
    if (states.get(element)?.source === source) return
    dispose(element)
    element.dataset.indicatorPreview = 'pending'
    element.removeAttribute('src')
    const state = { source, element }
    states.set(element, state)
    state.onLoad = () => { element.dataset.indicatorPreview = 'ready' }
    state.onError = () => {
      element.dataset.indicatorPreview = 'failed'
      if (!fallback || source === fallback || state.usingFallback) return
      state.usingFallback = true
      element.src = fallback
    }
    element.addEventListener('load', state.onLoad)
    element.addEventListener('error', state.onError)
    if (!source) return

    // Only relative generated-preview paths may use the authenticated API client.
    if (!GENERATED_PREVIEW.test(source)) {
      element.loading = 'lazy'
      element.src = source
      return
    }
    state.controller = new AbortController()
    if (typeof IntersectionObserver !== 'function') return enqueue(state)
    if (!observer) observer = new IntersectionObserver(onVisibility, { rootMargin: '200px 0px' })
    observer.observe(element)
  }

  return {
    inserted: load,
    update: load,
    unbind: dispose,
    mounted: load,
    updated: load,
    unmounted: dispose
  }
}
