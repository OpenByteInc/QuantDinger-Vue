import { readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'

const dir = join('tests', 'unit')
const files = readdirSync(dir, { recursive: true })
  .filter(name => /\.test\.[cm]?js$/.test(name))
  .sort()
  .map(name => join(dir, name))

if (!files.length) throw new Error('No desktop unit tests found')
const result = spawnSync(process.execPath, ['--test', ...files], { stdio: 'inherit' })
if (result.error) throw result.error
process.exitCode = result.status ?? 1
