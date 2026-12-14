const balanceFormat = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
})

export function formatCreditBalance (value) {
  const amount = Number(value || 0)
  return Number.isFinite(amount) ? balanceFormat.format(amount) : '—'
}
