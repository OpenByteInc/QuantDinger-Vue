export const LONG_PASTE_THRESHOLD = 2000
const MARKER = '\n\n[QuantDinger pasted text attachments v1]\n'

export function isLongPaste (text) {
  return typeof text === 'string' && text.length >= LONG_PASTE_THRESHOLD && Boolean(text.trim())
}

export function appendPastedText (message, items) {
  if (!items.length) return message
  return message + MARKER + JSON.stringify(items.map(({ name, text, format, coverage }) => ({ name, text, ...(format ? { format, coverage } : {}) })))
}

export function splitPastedText (message) {
  const content = String(message || '')
  const index = content.lastIndexOf(MARKER)
  if (index >= 0) {
    try {
      const items = JSON.parse(content.slice(index + MARKER.length))
      if (Array.isArray(items) && items.length && items.every(item => item && typeof item.name === 'string' && typeof item.text === 'string')) {
        return { content: content.slice(0, index), items }
      }
    } catch (_) {}
  }
  return { content, items: [] }
}
