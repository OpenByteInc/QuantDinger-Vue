// Observe the existing chart without owning its data loader or indicator lifecycle.
export function observeChart (chart, { onChange, onData, onCrosshair }) {
  const bindings = [
    ['onVisibleRangeChange', onChange],
    ['onDataReady', onData],
    ['onCrosshairChange', onCrosshair]
  ]
  bindings.forEach(([name, handler]) => chart.subscribeAction(name, handler))
  return () => bindings.forEach(([name, handler]) => chart.unsubscribeAction(name, handler))
}

export function dataSignature (rows) {
  const first = rows[0]; const last = rows.at(-1)
  return [rows.length, first?.timestamp, last?.timestamp, last?.open, last?.high, last?.low, last?.close, last?.volume].join(':')
}
