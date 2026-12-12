import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { pyodideAssets, requiredWheels, verifiedAsset } from '../../scripts/pyodide-assets.mjs'
import { pyodideVersion } from '../../src/services/pyodide/runtime.js'

test('the bundle follows the locked dependencies of both Python imports exactly once', () => {
  const wheel = (name, ...depends) => ({ file_name: name + '.whl', sha256: name, depends })
  const lock = {
    info: { version: pyodideVersion },
    packages: {
      pandas: wheel('pandas', 'numpy', 'python-dateutil', 'pytz'),
      numpy: wheel('numpy'),
      'python-dateutil': wheel('python_dateutil', 'six'),
      pytz: wheel('pytz'),
      six: wheel('six'),
      other: wheel('other')
    }
  }
  assert.deepEqual([...requiredWheels(lock).values()].sort(), ['numpy', 'pandas', 'python_dateutil', 'pytz', 'six'])
  delete lock.packages.six
  assert.throws(() => requiredWheels(lock), /Invalid Pyodide wheel: six/)
  assert.throws(() => pyodideAssets().configResolved({ env: { VITE_PYODIDE_VERSION: 'different' } }), /must match/)
})

test('corrupt cache and bad CDN responses are rejected, then verified files work offline', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'qd-pyodide-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const file = 'pyodide.mjs'
  const valid = Buffer.from('verified module')
  const digest = createHash('sha256').update(valid).digest('hex')
  await writeFile(join(dir, file), 'partial')
  await assert.rejects(verifiedAsset(dir, file, digest, async () => new Response('bad')), /SHA-256 mismatch/)
  const hosts = new Set()
  const result = await verifiedAsset(dir, file, digest, async url => {
    hosts.add(new URL(url).host)
    return hosts.size === 1 ? new Response(null, { status: 404 }) : new Response(valid)
  })
  assert.equal(hosts.size, 2)
  assert.deepEqual(result, valid)
  assert.deepEqual(await verifiedAsset(dir, file, digest, () => assert.fail('unexpected download')), valid)
})
