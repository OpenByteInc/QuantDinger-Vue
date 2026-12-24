import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'

const require = createRequire(import.meta.url)
const compiler = require('vue/compiler-sfc')
const source = fs.readFileSync(new URL('../../src/views/ai-analysis/components/CopilotWorkbench.vue', import.meta.url), 'utf8')
const descriptor = compiler.parse({ source })
const ast = compiler.compileScript(descriptor, { id: 'copilot-crypto-symbols' }).scriptAst
const declaration = ast.find(node => node.type === 'ExportDefaultDeclaration').declaration
const methods = declaration.properties.find(node => node.key.name === 'methods').value.properties
const code = methods.filter(node => node.key.name === 'inferSymbolFromText')
  .map(node => descriptor.script.content.slice(node.start, node.end)).join(',')
const vm = new Function(`return ({${code}})`)()

test('plain crypto tickers map to their USDT pair', () => {
  assert.deepEqual(vm.inferSymbolFromText('BTC'), { market: 'Crypto', symbol: 'BTC/USDT' })
  assert.deepEqual(vm.inferSymbolFromText('XNO'), { market: 'Crypto', symbol: 'XNO/USDT' })
})

test('-USD quotes of crypto bases map to their USDT pair', () => {
  assert.deepEqual(vm.inferSymbolFromText('how is XNO-USD doing'), { market: 'Crypto', symbol: 'XNO/USDT' })
  assert.deepEqual(vm.inferSymbolFromText('ETH-USD'), { market: 'Crypto', symbol: 'ETH/USDT' })
})

test('other plain tickers stay US stocks', () => {
  assert.deepEqual(vm.inferSymbolFromText('NVDA'), { market: 'USStock', symbol: 'NVDA' })
})
