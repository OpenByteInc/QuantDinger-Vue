import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const code = readFileSync(new URL('../../src/utils/runtimeNotice.js', import.meta.url), 'utf8')
const { runtimeNotice } = await import('data:text/javascript,' + encodeURIComponent(code))

test('startup notices do not change the desired state or override stop progress', () => {
  const waiting = { status: 'running', runtime_health: { startup_reason: 'strategyV2.credentialRequired' } }
  assert.equal(runtimeNotice(waiting).message, 'runTools.rebindAccount')
  assert.equal(runtimeNotice(waiting).label, 'runTools.linkAccount')
  assert.equal(waiting.status, 'running')
  assert.deepEqual(runtimeNotice({ ...waiting, status: 'stopped' }), {})
  waiting.runtime_health.stop_pending = true
  assert.deepEqual(runtimeNotice(waiting), {})
})

test('protection takes priority over a temporary startup notice', () => {
  const health = { startup_reason: 'marketData.rate_limited' }
  const strategy = { status: 'running', runtime_health: health }
  assert.equal(runtimeNotice(strategy).label, 'runTools.startupRetry')
  health.unresolved_protection_count = 1
  assert.equal(runtimeNotice(strategy).message, 'runTools.checkProtection')
  assert.deepEqual(runtimeNotice({ status: 'running' }), {})
})
