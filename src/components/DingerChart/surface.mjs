// Smooth interpolation is presentation only: extrema and the original samples
// are preserved. Hover quantities always come from the unsmoothed field.
export function surfaceValue (values, t, p) {
  const x = Math.max(0, Math.min(values.length - 1, t))
  const y = Math.max(0, Math.min((values[0]?.length || 1) - 1, p))
  const a = Math.floor(x); const b = Math.floor(y)
  const nextX = Math.min(values.length - 1, a + 1)
  const nextY = Math.min(values[0].length - 1, b + 1)
  const smooth = n => n * n * (3 - 2 * n)
  const u = smooth(x - a); const v = smooth(y - b)
  return (values[a][b] * (1 - u) + values[nextX][b] * u) * (1 - v) + (values[a][nextY] * (1 - u) + values[nextX][nextY] * u) * v
}

export function surfaceGrid (values, steps = 2) {
  if (!values.length || !values[0].length) return []
  return Array.from({ length: (values.length - 1) * steps + 1 }, (_, t) =>
    Array.from({ length: (values[0].length - 1) * steps + 1 }, (_, p) => surfaceValue(values, t / steps, p / steps)))
}

export function candleTone (direction) {
  return direction > 0.08 ? 'up' : direction < -0.08 ? 'down' : 'neutral'
}
