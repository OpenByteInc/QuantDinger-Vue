import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveProfessionalTask } from '../../src/utils/professionalTask.mjs'

const submitted = { code: 1, data: { status: 'processing', task_id: 77 } }
const done = { code: 1, data: { report: { schema_version: 'professional_report_v1' } } }
const pause = async () => {}

test('synchronous servers still return the original report without extra requests', async () => {
  assert.equal(await resolveProfessionalTask(done, assert.fail, pause), done)
})

test('a long report and an interrupted poll only read the original task', async () => {
  let calls = 0
  const read = async id => {
    assert.equal(id, 77)
    calls++
    if (calls === 3) throw new Error('offline')
    return calls > 110 ? done : submitted
  }
  assert.equal(await resolveProfessionalTask(submitted, read, pause), done)
  assert.equal(calls, 111)
})

test('terminal failures, wrong tasks and expired sessions stop polling', async () => {
  const failed = { code: 0, data: null }
  assert.equal(await resolveProfessionalTask(submitted, async () => failed, pause), failed)
  const wrong = { ...submitted, data: { ...submitted.data, task_id: 78 } }
  assert.equal((await resolveProfessionalTask(submitted, async () => wrong, pause)).code, 0)
  let calls = 0
  await assert.rejects(resolveProfessionalTask(submitted, async () => {
    calls++
    throw Object.assign(new Error('session'), { response: { status: 401 } })
  }, pause))
  assert.equal(calls, 1)
})
