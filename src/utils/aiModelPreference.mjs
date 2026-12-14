import { ref } from 'vue'

// Notify other mounted pickers, including those inside kept-alive pages.
export const modelPreferenceVersion = ref(0)

function preferenceKey (userId) {
  return userId ? `qd.ai-model.v1.${userId}` : ''
}

export function rememberAiModel (userId, id) {
  const key = preferenceKey(userId)
  if (!key || !id) return
  try {
    localStorage.setItem(key, id)
    modelPreferenceVersion.value++
  } catch { /* A blocked store must not prevent manual selection. */ }
}

export function resolveAiModel (userId, models, current, defaultModel) {
  const key = preferenceKey(userId)
  let saved
  if (key) {
    try { saved = localStorage.getItem(key) } catch { /* Storage may be unavailable. */ }
  }
  return [saved, current, defaultModel].find(id => id && models.some(item => item.id === id)) || ''
}
