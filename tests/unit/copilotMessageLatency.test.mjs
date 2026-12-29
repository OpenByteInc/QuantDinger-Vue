import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { researchRequest } from '../../src/views/ai-analysis/components/researchComposer.mjs'
import { appendPastedText, splitPastedText, isLongPaste } from '../../src/views/ai-analysis/components/pastedText.mjs'
import { documentPayloads, DOCUMENT_LIMITS, finishDocument } from '../../src/views/ai-analysis/components/documentChunks.mjs'

const require = createRequire(import.meta.url)
const compiler = require('vue/compiler-sfc')
const source = fs.readFileSync(new URL('../../src/views/ai-analysis/components/CopilotWorkbench.vue', import.meta.url), 'utf8')
const descriptor = compiler.parse({ source })
const ast = compiler.compileScript(descriptor, { id: 'copilot-latency' }).scriptAst
const declaration = ast.find(node => node.type === 'ExportDefaultDeclaration').declaration
const methods = declaration.properties.find(node => node.key.name === 'methods').value.properties

function loadMethods (names, dependencies = {}) {
  const code = methods.filter(node => names.includes(node.key.name)).map(node => descriptor.script.content.slice(node.start, node.end)).join(',')
  return new Function(...Object.keys(dependencies), `let localId = 0; return ({${code}})`)(...Object.values(dependencies))
}

function deferred () {
  let resolve
  const promise = new Promise(done => { resolve = done })
  return { promise, resolve }
}

function reportView (message) {
  return {
    ...loadMethods(['askAboutReport', 'reportMessageByReportId', 'reportId', 'reportTargetLabel', 'professionalArtifact', 'reportInstrument',
      'selectWatch', 'clearReportReference', 'clearResearchSymbol', 'normalizeSymbolOption', 'usePrompt', 'buildChatContext'],
    { splitPastedText, researchResponseContract: () => '' }),
    messages: [message], context: { market: 'USStock', symbol: 'GILD', holdingScope: 'live' },
    selectedHolding: 'live-1', draft: '', attachments: [{ name: 'note.png' }], $refs: {},
    $nextTick: fn => fn(), resizeComposer () {}, seedSymbolOptions () {}, symbolOptionValue: item => item.symbol,
    i18nText: (key, fallback, values) => values?.label || fallback,
    inferSymbolFromText: () => ({ symbol: 'GILD', market: 'USStock' }), priceFor: () => null,
    macroContextForPlan: () => ({}), symbolContextMode: () => 'locked', pendingAgentTaskContext: () => null
  }
}

test('historical report follow-ups lock the report instrument and preserve a user draft', async () => {
  const msg = { id: 87, actions: [{ payload: { reportId: 'local-4' } }],
    reportTarget: { market: 'USStock', symbol: 'GILD', instrument_id: 'USStock:GILD' },
    report: { report: { schema_version: 'professional_report_v1', instrument: { market: 'HKStock', canonical_symbol: '09636.HK' } } } }
  const vm = reportView(msg)
  vm.draft = 'Compare with GILD'
  await vm.askAboutReport('local-4')
  assert.equal(vm.draftReferencedReportId, 87)
  assert.equal(vm.draft, 'Compare with GILD')
  assert.equal(vm.attachments[0].name, 'note.png')
  assert.equal(vm.selectedHolding, '')
  const payload = vm.buildChatContext(vm.draft, vm.draftContextLock)
  assert.equal(payload.selected_symbol, '09636.HK')
  assert.equal(payload.locked_symbol, '09636.HK')
  assert.equal(payload.market, 'HKStock')
  assert.equal(payload.instrument_id, '')
  assert.equal(payload.holding_scope, undefined)
  vm.selectWatch({ market: 'USStock', symbol: 'GILD' })
  assert.equal(vm.draftReferencedReportId, null)
  assert.equal(vm.draftContextLock, null)
  assert.equal(vm.draft, 'Compare with GILD')
  vm.draft = ''
  await vm.askAboutReport(87)
  assert.equal(vm.draft, 'HKStock:09636.HK')
  vm.clearReportReference()
  assert.equal(vm.draft, '')
  await vm.askAboutReport(87, 'Review the evidence')
  assert.equal(vm.draft, 'Review the evidence')
  assert.equal(vm.draftContextLock.symbol, '09636.HK')
  vm.usePrompt('Another task')
  assert.equal(vm.draftReferencedReportId, null)
  assert.equal(vm.draftContextLock, null)
})

test('a late report save cannot take over another conversation', async () => {
  const msg = { localId: 'local-1', report: {}, reportTarget: { market: 'USStock', symbol: 'ABC' } }
  const vm = reportView(msg)
  const save = deferred()
  vm.persistCopilotMessage = () => save.promise
  const pending = vm.askAboutReport(msg.localId)
  vm.messages = []
  vm.draft = 'new conversation'
  msg.id = 23
  save.resolve()
  await pending
  assert.equal(vm.draft, 'new conversation')
  assert.equal(vm.context.symbol, 'GILD')
  assert.equal(vm.draftReferencedReportId, undefined)
})

test('slow history responses cannot overwrite the selected report', async () => {
  const first = deferred()
  const latest = [{ id: 2, report: {} }]
  const vm = {
    ...loadMethods(['loadHistory'], { getChatHistory: ({ session_id: id }) => id === 1 ? first.promise : { data: latest } }),
    resetComposerDraft () {}, clearResearchSymbol () {}, normalizeMessages: rows => rows, loadSessionMemory () {},
    scrollToBottom (options) { this.report = options.report }
  }
  const pending = vm.loadHistory(1)
  await vm.loadHistory(2)
  first.resolve({ data: [{ id: 1 }] })
  await pending
  assert.equal(vm.messages, latest)
  assert.equal(vm.report, true)
})

test('long reports open at the heading and streaming leaves readers in place', () => {
  const panel = { scrollTop: 100, scrollHeight: 1400, clientHeight: 400, getBoundingClientRect: () => ({ top: 100 }),
    querySelector: () => ({ offsetHeight: 900, getBoundingClientRect: () => ({ top: 350 }) }) }
  panel.contains = () => true
  const vm = { ...loadMethods(['scrollToBottom', 'alignReport']), $nextTick: fn => fn(), $refs: { messages: panel } }
  vm.scrollToBottom({ followOnly: true })
  assert.equal(panel.scrollTop, 100)
  vm.scrollToBottom({ report: true })
  assert.equal(panel.scrollTop, 338)
  panel.scrollTop = 990
  vm.scrollToBottom({ followOnly: true })
  assert.equal(panel.scrollTop, 1400)
})

test('document evidence cannot select symbols or trigger keyword searches', async () => {
  const unexpected = () => { throw new Error('Attachment content must be classified semantically') }
  const vm = {
    ...loadMethods(['macroContextForPlan', 'buildChatContext'], { splitPastedText, researchResponseContract: () => '' }),
    inferSymbolFromText: unexpected, findLocalSymbolMatch: unexpected, symbolSearchCandidates: unexpected,
    normalizeSymbolOption: value => value || null, context: null,
    priceFor: unexpected,
    symbolContextMode: () => 'auto_infer', pendingAgentTaskContext: () => null,
    i18nText: () => '', activeResearchMode: 'market'
  }
  const message = appendPastedText('Summarize attached data', [{ name: 'report.txt', text: 'page/paragraph BTC/USDT news macro' }])
  const context = vm.buildChatContext(message)
  assert.equal(context.symbol, '')
  assert.equal(context.mentioned_symbol, '')
})

test('a selected holding contributes its scope only for the matching instrument', () => {
  const vm = {
    ...loadMethods(['buildChatContext', 'normalizeSymbolOption'], { splitPastedText, researchResponseContract: () => '' }),
    context: { market: 'USStock', symbol: 'XYZ', holdingScope: 'paper' },
    inferSymbolFromText: () => null, priceFor: () => null, macroContextForPlan: () => ({ events: [], enabled: false }),
    symbolContextMode: () => 'selected', pendingAgentTaskContext: () => null, i18nText: () => '', activeResearchMode: 'market'
  }
  assert.equal(vm.buildChatContext('Review this position').holding_scope, 'paper')
  assert.equal(vm.buildChatContext('Switch', { market: 'Crypto', symbol: 'XYZ' }).holding_scope, undefined)
  assert.equal(vm.buildChatContext('Switch', { market: 'USStock', symbol: 'ABC' }).holding_scope, undefined)
})

test('agent answer follows the latest message only when the reader is near the bottom', () => {
  const message = { content: 'Checking', isThinking: true }
  let scrolls = 0
  const ctx = {
    ...loadMethods(['updateAgentAnswer']), messages: [message],
    $refs: { messages: { scrollHeight: 1000, clientHeight: 500, scrollTop: 500 } },
    $set: (target, key, value) => { target[key] = value },
    scrollToBottom: () => { scrolls++ }
  }
  ctx.updateAgentAnswer(message, 'Final answer')
  assert.equal(scrolls, 1)
  ctx.updateAgentAnswer(message, 'Final answer')
  assert.equal(scrolls, 1)
  ctx.$refs.messages.scrollTop = 0
  ctx.updateAgentAnswer(message, 'Longer answer')
  assert.equal(scrolls, 1)
  ctx.$refs.messages.scrollTop = 500
  ctx.messages.push({ role: 'user', content: 'Next question' })
  ctx.updateAgentAnswer(message, '')
  assert.equal(message.content, '')
  assert.equal(scrolls, 1)
})

function workspace (classify = async () => ({ data: { intent: 'market_analysis', should_execute: false } })) {
  const calls = { resolve: 0, classify: 0, preflight: 0, stream: [] }
  const vm = {
    ...loadMethods(['sendMessage', 'classifyAgentPlan', 'handleBackendAgentIntent', 'routingFailureMessage', 'replyIssue', 'editableQuestion'], {
      researchRequest,
      appendPastedText,
      documentPayloads,
      DOCUMENT_LIMITS,
      classifyAgentIntent: (...args) => { calls.classify++; return classify(...args) }
    }),
    canSend: true, draft: 'Analyze SPCX trend, momentum and liquidity.', researchReferences: [], pastedTexts: [], documentAttachments: [], attachments: [], messages: [], context: {},
    $set: (target, key, value) => { target[key] = value },
    thinkingText: 'thinking', text: { chatUnavailable: 'unavailable' }, $i18n: { locale: 'en-US' },
    recordCopilotEvent () {}, $nextTick () {}, scrollToBottom () {},
    $t: key => key, loadBilling () {},
    async handlePendingStrategyAgentMessage () { return false },
    async loadAgentPreflight () { calls.preflight++; this.agentPreflight = { blockers: [] } },
    async resolveMessageSymbol () { calls.resolve++; return { market: 'USStock', symbol: 'SPCX' } },
    buildChatContext (message, symbol) { return { ...symbol } },
    normalizeSymbolOption (value) { return value }, symbolOptionValue (value) { return value.symbol },
    isMonitorIntent () { return false },
    async sendMessageStream (message, attachments, reply, context) {
      calls.stream.push(context); reply.content = 'answer'; reply.isThinking = false
    },
    replacePendingAssistant (pending, value) { Object.assign(pending, value); return pending },
    async persistCopilotMessage () {},
    buildPreflightGuide () { return { content: 'configuration required', actions: [] } }
  }
  return { vm, calls }
}

test('long paste preserves the draft and short paste uses native input', () => {
  const vm = { ...loadMethods(['handlePaste'], { isLongPaste }), pastedTexts: [], draft: 'Summarize this', $t: () => 'Pasted text 1.txt' }
  let prevented = false
  const text = 'Revenue, expenses and strategy notes.\n'.repeat(100)
  vm.handlePaste({ clipboardData: { getData: () => text }, preventDefault: () => { prevented = true } })
  assert.equal(prevented, true)
  assert.equal(vm.draft, 'Summarize this')
  assert.equal(vm.pastedTexts[0].text, text)
  prevented = false
  vm.handlePaste({ clipboardData: { getData: () => 'short', items: [] }, preventDefault: () => { prevented = true } })
  assert.equal(prevented, false)
  assert.equal(vm.pastedTexts.length, 1)
})

test('pasted text reaches routing and streaming intact without image attachments', async () => {
  const { vm } = workspace()
  const text = '财务数据\n'.repeat(500)
  vm.pastedTexts = [{ name: 'text.txt', text }]
  let routed
  let sent
  vm.handleBackendAgentIntent = async content => { routed = content; return {} }
  vm.sendMessageStream = async (content, attachments) => { sent = content; assert.deepEqual(attachments, []) }
  await vm.sendMessage()
  assert.equal(routed, sent)
  assert.equal(splitPastedText(sent).items[0].text, text)
  assert.deepEqual(vm.pastedTexts, [])
  assert.equal(splitPastedText(vm.messages[0].content).items[0].text, text)
})

test('document excerpts reach the real routing and streaming methods without unselected data', async () => {
  const { vm } = workspace()
  vm.documentAttachments = [{ status: 'ready', document: finishDocument('report.pdf', 'pdf', [
    { kind: 'page', page: 1, text: 'Selected financial evidence' },
    { kind: 'page', page: 2, text: 'Unselected confidential evidence' }
  ]) }]
  let routed; let sent
  vm.handleBackendAgentIntent = async content => { routed = content; return {} }
  vm.sendMessageStream = async (content, attachments) => { sent = content; assert.deepEqual(attachments, []) }
  await vm.sendMessage()
  assert.equal(routed, sent)
  const attachment = splitPastedText(sent).items[0]
  assert.equal(attachment.format, 'PDF')
  assert.deepEqual(attachment.coverage, { selected: 1, total: 2 })
  assert.match(attachment.text, /Selected financial evidence/)
  assert.doesNotMatch(sent, /Unselected confidential evidence/)
  assert.deepEqual(vm.documentAttachments, [])
  assert.equal(vm.messages[0].content, sent)
})

test('market evidence retains the dates on both sides of midnight and flags old quotes', () => {
  const vm = { ...loadMethods(['marketObservationRows', 'agentUsageAction']), $t: k => k }
  const observations = [
    { symbol: 'ETH/USDT', observed_at_utc: '2026-12-10T16:00:00Z', reference_only: true },
    { symbol: 'BTC/USDT', venue: 'okx', timeframe: '1D', interval: {
      open: '2026-12-10T16:00:00Z', close_exclusive: '2026-12-11T16:00:00Z'
    } }
  ]
  const rows = vm.marketObservationRows({ actions: [{ type: 'agent_usage', payload: { observations } }] })
  assert.match(rows[0], /referenceOnly/)
  assert.match(rows[1], /okx.*2026-12-10 16:00:00Z.*2026-12-11 16:00:00Z/)
  assert.deepEqual(vm.marketObservationRows({}), [])
})

test('ambiguous connection failure never repeats a POST and only restores a draft explicitly', async () => {
  const { vm } = workspace()
  const original = vm.draft
  vm.sendMessageStream = async () => { throw new TypeError('network unavailable') }
  await vm.sendMessage()
  const reply = vm.messages[1]
  assert.equal(reply.failureCode, 'stream_failed')
  assert.equal(reply.content, 'researchTask.requestInterrupted')
  assert.equal(vm.draft, '')
  assert.equal(vm.editableQuestion(reply), original)
  vm.draft = 'editing'
  assert.equal(vm.editableQuestion(reply), '')
  vm.draft = ''
  vm.messages[0].attachments = [{ name: 'chart.png' }]
  assert.equal(vm.editableQuestion(reply), '')
})

test('a throttled partial answer retains the existing text, usage and a localized warning', async () => {
  const { vm } = workspace()
  vm.sendMessageStream = async (content, attachments, reply) => {
    Object.assign(reply, { content: 'partial', isThinking: false })
    throw Object.assign(new Error('private'), { streamAccepted: true, errorCode: 'rate_limit_exceeded', usage: { calls: 1 } })
  }
  await vm.sendMessage()
  assert.equal(vm.messages[1].content, 'partial')
  assert.equal(vm.messages[1].streamWarning, 'researchTask.rateLimited')
  assert.equal(vm.messages[1].ai_usage.calls, 1)
  assert.equal(vm.replyIssue({ request_status: 'insufficient_credits' }), 'creditLimit')
  assert.equal(vm.replyIssue({ request_status: 'stop' }), '')
  assert.equal(vm.replyIssue({ intent: 'interrupted' }), 'partialAnswer')
})

test('feedback sends only the saved message ID and rating and preserves the last confirmed rating', async () => {
  const calls = []
  const vm = {
    ...loadMethods(['canRateReply', 'replyRating', 'rateReply'], { trackCopilotEvent: async p => {
      calls.push(p)
      return { code: calls.length === 2 ? 0 : 1 }
    } }),
    $set: (target, key, value) => { target[key] = value },
    $t: key => key, $message: { success () {}, error () {} }
  }
  const reply = { role: 'assistant', id: 9, content: 'private answer' }
  assert.equal(vm.replyRating({ feedback: 'slow' }), 'unhelpful')
  const saving = vm.rateReply(reply, 'helpful')
  await vm.rateReply(reply, 'unhelpful')
  await saving
  await vm.rateReply(reply, 'helpful')
  assert.deepEqual(calls, [{ event_type: 'answer_feedback', message_id: 9, rating: 'helpful' }])
  await vm.rateReply(reply, 'unhelpful')
  assert.equal(reply.feedback, 'helpful')
  await vm.rateReply(reply, 'unhelpful')
  assert.deepEqual(calls[2], { event_type: 'answer_feedback', message_id: 9, rating: 'unhelpful' })
  assert.equal(reply.feedback, 'unhelpful')
  assert.equal(vm.canRateReply({ ...reply, intent: 'interrupted' }), false)
})

test('document message budget includes the draft and envelope and retains attachments on rejection', async () => {
  const { vm, calls } = workspace()
  vm.draft = 'x'.repeat(DOCUMENT_LIMITS.messageCharacters)
  vm.documentAttachments = [{ status: 'ready', document: finishDocument('data.csv', 'csv', [{ kind: 'grid', text: 'data' }]) }]
  let warning
  vm.$message = { warning: value => { warning = value } }
  await vm.sendMessage()
  assert.equal(warning, 'researchComposer.documentSelectionLimit')
  assert.equal(vm.messages.length, 0)
  assert.equal(calls.classify, 0)
  assert.equal(vm.documentAttachments.length, 1)
})

test('thinking is visible while routing is pending and routing runs once per message', async () => {
  const gate = deferred()
  const { vm, calls } = workspace(() => gate.promise)
  const sending = vm.sendMessage()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(vm.messages.length, 2)
  assert.equal(vm.messages[1].isThinking, true)
  assert.equal(calls.preflight, 1)
  assert.equal(calls.classify, 1)
  const plan = { intent: 'market_analysis', should_execute: false, routing_ticket: 'server-signed-route',
    entities: { market: 'USStock', symbol: 'SPCX', target_mentions: ['SPCX'] } }
  gate.resolve({ data: plan })
  await sending
  assert.equal(calls.resolve, 0)
  assert.equal(calls.stream[0].routing_ticket, plan.routing_ticket)
  assert.equal(calls.stream[0].agent_intent, undefined)
  assert.equal(calls.stream[0].symbol, 'SPCX')
  assert.equal(vm.sending, false)
})

test('a locked target is preserved without symbol search', async () => {
  const { vm, calls } = workspace()
  vm.draftContextLock = { market: 'USStock', symbol: 'SPCX' }
  await vm.sendMessage()
  assert.equal(calls.resolve, 0)
  assert.equal(calls.stream[0].locked, true)
  assert.equal(calls.stream[0].symbol, 'SPCX')
})

test('router failure stops without a second model request or search', async () => {
  const { vm, calls } = workspace(async () => { throw new Error('routing unavailable') })
  await vm.sendMessage()
  assert.equal(calls.resolve, 0)
  assert.equal(calls.classify, 1)
  assert.equal(calls.stream.length, 0)
  assert.equal(vm.messages[1].content, 'researchTask.routingUnavailable')
  assert.equal(vm.messages[1].routingFailed, true)
  assert.equal(vm.messages[1].isThinking, false)
  assert.equal(vm.sending, false)
})

test('router failure preserves its usage receipt and refreshes the balance', async () => {
  const receipt = { charged_credits: 2.5 }
  const { vm, calls } = workspace(async () => {
    throw Object.assign(new Error('private provider detail'), { response: { data: { ai_usage: receipt } } })
  })
  let refreshed = 0
  vm.loadBilling = () => { refreshed++ }
  await vm.sendMessage()
  assert.equal(calls.stream.length, 0)
  assert.deepEqual(vm.messages[1].ai_usage, receipt)
  assert.equal(refreshed, 1)
  assert.equal(vm.messages[1].content.includes('private'), false)
})

test('budget rejection shows the reservation and remaining budget without starting analysis', async () => {
  const { vm, calls } = workspace(async () => {
    throw Object.assign(new Error('private provider detail'), { response: { data: {
      error_code: 'meter_budget_exceeded',
      details: { required_credits: '2576.200000', remaining_credits: '1000.000000' }
    } } })
  })
  vm.$t = (key, values) => values ? [key, values.required, values.remaining].join('|') : key
  await vm.sendMessage()
  assert.equal(vm.messages[1].content, 'researchComposer.routingBudgetDetails|2,576.2|1,000')
  assert.equal(vm.messages[1].routingFailed, true)
  assert.equal(calls.classify, 1)
  assert.equal(calls.stream.length, 0)
})

test('client routing timeout does not claim that no model request ran', async () => {
  const { vm, calls } = workspace(async () => {
    throw Object.assign(new Error('timeout of 90000ms exceeded'), { code: 'ECONNABORTED' })
  })
  await vm.sendMessage()
  assert.equal(vm.messages[1].content, 'researchComposer.routingTimeout')
  assert.equal(calls.classify, 1)
  assert.equal(calls.stream.length, 0)
  assert.equal(vm.sending, false)
})

test('failed JSON routing envelopes preserve settled usage', async () => {
  const receipt = { charged_credits: 1.02 }
  const { vm, calls } = workspace(async () => ({ code: 0, data: null, ai_usage: receipt }))
  await vm.sendMessage()
  assert.deepEqual(vm.messages[1].ai_usage, receipt)
  assert.equal(calls.stream.length, 0)
})

test('professional analysis starts directly once and leaves the draft intact', async () => {
  const gate = deferred()
  const calls = []
  const vm = {
    ...loadMethods(['runProfessionalAnalysis']),
    sending: false, generatingStrategy: false, messages: [], draft: 'Keep this question',
    context: { symbol: '600498', market: 'CNStock' },
    normalizeSymbolOption: value => value, i18nText: key => key,
    executeProfessionalAnalysis: async (message, target) => {
      vm.sending = true
      calls.push(target)
      await gate.promise
    },
    $confirm () { throw new Error('Unwanted confirmation dialog') }
  }
  const pending = vm.runProfessionalAnalysis()
  await vm.runProfessionalAnalysis()
  assert.equal(calls.length, 1)
  assert.deepEqual(calls[0], vm.context)
  assert.equal(vm.messages.length, 1)
  assert.equal(vm.draft, 'Keep this question')
  gate.resolve()
  await pending
})

test('missing or legacy failed routing plans cannot trigger a generic answer', async () => {
  for (const data of [null, { workflow: 'chat', error: 'provider failed' }]) {
    const { vm, calls } = workspace(async () => ({ data }))
    await vm.sendMessage()
    assert.equal(calls.stream.length, 0)
    assert.equal(vm.sending, false)
  }
})

test('strategy workflows remove the chat placeholder and do not also submit chat', async () => {
  const { vm, calls } = workspace(async () => ({ data: { intent: 'strategy_build', workflow: 'script_strategy', should_execute: true } }))
  Object.assign(vm, {
    agentTargetFromPlan: () => ({ market: 'USStock', symbol: 'SPCX' }),
    strategyTargetTypeFromPlan: () => 'script', buildExecutableStrategyPrompt: () => 'create strategy',
    clearPendingAgentTask () { this.pendingAgentTask = null },
    async generateStrategyV2Draft () { this.messages.push({ role: 'assistant', content: 'strategy generated' }) }
  })
  await vm.sendMessage()
  assert.equal(calls.stream.length, 0)
  assert.equal(vm.messages.length, 2)
  assert.equal(vm.messages[1].content, 'strategy generated')
  assert.equal(vm.sending, false)
})

test('preflight blockers replace the pending reply and prevent model submission', async () => {
  const { vm, calls } = workspace()
  vm.loadAgentPreflight = async () => { vm.agentPreflight = { blockers: ['missing_provider'] } }
  await vm.sendMessage()
  assert.equal(calls.stream.length, 0)
  assert.equal(vm.messages.length, 2)
  assert.equal(vm.messages[1].content, 'configuration required')
  assert.equal(vm.messages[1].isThinking, false)
})

test('SSE completion does not wait for billing refresh', async () => {
  const billing = deferred()
  let billingRefreshes = 0
  const data = new TextEncoder().encode('event: accepted\ndata: {}\n\nevent: delta\ndata: {"text":"answer"}\n\nevent: done\ndata: {}\n\n')
  const vm = {
    ...loadMethods(['sendMessageStream'], {
      window: { fetch: true, ReadableStream: true }, ACCESS_TOKEN: 'token',
      fetch: async () => ({ ok: true, body: { getReader: () => ({ read: async () => ({ value: data, done: false }), cancel: async () => {} }) } })
    }),
    $i18n: { locale: 'en-US' }, getAccessToken: () => '', buildChatContext: () => ({}),
    scrollToBottom () {}, loadSessions () {},
    loadBilling () { billingRefreshes++; return billing.promise },
    handleStreamEvent (raw, reply) {
      const event = raw.split('\n')[0].slice(7)
      if (event === 'delta') { reply.content = 'answer'; reply.isThinking = false }
      return event
    }
  }
  const finished = vm.sendMessageStream('question', [], { isThinking: true }).then(() => true)
  const completion = await Promise.race([finished, new Promise(resolve => setTimeout(() => resolve(false), 100))])
  billing.resolve()
  await finished
  assert.equal(completion, true)
  assert.equal(billingRefreshes, 1)
})

test('calendar data follows the router and cannot be triggered by words in a question', () => {
  const vm = {
    ...loadMethods(['macroContextForPlan']),
    calendarEvents: [{ title: 'GDP' }], eventTitle: item => item.title
  }
  assert.deepEqual(vm.macroContextForPlan({ entities: { research_domains: ['ownership'] } }).events, [])
  assert.equal(vm.macroContextForPlan({ entities: { research_domains: ['macro'] } }).events[0].title, 'GDP')
})

test('monitor follow-ups use structured channel revisions, including record-only', () => {
  const vm = loadMethods(['mergeMonitorSetupDraft', 'normalizeMonitorChannels'])
  const draft = vm.mergeMonitorSetupDraft({ notify_channels: ['email'] }, { interval_min: 60, notify_channels: ['telegram'] })
  assert.deepEqual(draft.notify_channels, ['telegram'])
  const quiet = vm.mergeMonitorSetupDraft(draft, { record_only: true, notify_channels: ['email'] })
  assert.deepEqual(quiet.notify_channels, [])
  assert.equal(quiet.interval_min, 60)
  assert.equal(vm.mergeMonitorSetupDraft(quiet, { notify_channels: ['browser'] }).record_only, false)
})

test('an edited diagnosis prompt returns to the router even with an active quick task', async () => {
  const { vm, calls } = workspace()
  vm.pendingAgentTask = { type: 'market_diagnosis', target: { symbol: 'SPCX', market: 'USStock' } }
  vm.draftContextLock = vm.pendingAgentTask.target
  vm.localizedDraft = { type: 'analysis', lastValue: 'Diagnose SPCX' }
  vm.clearPendingAgentTask = () => { vm.pendingAgentTask = null }
  await vm.sendMessage()
  assert.equal(calls.classify, 1)
  assert.equal(calls.stream.length, 1)
  assert.equal(calls.stream[0].locked, undefined)
  assert.equal(calls.stream[0].symbol, undefined)
})

test('chat and incomplete plans cannot start a strategy draft', async () => {
  for (const plan of [
    { intent: 'strategy_build', workflow: 'chat', should_execute: true },
    { intent: 'strategy_build', workflow: 'script_strategy', required_missing: ['symbol'], should_execute: true }
  ]) {
    const vm = { ...loadMethods(['handleBackendAgentIntent']), classifyAgentPlan: async () => ({ plan }) }
    assert.equal((await vm.handleBackendAgentIntent('No crees una estrategia', [])).handled, false)
  }
})

test('switching instruments never reuses the previous contract or exchange', () => {
  const vm = { ...loadMethods(['agentTargetFromPlan']), normalizeSymbolOption: option => option }
  const previous = { symbol: 'ETH/USDT', market: 'Crypto', exchange_id: 'okx', instrument_id: 'ETH-USDT-SWAP', market_type: 'swap', product_type: 'stock_perpetual' }
  const next = vm.agentTargetFromPlan({ entities: { market: 'USStock', symbol: 'MSFT' } }, previous)
  assert.equal(next.symbol, 'MSFT')
  const retained = vm.agentTargetFromPlan({ entities: {} }, previous)
  for (const field of ['exchange_id', 'instrument_id', 'market_type', 'product_type']) {
    assert.equal(next[field], undefined)
    assert.equal(retained[field], previous[field])
  }
})
