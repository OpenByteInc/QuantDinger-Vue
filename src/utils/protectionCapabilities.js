export function protectionCapabilities (broker, market, orderType = 'market') {
  const venue = String(broker || '').toLowerCase()
  const kind = String(market || '').toLowerCase()
  const swap = kind === 'swap'
  const stock = ['usstock', 'hkstock'].includes(kind)
  const fixed = swap && ['binance', 'okx', 'bitget', 'bybit', 'gate', 'gateio', 'htx', 'huobi'].includes(venue) || stock && (
    venue === 'ibkr' || kind === 'usstock' && ['alpaca', 'webull'].includes(venue) || venue === 'tiger' && orderType === 'limit'
  )
  const trailing = fixed && (swap && venue !== 'bybit' || stock && ['ibkr', 'tiger'].includes(venue) && orderType === 'limit')
  return { fixed: Boolean(fixed), trailing: Boolean(trailing), activation: Boolean(trailing && swap), singleStop: stock, minTrailing: ['binance', 'htx', 'huobi'].includes(venue) ? 0.1 : 0, maxTrailing: venue === 'binance' ? 10 : 99 }
}

export function trailingPayload (percent, activation, capabilities = {}, enabled = true) {
  if (!enabled) return { trailing_stop_pct: 0, trailing_activation_pct: 0 }
  const pct = Number(percent ?? 0)
  const start = Number(activation ?? 0)
  if (![pct, start].every(value => Number.isFinite(value) && value >= 0) || pct >= 100 || start >= 100 || start > 0 && pct <= 0) {
    throw new Error('quickTrade.protection.invalidParameters')
  }
  if (pct > 0 && !capabilities.trailing || start > 0 && !capabilities.activation) throw new Error('quickTrade.protection.unsupported')
  if (pct > 0 && (pct < capabilities.minTrailing || pct > capabilities.maxTrailing)) throw new Error('quickTrade.protection.invalidParameters')
  return {
    trailing_stop_pct: enabled && capabilities.trailing ? pct / 100 : 0,
    trailing_activation_pct: enabled && capabilities.activation && pct > 0 ? start / 100 : 0
  }
}
