import { add } from './analytics.mjs'

const palette = {
  USStock: ['#3078ff', '#57c5ff'],
  Cash: ['#049ef1', '#32edac'],
  Crypto: ['#784aff', '#d68aff'],
  contracts: ['#ed476f', '#ff9a83'],
  Fund: ['#047d81', '#1bdac4'],
  Forex: ['#5361d7', '#99aaff'],
  Other: ['#788498', '#b9c5d5'],
  HKStock: ['#ff832a', '#ffca48'],
  CNStock: ['#d63695', '#ff85d6'],
  Futures: ['#71b526', '#b0e956']
}
const series = Object.values(palette)

export function categoryColor (type) {
  return (palette[type] || palette.Other)[0]
}

export function allocationSlices (rows, byCategory) {
  const items = rows.filter(row => row.gross > 0)
  const total = add(items, 'gross')
  let start = 0
  return items.map((row, index) => {
    const [color, light] = byCategory ? palette[row.name] || palette.Other : series[index % series.length]
    const weight = row.gross / total
    const end = index === items.length - 1 ? 100 : start + weight * 100
    // Keep separators inside each arc so small holdings stay visible.
    const gap = items.length === 1 ? 0 : Math.min(0.28, (end - start) * 0.12)
    const middle = (start + end) / 2
    const arc = `transparent ${start}%, ${color} ${start + gap}%, ${light} ${middle}%, ${color} ${end - gap}%, transparent ${end}%`
    start = end
    return { ...row, color, light, weight, arc }
  })
}
