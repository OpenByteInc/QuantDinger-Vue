const LOGO_CDN = 'https://logoapi.sh'
const STOCK_CDN = 'https://financialmodelingprep.com/image-stock'

export function assetLogoSources (asset = {}) {
  const market = String(asset.market || '').toLowerCase()
  let symbol = String(asset.symbol || '').trim().toUpperCase()

  if (market === 'crypto') {
    symbol = symbol.replace(/^CRYPTO:/, '').replace(/[-_](SPOT|SWAP)$/, '').split('@')[0]
    if (!/^[A-Z0-9]{1,20}(?:[/_-][A-Z0-9]{1,20})?(?::[A-Z0-9]{1,20})?$/.test(symbol)) return []
    const base = symbol.split(/[/:_-]/)[0]
    return /^[A-Z0-9]{1,20}$/.test(base) ? [`${LOGO_CDN}/crypto/${base}.svg?fallback=404`] : []
  }

  if (market === 'usstock') {
    symbol = symbol.replace(/^(USSTOCK|NASDAQ|NYSE|AMEX):/, '').replace(/\.US$/, '').replace('/', '.')
    if (!/^[A-Z][A-Z0-9.-]{0,14}$/.test(symbol)) return []
  } else if (['hkstock', 'hstock'].includes(market)) {
    symbol = symbol.replace(/^(HKSTOCK:|HKEX:|HK\.?)/, '').replace(/\.HK$/, '')
    if (!/^\d{1,5}$/.test(symbol)) return []
    symbol = `${String(Number(symbol)).padStart(4, '0')}.HK`
  } else if (['cnstock', 'chinastock', 'astock'].includes(market)) {
    symbol = symbol.replace(/^(CNSTOCK|CHINASTOCK|ASTOCK):/, '')
    const match = symbol.match(/^(?:(SH|SZ|BJ)\.?)(\d{6})$|^(\d{6})(?:\.(SS|SH|SZ|BJ))?$/)
    if (!match) return []
    const code = match[2] || match[3]
    const exchange = match[1] || match[4] || (/^[569]/.test(code) ? 'SS' : /^[0123]/.test(code) ? 'SZ' : 'BJ')
    symbol = `${code}.${exchange === 'SH' ? 'SS' : exchange}`
    return [`${STOCK_CDN}/${symbol}.png`]
  } else {
    return []
  }

  return [
    `${LOGO_CDN}/ticker/${encodeURIComponent(symbol)}.svg?shape=square&fallback=404`,
    `${STOCK_CDN}/${encodeURIComponent(symbol)}.png`
  ]
}

export function assetMonogram (asset = {}) {
  let symbol = String(asset.symbol || '').trim().toUpperCase().replace(/^[A-Z]+:/, '').split('@')[0]
  if (String(asset.market || '').toLowerCase() === 'futures') symbol = symbol.replace(/[FGHJKMNQUVXZ]\d{1,4}(?:\.[A-Z]+)?$/, '').replace(/=F$/, '')
  if (/^(hkstock|hstock)$/i.test(asset.market)) {
    const code = symbol.replace(/^HK\.?/, '').replace(/\.HK$/, '')
    if (/^\d{1,5}$/.test(code)) return code.padStart(5, '0')
  }
  return symbol.split(/[/:_.-]/)[0].slice(0, 4) || '—'
}
