export function runtimeNotice (strategy) {
  const health = (strategy && strategy.runtime_health) || {}
  if (String((strategy && strategy.status) || '').toLowerCase() !== 'running' ||
    health.stop_pending || health.health === 'stopping') return {}
  if (health.startup_reason === 'strategyV2.credentialRequired') {
    return { label: 'runTools.linkAccount', message: 'runTools.rebindAccount' }
  }
  if (health.unresolved_protection_count > 0) return { message: 'runTools.checkProtection' }
  if (health.startup_reason) return { label: 'runTools.startupRetry', message: 'runTools.startupDelayed' }
  return {}
}
