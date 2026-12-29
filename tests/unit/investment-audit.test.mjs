import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'

function component (name, callRun) {
  const path = new URL('../../src/components/run-tools/' + name + '.vue', import.meta.url)
  const script = readFileSync(path, 'utf8').split('<script>')[1].split('</script>')[0]
  return runInNewContext(script.replace(/^import .+$/gm, '').replace('export default', 'result ='), {
    callRun, HistoryList: {}, InvestmentAudit: {}, InvestmentLearning: {}, RecordPager: {}
  })
}

const t = key => key
test('execution settings are optional, validated and separate from model output', async () => {
  const calls = []
  const form = component('InvestmentForm', async (_, __, data) => {
    calls.push(JSON.parse(JSON.stringify(data)))
    return { id: 1 }
  })
  const vm = {
    form: { name: 'test', model: 'test', mode: 'signal', capital: 1000 },
    basket: ['AAPL'], $t: t, $emit () {}, $i18n: { locale: 'en-US' }
  }
  await form.methods.save.call(vm)
  for (const key of ['stop', 'take', 'cap', 'feeBuffer', 'minTrade']) assert.ok(!(key in calls[0]))
  Object.assign(vm.form, { cap: '35', minTrade: '12', feeBuffer: '2', stop: '0.5', take: '33' })
  await form.methods.save.call(vm)
  assert.equal(calls[1].minTrade, 12)
  assert.equal(calls[1].cap, 35)
  assert.equal(calls[1].stop, 0.5)
  for (const cap of ['0', '101', 'x']) {
    vm.form.cap = cap
    await form.methods.save.call(vm)
  }
  assert.equal(calls.length, 2)
})

test('broker deferrals, AI rate limits and historical gaps are distinct', () => {
  const { executionText, issueText, action } = component('InvestmentHistory').methods
  assert.equal(action.call({ t, $t: t }, { action: 'hold', execution: [{ status: 'deferred' }] }), 'runTools.notSubmitted')
  for (const reason of ['identityConflict', 'tradeFloor', 'feeReserve', 'insufficient_history']) {
    assert.equal(executionText.call({ t, $t: t }, { status: 'deferred', reason }), 'deferred_' + reason)
  }
  assert.match(issueText.call({ t, $t: t }, { state: 'failed', issue: 'modelRateLimit' }), /review_modelRateLimit$/)
  const warning = component('InvestmentHealth').computed.warning
  assert.ok(!warning.call({ report: { gapMinutes: 610 } }))
  assert.ok(warning.call({ report: { failed: 4 } }))
})

test('proposal rendering preserves invalid numbers and holds', () => {
  const { pct } = component('InvestmentAudit').methods
  assert.equal(pct.call({ $t: t }, 120), '120%')
  assert.equal(pct.call({ $t: t }, 'hold'), 'runTools.hold')
  assert.equal(pct.call({ $t: t }, '18%'), '"18%"')
  assert.equal(pct.call({ $t: t }, null), '—')
})

test('pending, unavailable and paused research are separate from completed evidence', () => {
  const audit = component('InvestmentAudit')
  const evidence = ['pending', 'unavailable', 'cooldown', 'ready', 'empty'].map(status => ['A', 'news', status])
  const context = { $t: t, evidence, ...audit.methods }
  assert.deepEqual([...audit.computed.researchGaps.call(context)].map(gap => gap.count), [1, 2, 1])
  assert.equal(context.evidenceStatus('cooldown'), 'runTools.researchPaused (cooldown)')
  assert.equal(component('InvestmentHistory').methods.trigger.call({ t }, 'research_ready'), t('research_ready'))
})

test('first and revised answers use explicit audit records, independent of execution and stage numbering', () => {
  const componentAudit = component('InvestmentAudit')
  const attempts = audit => componentAudit.computed.attempts.call({ audit, $t: t })
  const proposal = { targets: [['AAPL', '18%', 'initial']] }
  const revision = { stage: 'allocate3', accepted: true, reason: 'invalid_target_pct', proposal: { targets: [['AAPL', 11, 'updated']] } }
  const rows = attempts({ proposal, stage: 'allocate2', revision })
  assert.equal(rows.length, 2)
  assert.equal(rows[0].plan.targets[0][1], '18%')
  assert.equal(rows[0].reason, revision.reason)
  assert.equal(rows[1].plan.targets[0][1], 11)
  assert.equal(rows[1].label, 'runTools.revisedPlan')
  assert.equal(attempts({ proposal, stage: 'allocate2', screenRetry: 'output_limit' }).length, 1)
  assert.equal(attempts({ nearCorrection: true }).length, 0)
  const missing = attempts({ revision: { accepted: false, reason: 'invalid_plan' } })
  assert.equal(missing.length, 2)
  assert.ok(missing.every(row => !row.plan))
  assert.equal(componentAudit.methods.retryReason.call({ $t: t }, revision.reason), 'runTools.invalidTargetWeight')
})

test('learning records stay private and preserve explicit changes, partial fills and missing amounts', () => {
  const { methods, computed } = component('InvestmentLearning')
  const scope = { $t: t, $i18n: { locale: 'en-US' }, ...methods }
  assert.equal(scope.noteLabel({ withdraw: true, replaces: 'x' }), 'runTools.memoryWithdrawn')
  assert.equal(scope.noteLabel({ replaces: 'x' }), 'runTools.memoryRevised')
  assert.equal(scope.number(null), '—')
  assert.equal(scope.number(0), '0')
  assert.equal(scope.status('partial'), 'runTools.cyclePartial')
  assert.equal(scope.matches({ refs: [], trades: [] }), 'runTools.recallEmpty')
  const item = { audit: { tradeCycles: [{ ref: 'trade-1' }, { ref: 'trade-2' }] } }
  const log = { reflection: { trade: { ref: 'trade-2', fills: 4 } } }
  const rows = computed.trades.call({ item, log })
  assert.equal(rows[0].fills, 4)
  assert.equal(rows.length, 2)
  const options = component('HistoryList').computed.options
  assert.ok(options.call({ published: false }).includes('learning'))
  assert.ok(!options.call({ published: true, rows: [] }).includes('learning'))
  assert.equal(component('InvestmentAudit').methods.journalRefs({
    journal: { memories: ['aaaa12345678'], tests: [], trades: ['trade-1'], style: null, recalled: ['aaaa12345678'] }
  }), '#12345678 · trade-1')
})
