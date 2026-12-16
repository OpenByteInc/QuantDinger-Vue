import { holdingSections } from '../../asset-overview/analytics.mjs'

const priceKey = (market, symbol, venue, product) => JSON.stringify([market, symbol, venue, product])

export function researchHoldings (accounts, search = '', quotes = []) {
  const prices = new Map(quotes.map(q => [priceKey(q.market, q.symbol, q.venue, q.product), q]))
  const rows = accounts.flatMap(account => (account.rows || [])
    .filter(row => row.market && row.market !== 'Cash' && row.symbol && row.quantity > 0)
    .filter(row => !search || [row.symbol, account.name].some(value => value?.toLowerCase().includes(search)))
    .map(row => ({
      ...row,
      account: account.id,
      venue: row.market === 'Crypto' ? (row.venue || '').toLowerCase() : '',
      paper: !!account.paper,
      owner: row.contract ? account.name : ''
    })))
  const venues = new Map()
  for (const row of rows) {
    if (!venues.has(row.venue)) venues.set(row.venue, [])
    venues.get(row.venue).push(row)
  }
  return Array.from(venues.values()).flatMap(group => holdingSections(group, true)).flatMap(section => section.rows)
    .sort((a, b) => Number(a.paper) - Number(b.paper) || Math.abs(b.value || 0) - Math.abs(a.value || 0))
    .map(row => {
      const product = row.contract ? 'swap' : 'spot'
      const current = prices.get(priceKey(row.market, row.symbol, row.venue, product))
      const quoted = Number.isFinite(current?.price) && current.price > 0
      return {
        key: JSON.stringify([row.paper, row.market, row.symbol, row.side, row.currency, row.venue, row.contract ? row.account : null]),
        scope: row.paper ? 'signal' : 'live',
        market: row.market,
        symbol: row.symbol,
        market_type: product,
        exchange_id: row.venue,
        currency: row.currency,
        price: quoted ? current.price : (row.mark > 0 ? row.mark : null),
        snapshotPrice: quoted ? !!current.stale : row.mark > 0,
        changePercent: quoted && Number.isFinite(current.changePercent) ? current.changePercent : null,
        contract: !!row.contract,
        side: row.side || 'long',
        quantity: row.quantity,
        pnl: row.pnl,
        owner: row.owner
      }
    })
}
