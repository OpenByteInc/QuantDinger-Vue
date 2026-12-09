export function createIndicatorPreviewDirective (fetchBlob) {
  const states = new WeakMap()

  function dispose (element) {
    const state = states.get(element)
    if (!state) return
    state.controller.abort()
    if (state.objectUrl) URL.revokeObjectURL(state.objectUrl)
    states.delete(element)
  }

  async function load (element, binding) {
    const source = String(binding.value || '')
    if (states.get(element)?.source === source) return
    dispose(element)
    element.removeAttribute('src')
    const state = { source, controller: new AbortController(), objectUrl: null }
    states.set(element, state)
    if (!source) return

    // Only relative generated-preview paths may use the authenticated API client.
    const protectedPreview = /^\/api\/indicator\/preview-images\/u[1-9][0-9]*-i[1-9][0-9]*-[0-9a-f]{16}\.(jpg|png|webp)$/.test(source)
    if (!protectedPreview) {
      element.src = source
      return
    }
    try {
      const blob = await fetchBlob(source, state.controller.signal)
      if (states.get(element) !== state) return
      if (!/^image\/(jpeg|png|webp)$/.test(blob.type)) throw new Error('Invalid preview image')
      state.objectUrl = URL.createObjectURL(blob)
      element.src = state.objectUrl
    } catch (error) {
      if (states.get(element) === state && !state.controller.signal.aborted) {
        element.dispatchEvent(new Event('error'))
      }
    }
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
