const text = value => typeof value === 'string' ? value.trim() : ''
const rows = value => Array.isArray(value) ? value : []

// Keep the order of tickers, signed numbers, ranges and units inside RTL prose.
const reportFigure = /(\b\d{3,6}\.[A-Z]{1,6}\b|(?:\b[A-Z]{2,5} ?|[$€£¥])?[+−-]?[\d٠-٩]+(?:[.,٫٬:][\d٠-٩]+| ?[-–—~−/] ?[+−-]?[\d٠-٩]+)*(?: ?(?:[A-Z]{2,6}\b|bps?\b|[x×%٪]))?)/g
export const ResearchText = {
  functional: true,
  props: { value: String },
  render (h, { props, parent }) {
    const value = String(props.value || '')
    if (!/^ar/.test(parent?.$i18n?.locale) && !/[\u0600-\u06ff]/.test(value)) return [value]
    return value.split(reportFigure).map((part, i) => i % 2
      ? h('bdi', { attrs: { dir: 'ltr' }, style: { whiteSpace: part.length <= 24 ? 'nowrap' : 'normal' } }, part)
      : part)
  }
}

const finite = value => {
  if (typeof value !== 'number' && !text(value)) return null
  return Number.isFinite(Number(value)) ? Number(value) : null
}

export function sourceUrl (value) {
  if (!/^https?:\/\//i.test(text(value))) return ''
  try {
    const url = new URL(value)
    return url.username || url.password ? '' : url.href
  } catch {
    return ''
  }
}

export function researchNote (report) {
  const raw = report?.research_note
  const sources = []
  const byId = new Map()
  for (const row of rows(raw?.sources)) {
    const url = sourceUrl(row?.url)
    const title = text(row?.title) || text(row?.source) || url
    if (!title) continue
    const id = text(row?.id)
    if (id && byId.has(id)) continue
    const source = { id, title, url, source: text(row?.source), date: text(row?.date), number: sources.length + 1 }
    sources.push(source)
    if (id) byId.set(id, source)
  }
  const sections = []
  for (const row of rows(raw?.sections)) {
    const paragraphs = rows(row?.paragraphs).map(text).filter(Boolean)
    if (!paragraphs.length) continue
    const refs = [...new Set(rows(row?.evidence_refs).map(text).filter(Boolean))]
    sections.push({ title: text(row.title), paragraphs, citations: refs.map(id => byId.get(id)).filter(Boolean) })
  }
  return { headline: text(raw?.headline), standfirst: text(raw?.standfirst), sections, sources }
}

export function publicationDecision (report) {
  const profile = report?.decision_profile
  const method = report?.methodology
  const action = !report?.research_note || method?.action_supplied === true ? profile?.decision : null
  const confidence = action && (!report?.research_note || method?.action_confidence_supplied === true)
    ? finite(profile?.confidence)
    : null
  return {
    action,
    confidence: confidence == null ? null : Math.max(0, Math.min(100, confidence)),
    incomplete: method?.note_incomplete === true
  }
}

export function reportQuote (report) {
  const equity = report?.evidence_snapshot?.collection?.equity
  const observations = rows(report?.evidence_snapshot?.observations)
  const price = observations.find(item => ['quote.price', 'current_price'].includes(item?.metric)) ||
    observations.find(item => item?.metric === 'indicator.current_price')
  const quote = equity?.price
  const value = finite(quote?.price) ?? finite(price?.value)
  if (value == null || value === 0) return null
  const chart = quote?.price == null && price?.metric === 'indicator.current_price'
  const bars = rows(report?.price_chart?.bars)
  const last = bars[bars.length - 1]
  const chartTime = chart && finite(last?.close) === value ? last.timestamp : null
  const change = finite(quote?.changePercent) ?? finite(observations.find(item => item?.metric === 'quote.changePercent')?.value)
  const previous = finite(quote?.previousClose) ?? finite(observations.find(item => item?.metric === 'quote.previousClose')?.value)
  return {
    value,
    change: change === 0 && !previous ? null : change,
    currency: report.instrument?.quote_currency || equity?.currency || '',
    close: quote?.basis === 'daily_close',
    chart,
    timestamp: quote?.basis === 'daily_close' ? equity.last_session || quote.timestamp : chartTime || quote?.timestamp || price?.as_of
  }
}

export function chartSessionDates (bars, timeZone) {
  const options = { year: 'numeric', month: '2-digit', day: '2-digit' }
  let formatter
  try {
    formatter = new Intl.DateTimeFormat('en-US', { ...options, timeZone: timeZone || 'UTC' })
  } catch {
    formatter = new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' })
  }
  return bars.map(({ timestamp }) => {
    if (typeof timestamp === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(timestamp)) return timestamp
    const date = new Date(timestamp)
    if (timestamp == null || !Number.isFinite(date.getTime())) return ''
    const fields = Object.fromEntries(formatter.formatToParts(date).map(({ type, value }) => [type, value]))
    return [fields.year, fields.month, fields.day].join('-')
  })
}

export function financialPeriodKey (type) {
  if (type === 'ttm') return 'fastAnalysis.metricPart.ttm'
  return 'equityResearch.' + (type === 'quarterly' ? 'quarter' : type)
}

export function latestFinancials (equity) {
  const [period] = rows(equity?.financial_periods)
    .filter(row => row?.period_end && row.currency && ['quarterly', 'annual', 'interim', 'ttm'].includes(row.period_type) &&
      (finite(row.total_revenue) != null || finite(row.net_income) != null))
    .sort((a, b) => String(b.period_end).localeCompare(String(a.period_end)) ||
      Number(a.period_type === 'ttm') - Number(b.period_type === 'ttm'))
  if (!period) return null
  const figures = [['sales', 'total_revenue', 'revenue_yoy_pct'], ['netIncome', 'net_income', 'net_income_yoy_pct']]
    .map(([label, key, yoy]) => ({ label, value: finite(period[key]), change: finite(period[yoy]) }))
    .filter(row => row.value != null)
  return { period, figures, periodKey: financialPeriodKey(period.period_type) }
}
