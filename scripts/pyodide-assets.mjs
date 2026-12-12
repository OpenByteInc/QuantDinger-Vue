import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pyodidePackages, pyodidePath, pyodideVersion } from '../src/services/pyodide/runtime.js'

// Pyodide 0.25.0 npm distribution. The pinned lock file covers all Python wheels.
const core = {
  'pyodide-lock.json': '3782b60f746823bed3aaac9bb732e5bda226085c6c39649dc64caad2c816fc92',
  'pyodide.asm.js': 'e0ee644201404183c666d402925f78998dfa1b1ad99415baef6833b17b082397',
  'pyodide.asm.wasm': '3694754429c57aff83cf3f8592d83085e8e5edd7ed52e97fbb9ff9065d698ef4',
  'pyodide.js': '9c79c9999999b15de7587aa220c61d06aa14e76babb75dc50c2f873aa826ad4d',
  'pyodide.mjs': '155fda98d54ee4066e0981cb9dba77b14ad718b883777ac9f4d8a9879b837649',
  'python_stdlib.zip': 'ca76f51f97772dd3a011b4ca1a2a0062a9aecf1feb9bd77342d3cdbdeb45d33f'
}

export function requiredWheels (lock) {
  if (lock.info.version !== pyodideVersion) throw new Error('Pyodide lock version mismatch')
  const wheels = new Map()
  function include (name) {
    const entry = lock.packages[name]
    if (!entry || !/^[\w.+-]+\.whl$/.test(entry.file_name)) throw new Error(`Invalid Pyodide wheel: ${name}`)
    if (wheels.has(entry.file_name)) return
    wheels.set(entry.file_name, entry.sha256)
    entry.depends.forEach(include)
  }
  pyodidePackages.forEach(include)
  return wheels
}

export async function verifiedAsset (dir, name, digest, request = fetch) {
  const path = join(dir, name)
  const matches = data => createHash('sha256').update(data).digest('hex') === digest
  try {
    const cached = await readFile(path)
    if (matches(cached)) return cached
  } catch (err) {
    if (err.code !== 'ENOENT') throw err
  }

  const errors = []
  for (const host of ['cdn.jsdelivr.net', 'fastly.jsdelivr.net', 'gcore.jsdelivr.net']) {
    let data
    try {
      const response = await request(`https://${host}/pyodide/v${pyodideVersion}/full/${name}`, {
        signal: AbortSignal.timeout(60000)
      })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      data = Buffer.from(await response.arrayBuffer())
      if (!matches(data)) throw new Error('SHA-256 mismatch')
    } catch (err) {
      errors.push(`${host}: ${err.cause?.message || err.message}`)
      continue
    }
    await writeFile(path, data)
    return data
  }
  throw new Error(`Cannot bundle ${name}. ${errors.join(', ')}. For offline builds, supply the verified file in ${dir}`)
}

export function pyodideAssets () {
  const prefix = pyodidePath(pyodideVersion)
  let dir
  return {
    name: 'pyodide-assets',
    apply: 'build',
    configResolved ({ root, env }) {
      if (env.VITE_PYODIDE_VERSION && env.VITE_PYODIDE_VERSION !== pyodideVersion) {
        throw new Error(`VITE_PYODIDE_VERSION must match bundled Pyodide ${pyodideVersion}`)
      }
      dir = join(root, '.cache', prefix)
    },
    async buildStart () {
      await mkdir(dir, { recursive: true })
      const emit = async ([name, digest]) => {
        const source = await verifiedAsset(dir, name, digest)
        this.emitFile({ type: 'asset', fileName: prefix + name, source })
        return source
      }
      const { 'pyodide-lock.json': lockHash, ...runtime } = core
      const lock = await emit(['pyodide-lock.json', lockHash])
      const wheels = requiredWheels(JSON.parse(lock))
      await Promise.all([...Object.entries(runtime), ...wheels].map(emit))
    }
  }
}
