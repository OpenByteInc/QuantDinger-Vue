export function numberCells (text, previous, value, previousValue, animate = true) {
  const current = String(text ?? '')
  const before = String(previous ?? '')
  const valid = value != null && previousValue != null && Number.isFinite(Number(value)) && Number.isFinite(Number(previousValue))
  const direction = valid ? Math.sign(Number(value) - Number(previousValue)) : 0
  const sameFormat = current.replace(/[0-9]/g, '#') === before.replace(/[0-9]/g, '#')
  return Array.from(current, (character, index) => ({
    character,
    previous: before[index],
    direction: animate && sameFormat && direction && /[0-9]/.test(character) && character !== before[index] ? direction : 0
  }))
}
