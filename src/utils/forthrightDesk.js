import { broker } from '@/api/broker'

export async function fdCall (method, credentialId, data = {}) {
  const response = await broker.forthright.forthrightRequest(method, { ...data, credential_id: credentialId })
  const result = response?.data?.success != null ? response.data : response
  if (!result || result.success === false) throw new Error(result?.error || 'brokerAccounts.forthright.serviceUnavailable')
  return result.data
}

export function restrictionText (access, t) {
  const label = key => t('brokerAccounts.forthright.' + key)
  if (!access?.available) return label('restrictions') + ' · ' + label('unavailable')
  const allowed = value => label(value === 0 && access.client_status === 'A' ? 'allowed' : 'restricted')
  return [
    (access.markets || []).join(' / ') || label('tradeDenied'),
    label('buy') + ' ' + allowed(access.not_allow_buy),
    label('sell') + ' ' + allowed(access.not_allow_sell),
    label('riskExpiry') + ' ' + (access.risk_assessment_expiry_date || '—')
  ].join('   ·   ')
}

export function bindingText (data, t) {
  return (data.accounts || [data]).filter(row => row.account_type === 'securities')
    .map(row => '#' + row.credential_id + '  ' + restrictionText(row.restrictions, t)).join('\n')
}

export const strategies = ['ordinary', 'down', 'up', 'both', 'OCO', 'timeOrder', 'tracking', 'TWAP', 'VWAP', 'grid']

const down = ['slo_trigger_price', 'slo_order_price']
const up = ['spo_trigger_price', 'spo_order_price']
const algo = ['algo_start_time', 'algo_end_time', 'algo_interval', 'algo_max_ratio']
const grid = ['market_price', 'init_base_price', 'ud_type', 'grid_up_value', 'grid_down_value',
  'buy_type', 'sell_type', 'up_price', 'down_price', 'up_qty', 'down_qty', 'qty']
export const inputs = [[], down, up, down.concat(up), down.concat(up), ['end_time'], ['to_type', 'trailing_price'], algo, algo, grid]

export function stockOptions (kind, values, tradeType, terms = {}) {
  const options = { trade_type: tradeType }
  if (terms.code) options.order_type = terms.code
  if (terms.validity && terms.validity !== '0') {
    const zone = terms.market === 'HKStock' ? 'Asia/Hong_Kong' : 'America/New_York'
    const local = new Intl.DateTimeFormat('sv-SE', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' })
    const start = local.format(new Date())
    const days = (Date.parse(terms.until) - Date.parse(start)) / 86400000
    if (!Number.isFinite(days) || days < 0 || days > 90) throw new Error('brokerAccounts.invalidOrder')
    options.order_valid_type = terms.validity
    options.order_valid_begindate = Number(start.replaceAll('-', ''))
    options.order_valid_enddate = Number(terms.until.replaceAll('-', ''))
  }
  if (kind === '0') return options
  options.strategy_type = kind
  options.fields = {}
  for (const key of inputs[kind]) {
    const value = String(values[key] ?? '').trim()
    if (!value && ['algo_interval', 'algo_max_ratio'].includes(key)) continue
    const text = key.endsWith('_time') || key.endsWith('_type')
    if (!value || (!text && (!Number.isFinite(Number(value)) || Number(value) < 0))) throw new Error('brokerAccounts.invalidOrder')
    options.fields[key] = text ? value : Number(value)
  }
  return options
}

export function previewText (quote, side, t) {
  const label = key => t('brokerAccounts.forthright.' + key)
  const fee = quote.fee
  const cap = label(side === 'buy' ? 'maxBuy' : 'maxSell') + ' ' + (quote.maximum ?? '—')
  const cost = fee
    ? [fee.total + ' ' + fee.currency, label('commission') + ' ' + fee.commission,
    label('charges') + ' ' + fee.market_charge].join(' · ')
    : label('ticket.noEstimate')
  return cap + '\n' + label('preview') + ' ' + cost
}
