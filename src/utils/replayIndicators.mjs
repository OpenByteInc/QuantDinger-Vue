import { parseIndicatorParamSpecs, castIndicatorParamValue } from './indicatorParams.mjs'

export function replayIndicatorCode (indicator) {
  const hidden = Number(indicator.code_hidden) === 1 || (Number(indicator.is_buy) === 1 && Number(indicator.is_encrypted) === 1)
  return String(hidden ? (indicator.runtime_code || indicator.runtimeCode || indicator.run_code || '') : (indicator.code || ''))
}

export function replayIndicatorParams (code, values = {}) {
  return Object.fromEntries(parseIndicatorParamSpecs(code).map(spec => [
    spec.name, castIndicatorParamValue(values[spec.name] ?? spec.defaultValue, spec.type)
  ]))
}

export function createReplayIndicator (indicator, params) {
  const code = replayIndicatorCode(indicator)
  if (!code.trim()) return null
  const id = `replay-py-${indicator.id}`
  return {
    ...indicator,
    id,
    instanceId: id,
    originalId: indicator.id,
    type: 'python',
    code,
    params: replayIndicatorParams(code, params),
    visible: true
  }
}
