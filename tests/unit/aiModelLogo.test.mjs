import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import compiler from 'vue-template-compiler'
import { modelBrand } from '../../src/utils/modelBrand.js'

const source = readFileSync(new URL('../../src/components/AiModelLogo.vue', import.meta.url), 'utf8')

test('recognizes model families independently of gateways and versions', () => {
  for (const [id, brand] of [
    ['openai/gpt-5.6-sol', 'openai'], ['gpt-4o', 'openai'], ['o3-mini', 'openai'],
    ['anthropic/claude-sonnet-4.6', 'claude'], ['gateway/claude-opus-5.5', 'claude'],
    ['google/gemini-2.5-flash', 'gemini'], ['Qwen3.6-plus', 'qwen'],
    ['deepseek-ai/deepseek-v3.2', 'deepseek'], ['DeepSeek-V4-Flash', 'deepseek'],
    ['x-ai/grok-4', 'grok'], ['meta-llama/llama-3.3-70b', 'meta'],
    ['mistralai/codestral-latest', 'mistral'], ['moonshotai/kimi-k2', 'kimi'],
    ['z-ai/glm-4.6', 'zai'], ['openai/custom-model', 'openai'],
    ['unknown/custom-model', ''], ['my-gpt-wrapper', ''], ['', ''], [null, '']
  ]) assert.equal(modelBrand(id), brand, String(id))
})

test('logos compile, are decorative and fall back on missing or broken assets', () => {
  const parsed = compiler.parseComponent(source)
  assert.deepEqual(compiler.compile(parsed.template.content).errors, [])
  assert.match(parsed.template.content, /aria-hidden="true"/)
  assert.match(parsed.template.content, /v-if="src && !failed"/)
  assert.match(parsed.template.content, /<a-icon v-else type="robot"/)
  const sandbox = { modelBrand }
  for (const brand of ['openai', 'claude', 'gemini', 'deepseek', 'qwen', 'grok', 'meta', 'mistral', 'kimi', 'zai']) sandbox[brand] = brand + '.svg'
  vm.runInNewContext(parsed.script.content.replace(/^import .*$/gm, '').replace('export default', 'component ='), sandbox)
  assert.equal(sandbox.component.computed.src.call({ brand: '' }), undefined)
  const state = { failed: true }
  sandbox.component.watch.model.call(state)
  assert.equal(state.failed, false)
  assert.match(source, /body\.dark \.ai-model-logo img\.is-monochrome/)
  assert.match(source, /body\.realdark \.ai-model-logo img\.is-monochrome/)
})

test('all brand assets are bundled locally with attribution and no active SVG content', () => {
  const imports = [...source.matchAll(/@\/assets\/model-logos\/([^']+)\?url/g)]
  assert.equal(imports.length, 10)
  for (const [, file] of imports) {
    const svg = readFileSync(new URL('../../src/assets/model-logos/' + file, import.meta.url), 'utf8')
    assert.match(svg, /^<svg/)
    assert.doesNotMatch(svg, /<script|<foreignObject|\bon\w+=|(?:href|src)=/i)
  }
  assert.match(readFileSync(new URL('../../src/assets/model-logos/LICENSE', import.meta.url), 'utf8'), /Copyright \(c\) 2023 LobeHub/)
  const picker = readFileSync(new URL('../../src/components/AiModelSelect.vue', import.meta.url), 'utf8')
  assert.match(picker, /<AiModelLogo :model="item.id"/)
  assert.match(picker, /<AiModelLogo v-else :model="value"/)
})
