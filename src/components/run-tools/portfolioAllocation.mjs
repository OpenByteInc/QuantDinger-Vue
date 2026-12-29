export function portfolioAllocation (equity, positions) {
  const nav = Number(equity)
  if (!(nav > 0) || !Number.isFinite(nav) || !Array.isArray(positions)) return null
  let marketValue = 0
  for (const position of positions) {
    const size = Number(position.quantity ?? position.size)
    const price = Number(position.current_price)
    if (!(size > 0) || !(price > 0) || position.side === 'short') return null
    marketValue += size * price
  }
  if (!Number.isFinite(marketValue)) return null
  const cash = nav - marketValue
  return { cash, cashPct: cash / nav * 100, marketValue, nav }
}

export function allocationPercent (value, total) {
  if (!(total > 0) || !Number.isFinite(value) || !Number.isFinite(total)) return '—'
  return `${(value / total * 100).toFixed(2)}%`
}
