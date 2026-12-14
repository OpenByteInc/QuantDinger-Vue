export function assetStart () {
  const path = localStorage.getItem('qd.asset.start')
  return ['/ai-asset-analysis', '/strategy-center', '/indicator-ide'].includes(path) ? path : '/portfolio'
}
