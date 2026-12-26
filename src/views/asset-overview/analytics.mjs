export const markets = ['USStock', 'HKStock', 'CNStock', 'Crypto', 'Forex', 'Futures', 'Fund', 'Other', 'Cash']
export const currencies = ['USD', 'CNY', 'HKD', 'EUR', 'JPY', 'USDT', 'GBP', 'USDC']
export const keyOf = r => r.market + ':' + r.symbol
export const add = (rows, key) => rows.reduce((total, r) => total + Number(r[key] || 0), 0)

export function holdingType (row) {
  if (row.contract && row.market === 'Crypto') return 'contracts'
  return row.market
}

export function holdingSections (rows, aggregate) {
  const sections = []
  for (const type of ['USStock', 'HKStock', 'CNStock', 'Fund', 'Crypto', 'contracts', 'Futures', 'Forex', 'Cash', 'Other']) {
    const items = rows.filter(r => holdingType(r) === type)
    if (!items.length) continue
    const entries = new Map()
    if (aggregate) {
      for (const r of items) {
        const k = JSON.stringify([!!r.paper, keyOf(r), r.currency, r.side || 'long', r.contract ? r.account : null])
        const entry = entries.get(k)
        if (!entry) {
          entries.set(k, { ...r, count: 1 })
          continue
        }
        entry.quantity += r.quantity
        entry.count++
        for (const field of ['value', 'pnl']) {
          entry[field] = entry[field] == null || r[field] == null ? null : entry[field] + r[field]
        }
      }
    }
    const display = aggregate ? Array.from(entries.values()) : items
    const mixed = items.some(r => !!r.paper !== !!items[0].paper)
    const notionals = items.filter(r => r.notional != null)
    const priced = items.filter(r => r.value != null)
    sections.push({
      type,
      mixed,
      notional: !mixed && notionals.length ? add(notionals, 'notional') : null,
      partialNotional: notionals.length !== items.length,
      rows: display.sort((a, b) => Math.abs(b.value || 0) - Math.abs(a.value || 0)),
      value: !mixed && priced.length ? add(priced, 'value') : null,
      incomplete: priced.length !== items.length
    })
  }
  return sections
}

export function groups (rows, key) {
  const items = new Map()
  for (const r of rows) {
    const id = key(r)
    const row = items.get(id) || { name: id, value: 0, pnl: 0, gross: 0, count: 0, quantity: 0 }
    row.value = r.value == null || row.value == null ? null : row.value + r.value
    row.gross += Math.abs(r.value || 0)
    row.quantity += (r.quantity || 0) * (r.side === 'short' ? -1 : 1)
    row.pnl = r.pnl == null || row.pnl == null ? null : row.pnl + r.pnl
    row.count++
    items.set(id, row)
  }
  return Array.from(items.values()).sort((a, b) => b.gross - a.gross)
}

export function xirr (flows) {
  if (flows.length < 2 || flows[flows.length - 1].at - flows[0].at < 86400 * 30) return null
  const npv = rate => flows.reduce((sum, p) => sum + p.value / Math.pow(1 + rate, (p.at - flows[0].at) / 31536000), 0)
  let low = -0.9999
  let high = 1000
  if (!(npv(low) > 0 && npv(high) < 0)) return null
  for (let i = 0; i < 70; i++) {
    const mid = (low + high) / 2
    if (npv(mid) > 0) low = mid
    else high = mid
  }
  return (low + high) / 2
}

// Use the prior observation as the start, with cash flows at interval end.
export function performance (points) {
  const valid = points.filter(point => Number.isFinite(point?.at) && Number.isFinite(point.total) && Number.isFinite(point.flows ?? 0))
  const first = valid.findIndex(point => point.total > 0)
  if (first < 0 || first === valid.length - 1) return { series: [] }
  const history = valid.slice(first)
  const start = history[0]
  let factor = 1
  let peak = 1
  const cash = [{ at: start.at, value: -start.total }]
  const series = history.map((point, i) => {
    const prev = history[i - 1]
    if (prev) {
      const flow = (point.flows ?? 0) - (prev.flows ?? 0)
      if (flow) cash.push({ at: point.at, value: -flow })
      factor = prev.total > 0 && factor != null ? factor * ((point.total - flow) / prev.total) : null
    }
    peak = Math.max(peak, factor)
    return { ...point, invested: start.total + (point.flows ?? 0) - (start.flows ?? 0), twr: factor == null ? null : factor - 1, drawdown: factor == null ? null : factor / peak - 1 }
  })
  const end = series[series.length - 1]
  cash.push({ at: end.at, value: end.total })
  return { series, twr: end.twr, gain: end.total - end.invested, irr: xirr(cash), drawdown: Math.min(...series.map(p => p.drawdown || 0)) }
}

export function correlation (series, a, b) {
  return coefficient(pairedReturns(series, a, b))
}

function pairedReturns (series, a, b) {
  const pairs = []
  for (let i = 1; i < series.length; i++) {
    if (series[i].at && series[i - 1].at && Math.floor(series[i].at / 3600) - Math.floor(series[i - 1].at / 3600) !== 1) continue
    const prev = series[i - 1].prices || {}
    const point = series[i].prices || {}
    if (prev[a] && prev[b] && point[a] && point[b]) pairs.push([point[a] / prev[a] - 1, point[b] / prev[b] - 1])
  }
  return pairs
}

function coefficient (pairs) {
  if (pairs.length < 20) return null
  const mean = i => add(pairs, i) / pairs.length
  const x = mean(0)
  const y = mean(1)
  let xx = 0
  let xy = 0
  let yy = 0
  for (const [u, v] of pairs) {
    xx += (u - x) ** 2
    yy += (v - y) ** 2
    xy += (u - x) * (v - y)
  }
  return xx && yy ? xy / Math.sqrt(xx * yy) : null
}

export function correlationPairs (history, comparison) {
  const names = comparison.slice(0, 5).map(item => item.name)
  const rows = []
  let samples = 0
  names.forEach((left, index) => {
    for (const right of names.slice(index + 1)) {
      const pairs = pairedReturns(history, left, right)
      samples = Math.max(samples, pairs.length)
      const value = coefficient(pairs)
      if (Number.isFinite(value)) rows.push({ left, right, value })
    }
  })
  return { rows: rows.sort((a, b) => Math.abs(b.value) - Math.abs(a.value)), samples }
}

export function shockSummary (positions, paper, market, change) {
  const eligible = positions.filter(r => !!r.paper === paper && r.market !== 'Cash' && (!market || r.market === market))
  const priced = eligible.filter(r => Number.isFinite(r.contract ? r.notional : r.value))
  const total = scenarioImpact(priced, paper, market, change)
  const rows = total == null ? [] : [...new Set(priced.map(r => r.market))].map(k => ({
    market: k, value: scenarioImpact(priced, paper, k, change)
  })).sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
  const max = Math.abs(rows[0]?.value || 0)
  rows.forEach(r => { r.width = max ? Math.abs(r.value) / max * 100 : 0 })
  return { total, rows, count: priced.length, skipped: eligible.length - priced.length }
}

export function scenarioImpact (positions, paper, market, change) {
  if (!Number.isFinite(change) || change < -100 || change > 500) return null
  let exposure = 0
  let priced = false
  for (const row of positions) {
    if (!!row.paper !== paper || row.market === 'Cash' || (market && row.market !== market)) continue
    const amount = row.contract ? row.notional : row.value
    if (!Number.isFinite(amount)) continue
    exposure += row.contract && row.side === 'short' ? -amount : amount
    priced = true
  }
  return priced ? exposure * change / 100 : null
}

export function projected (rows, targets, total) {
  const current = groups(rows, r => r.market)
  return markets.map(market => {
    const item = current.find(v => v.name === market)
    const value = item ? item.value : 0
    const percent = Number(targets[market] || 0)
    return { market, value, percent, delta: total * percent / 100 - value }
  })
}

export const quoteCurrencies = { USStock: 'USD', HKStock: 'HKD', CNStock: 'CNY' }

function importAmount (value) {
  if (value == null) return null
  if (typeof value !== 'number' && typeof value !== 'string') return NaN
  const raw = String(value).trim()
  if (!raw) return null
  if (!/^\+?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)) return NaN
  const amount = Number(raw)
  if (!(amount > 0 && amount <= 1e15)) return NaN
  // Match the scale of the serialized number checked by the ledger.
  const [mantissa, exponent = '0'] = String(amount).split('e')
  const decimals = (mantissa.split('.')[1] || '').length - Number(exponent)
  return decimals <= 18 ? amount : NaN
}

export function validateBatch (rows, positions, account) {
  const key = row => [row.market, row.symbol, row.side, row.currency].join('|')
  const seen = new Set(positions.filter(p => p.account === account).map(key))
  return rows.map(item => {
    const row = {
      account,
      market: String(item.market || '').trim(),
      symbol: String(item.symbol || '').toUpperCase().trim(),
      side: item.side || 'long',
      currency: String(item.currency || '').toUpperCase().trim(),
      quantity: importAmount(item.quantity),
      cost: importAmount(item.cost),
      group: String(item.group || ''), sector: String(item.sector || '')
    }
    if (row.market === 'Cash') row.symbol = row.currency
    if (row.market === 'Crypto' && !row.symbol.includes('/')) row.symbol += '/' + row.currency
    const id = key(row)
    const quote = quoteCurrencies[row.market]
    if (seen.has(id)) row.issueKey = 'duplicate'
    if (!/^[A-Z0-9^][A-Z0-9. /_:=+^-]{0,43}$/.test(row.symbol) || !markets.includes(row.market) ||
        !currencies.includes(row.currency) || !['short', 'long'].includes(row.side) ||
        (row.market === 'Crypto' && (row.symbol.split('/').length !== 2 || !row.symbol.endsWith('/' + row.currency))) ||
        (row.market === 'Cash' && row.side !== 'long') || (quote && quote !== row.currency) ||
        !Number.isFinite(row.quantity) || Number.isNaN(row.cost)) row.issueKey = 'invalid'
    seen.add(id)
    return row
  })
}

function withStrategyCounts (rows) {
  const owners = new Map()
  for (const { key, id } of rows) {
    if (!owners.has(key)) owners.set(key, new Set())
    owners.get(key).add(id)
  }
  return rows.map(r => ({ ...r, shared: owners.get(r.key).size }))
}

function isResidual ({ status, assetType, account, symbol, quantity }) {
  if (status !== 'stopped' || assetType !== 'spot' || account.stale || account.partial) return false
  const holding = account.rows?.find(r => r.market === 'Crypto' && !r.contract && r.symbol === symbol)
  if (!holding || !(holding.quantity > 0) || !(holding.value > 0)) return false
  const usd = Number(quantity) * holding.value / holding.quantity
  return usd > 0 && usd < 0.01 - Number.EPSILON
}

export function strategyDisplay (rows, showResiduals, fresh) {
  if (!fresh) return { items: rows, residuals: 0 }
  const regular = rows.filter(r => !isResidual(r))
  const residuals = rows.length - regular.length
  return { items: showResiduals || !residuals ? rows : withStrategyCounts(regular), residuals }
}

export function strategyPositions (rows, accounts, configured) {
  const visible = new Map(accounts.filter(a => a.kind === 'api').map(a => [a.id, a]))
  const linked = new Map(configured.filter(a => a.enabled && a.kind === 'api' && visible.has(a.id))
    .map(a => [String(a.credential), visible.get(a.id)]))
  const matches = []
  for (const row of rows) {
    const account = linked.get(String(row.credential))
    if (!account || !row.symbol || !(row.quantity > 0)) continue
    const key = JSON.stringify([account.id, row.market, row.product, row.symbol])
    let assetType = row.market
    if (row.market === 'Crypto' && row.product === 'spot') assetType = 'spot'
    if (row.market === 'Crypto' && row.product === 'swap') assetType = 'contracts'
    matches.push({ ...row, account, key, assetType })
  }
  return withStrategyCounts(matches)
}

export function paperSeries (history, days) {
  const latest = days[days.length - 1]
  if (!latest) return []
  let start = history.length
  const key = JSON.stringify(latest.scope)
  while (start > 0 && JSON.stringify(history[start - 1].scope) === key) start--
  return history.slice(start)
}

export function accountSummaries (snapshot) {
  return [false, true].flatMap(paper => {
    const accounts = (snapshot.accounts || []).filter(a => !!a.paper === paper)
    if (!accounts.length) return []
    const rows = accounts.flatMap(a => a.rows)
    const totals = paper ? snapshot.paper || {} : snapshot
    return [{
      paper, count: rows.filter(r => r.market !== 'Cash').length,
      pnl: totals.unknown && !rows.some(r => r.pnl != null) ? null : totals.pnl ?? null,
      exposure: totals.exposure ?? null, cash: totals.cash ?? null, unknown: totals.unknown,
      contracts: rows.some(r => r.contract), marginMissing: accounts.some(a => a.marginMissing)
    }]
  })
}
