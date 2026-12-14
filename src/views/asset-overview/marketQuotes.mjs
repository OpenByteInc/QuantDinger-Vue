function numeric (value) {
  if (value == null || typeof value === 'boolean' || String(value).trim() === '') return null
  return Number.isFinite(Number(value)) ? Number(value) : null
}

export function quoteDate (timestamp) {
  if (!timestamp) return null
  const value = numeric(timestamp)
  const date = new Date(value == null ? timestamp : value < 1e12 ? value * 1000 : value)
  return Number.isFinite(date.getTime()) ? date : null
}

export function marketQuotes (items, group, locale) {
  const crypto = group === 'crypto'
  const forex = group === 'forex'
  if (!Array.isArray(items)) return []
  const prices = new Intl.NumberFormat(locale, { minimumFractionDigits: forex ? 4 : 2, maximumFractionDigits: forex ? 5 : 2 })
  const moves = new Intl.NumberFormat(locale, { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'exceptZero' })
  return items.filter(item => numeric(item?.price) > 0 && (item.symbol || item.name || item.name_cn || item.name_en))
    .slice(0, 6).map(item => {
      const name = forex ? item.symbol : crypto ? item.name || item.symbol : locale.startsWith('zh') ? item.name_cn : item.name_en
      const change = numeric(item.change_24h ?? item.change_percent ?? item.changePercent ?? item.change)
      const price = Number(item.price)
      const display = !forex && price < 1 ? price.toLocaleString(locale, { maximumSignificantDigits: 4 }) : prices.format(price)
      return {
        key: item.symbol || item.name_en || item.name_cn || item.name,
        label: name || item.name_en || item.name_cn || item.symbol || item.name,
        unit: item.unit || '',
        price: crypto ? '$' + display : display,
        change: change == null ? '—' : moves.format(change / 100),
        tone: change > 0 ? 'up' : change < 0 ? 'down' : ''
      }
    })
}
