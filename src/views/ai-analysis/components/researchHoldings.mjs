import { holdingSections } from '../../asset-overview/analytics.mjs'

export function researchHoldings (accounts, search = '') {
  const rows = accounts.flatMap(account => (account.rows || [])
    .filter(row => row.market && row.market !== 'Cash' && row.symbol && row.quantity > 0)
    .filter(row => !search || [row.symbol, account.name].some(value => value?.toLowerCase().includes(search)))
    .map(row => ({
      ...row,
      account: account.id,
      paper: !!account.paper,
      owner: row.contract ? account.name : ''
    })))
  return holdingSections(rows, true).flatMap(section => section.rows)
    .sort((a, b) => Number(a.paper) - Number(b.paper) || Math.abs(b.value || 0) - Math.abs(a.value || 0))
    .map(row => ({
      key: JSON.stringify([row.paper, row.market, row.symbol, row.side, row.currency, row.contract ? row.account : null]),
      scope: row.paper ? 'signal' : 'live',
      market: row.market,
      symbol: row.symbol,
      market_type: row.contract ? 'swap' : 'spot',
      contract: !!row.contract,
      side: row.side || 'long',
      quantity: row.quantity,
      pnl: row.pnl,
      owner: row.owner
    }))
}
