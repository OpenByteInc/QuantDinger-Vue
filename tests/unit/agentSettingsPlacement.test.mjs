import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import messages from '../../src/locales/lang/agent-connect.js'

const read = path => fs.readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8')

test('research opens the existing personal token component, not a new authorization flow', () => {
  const source = read('views/ai-analysis/components/CopilotWorkbench.vue')
  assert.match(source, /ProfileAgentTokens: \(\) => import\('@\/views\/profile\/components\/ProfileAgentTokens.vue'\)/)
  assert.match(source, /<profile-agent-tokens /)
  assert.match(source, /v-if="agentConnectVisible && agentGatewayEnabled"/)
  assert.doesNotMatch(source, /AgentConnectModal|issueMyAgentToken|listMyAgentAudit/)
})

test('profile removes the duplicate tab and redirects legacy links to research', () => {
  const source = read('views/profile/index.vue')
  assert.doesNotMatch(source, /<profile-agent-tokens|key="agentTokens"/)
  assert.match(source, /rawTab === 'agentTokens' && this.agentGatewayEnabled/)
  assert.match(source, /path: '\/ai-asset-analysis', query: \{ connectAI: '1' \}/)
})

test('existing settings keep token and audit actions with a compact localized guide', () => {
  const source = read('views/profile/components/ProfileAgentTokens.vue')
  for (const method of ['openIssueModal', 'confirmRevoke', 'loadAudit']) assert.ok(source.includes(method))
  assert.match(source, /manage-section-actions|refreshActiveTab/)
  assert.doesNotMatch(source, /openMcpDocs|agentTokens\.docs/)
  const keys = Object.keys(messages['en-US']).sort()
  for (const locale of ['zh-CN', 'zh-TW']) assert.deepEqual(Object.keys(messages[locale]).sort(), keys)
  assert.match(source, /<agent-usage-guide/)
  const guide = read('views/profile/components/AgentUsageGuide.vue')
  assert.ok(guide.includes("$t('agentConnect.cost')"))
  assert.match(guide, /guide-info|info-circle/)
  assert.doesNotMatch(guide, /class="guide-cost"/)
  assert.doesNotMatch(guide, /deployment-help|guide-docs|currentInstance/)
})

function guideHarness ({ secure = true, write = async () => {}, fallback = true } = {}) {
  const source = read('views/profile/components/AgentUsageGuide.vue')
  const script = source.match(/<script>([\s\S]*?)<\/script>/)[1].replace('export default', 'var component =')
  const context = { window: { location: { origin: 'https://example.test' }, isSecureContext: secure }, navigator: { clipboard: { writeText: write } }, document: { execCommand: () => fallback } }
  vm.runInNewContext(script, context)
  let selections = 0
  const instance = { ...context.component.data.call({ initialCli: false }), $refs: { promptText: { focus () {}, select () { selections++ } } }, $t: (key, params) => messages['en-US'][key].replace('{instance}', params.instance) }
  Object.defineProperty(instance, 'prompt', { get: () => context.component.computed.prompt.call(instance) })
  return { instance, copy: () => context.component.methods.copyPrompt.call(instance), selections: () => selections }
}

test('copy sends the selected prompt with instance address but never a token', async () => {
  let copied
  const guide = guideHarness({ write: async text => { copied = text } })
  await guide.copy()
  assert.match(copied, /https:\/\/example.test/)
  assert.doesNotMatch(copied, /qd_agent_/)
  assert.equal(guide.instance.feedback, 'agentConnect.copied')
  assert.equal(guide.instance.copying, false)
  guide.instance.selected = 'research'
  await guide.copy()
  assert.equal(copied, messages['en-US']['agentConnect.researchPrompt'])
})

test('CLI deep links reuse the research modal and the same scoped token settings', () => {
  const workbench = read('views/ai-analysis/components/CopilotWorkbench.vue')
  assert.match(workbench, /this\.openAgentConnect\(query\.agentGuide === 'cli'\)/)
  assert.match(workbench, /delete query\.agentGuide/)
  assert.match(workbench, /<profile-agent-tokens :initial-cli="showCliGuide"/)
  assert.match(read('views/profile/components/ProfileAgentTokens.vue'), /<agent-usage-guide :initial-cli="initialCli"/)
  assert.match(read('views/profile/components/AgentUsageGuide.vue'), /https:\/\/pypi.org\/project\/quantdinger-cli\//)
})

test('CLI setup copies shell-specific commands without embedding a token or trading', async () => {
  let copied
  const guide = guideHarness({ write: async text => { copied = text } })
  guide.instance.cli = true
  for (const shell of ['PowerShell', 'Bash']) {
    guide.instance.shell = shell
    await guide.copy()
    assert.match(copied, /^python -m pip install -U quantdinger-cli\n/)
    assert.match(copied, /QUANTDINGER_BASE_URL ?= ?'https:\/\/example\.test'/)
    assert.match(copied, shell === 'PowerShell' ? /Read-Host .* -AsSecureString/ : /read -rsp /)
    assert.match(copied, /qd health[\s\S]+qd whoami/)
    assert.doesNotMatch(copied, /qd_agent_|qd trade|qd strategy start/)
    assert.equal(guide.instance.feedback, 'agentConnect.cliCopied')
  }
  guide.instance.shell = 'examples'
  await guide.copy()
  assert.match(copied, /qd portfolio positions --overview/)
  assert.doesNotMatch(copied, /QUANTDINGER_AGENT_TOKEN|--key|--confirm-live/)
})

test('CLI examples keep loopback HTTP and omit unusable or unsafe addresses', () => {
  const { instance } = guideHarness()
  instance.cli = true
  instance.instance = 'http://127.0.0.1:8898'
  assert.ok(instance.prompt.includes(instance.instance))
  for (const origin of ['http://example.org', "https://a'b", 'https://a$(test)', 'https://a/login']) {
    instance.instance = origin
    assert.ok(!instance.prompt.includes(origin))
    assert.match(instance.prompt, /QUANTDINGER_BASE_URL \(HTTPS\)/)
  }
})

test('clipboard errors provide manual selection without a false success', async () => {
  const guide = guideHarness({ write: async () => { throw new Error('denied') } })
  await guide.copy()
  assert.equal(guide.instance.feedback, 'agentConnect.copyFailed')
  assert.equal(guide.selections(), 1)
  assert.equal(guide.instance.copying, false)
})

test('HTTP deployments use fallback copy and report failure correctly', async () => {
  for (const fallback of [true, false]) {
    const guide = guideHarness({ secure: false, fallback })
    await guide.copy()
    assert.equal(guide.instance.feedback, fallback ? 'agentConnect.copied' : 'agentConnect.copyFailed')
  }
})

test('switching examples or destroying the popup ignores stale copy completion', async () => {
  for (const destroyed of [false, true]) {
    let finish
    const guide = guideHarness({ write: () => new Promise(resolve => { finish = resolve }) })
    const copying = guide.copy()
    if (destroyed) guide.instance._isDestroyed = true
    else guide.instance.selected = 'strategy'
    finish()
    await copying
    assert.equal(guide.instance.feedback, '')
  }
})

function tokenCopyHarness (write, fallback = true, secure = true) {
  const source = read('views/profile/components/ProfileAgentTokens.vue')
  const script = source.match(/<script>([\s\S]*?)<\/script>/)[1]
    .replace(/import[\s\S]*?from ['"][^'"]+['"]/g, '').replace('export default', 'var component =')
  let removed = 0
  const context = {
    AgentUsageGuide: {}, navigator: { clipboard: { writeText: write } }, window: { isSecureContext: secure },
    document: { createElement: () => ({ select () {} }), execCommand: () => fallback,
      body: { appendChild () {}, removeChild () { removed++ } } }
  }
  vm.runInNewContext(script, context)
  const messages = []
  const instance = { $t: key => key, $message: { success: message => messages.push(['success', message]), warning: message => messages.push(['warning', message]) } }
  return { copy: () => context.component.methods.copyToken.call(instance, 'test-only-value'), messages, removed: () => removed }
}

test('token copy waits for clipboard success and exposes denial', async () => {
  let finish
  const pending = tokenCopyHarness(() => new Promise(resolve => { finish = resolve }))
  const run = pending.copy()
  assert.equal(pending.messages.length, 0)
  finish()
  await run
  assert.equal(pending.messages[0][0], 'success')
  const denied = tokenCopyHarness(async () => { throw new Error('Denied') })
  await denied.copy()
  assert.deepEqual(denied.messages, [['warning', 'common.copyFailed']])
})

test('fallback token copy removes secret textarea even on failure', async () => {
  const harness = tokenCopyHarness(undefined, false, false)
  await harness.copy()
  assert.equal(harness.removed(), 1)
  assert.deepEqual(harness.messages, [['warning', 'common.copyFailed']])
})
