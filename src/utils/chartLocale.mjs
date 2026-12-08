export const chartLocaleKeys = {
  time: 'dashboard.indicator.tooltip.time',
  open: 'dashboard.indicator.tooltip.open',
  high: 'dashboard.indicator.tooltip.high',
  low: 'dashboard.indicator.tooltip.low',
  close: 'dashboard.indicator.tooltip.close',
  volume: 'dashboard.indicator.tooltip.volume',
  turnover: 'dashboard.indicator.tooltip.turnover',
  change: 'dashboard.indicator.tooltip.change'
}

export function buildChartLocale (translate) {
  return Object.fromEntries(Object.entries(chartLocaleKeys).map(([field, key]) => [field, `${translate(key)}: `]))
}
