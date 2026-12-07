import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { zipSync, strToU8 } from 'fflate'
import { sampleDocx, sampleXlsx, sampleCsv } from '../fixtures/documentSamples.mjs'
import { parseDocumentBytes, parseCsv, parseDocx } from '../../src/views/ai-analysis/components/documentParsers.mjs'
import { DOCUMENT_LIMITS, columnName, gridChunks, textChunks, validateDocument, documentPayloads, finishDocument } from '../../src/views/ai-analysis/components/documentChunks.mjs'
import { appendPastedText, splitPastedText } from '../../src/views/ai-analysis/components/pastedText.mjs'

test('acceptance rejects empty, oversized, legacy and executable files', () => {
  for (const name of ['report.PDF', '研究.docx', 'positions.csv', 'trades.xlsx']) assert.ok(validateDocument({ name, size: 1 }))
  assert.throws(() => validateDocument({ name: 'old.xls', size: 1 }), { code: 'unsupported' })
  assert.throws(() => validateDocument({ name: 'test.csv', size: 0 }), { code: 'empty' })
  assert.throws(() => validateDocument({ name: 'test.csv', size: DOCUMENT_LIMITS.bytes + 1 }), { code: 'tooLarge' })
})

test('real DOCX preserves paragraphs, table cells, order, Unicode and XML entities', () => {
  const result = parseDocx(sampleDocx(), '研究.docx')
  assert.equal(result.chunks[0].text, '策略研究报告')
  assert.match(result.chunks[1].text, /第二段 & <script> 不执行/)
  assert.equal(result.chunks[2].kind, 'table')
  assert.match(result.chunks[2].text, /BTC/)
  assert.match(result.chunks[2].text, /120.50/)
  assert.match(result.chunks.at(-1).text, /表格之后/)
  assert.equal(result.chunks.at(-1).paragraph, 3)
})

test('CSV preserves identifiers, zero, signs, quoting, multiline records and logical row numbers', () => {
  const result = parseCsv(sampleCsv(), 'trades.csv')
  const lines = result.chunks[0].text.split('\n').slice(1).map(line => JSON.parse(line))
  assert.deepEqual(lines[1], { row: 2, values: ['000001', '-12.5', 'quoted, value'] })
  assert.deepEqual(lines[2], { row: 3, values: ['000002', '0', 'two\r\nlines'] })
  assert.equal(lines[3].values[2], 'say "hello"')
})

test('CSV invalid quotes and unsupported encoding fail rather than corrupting content', () => {
  assert.throws(() => parseCsv(strToU8('a,b\n"unclosed,3'), 'bad.csv'), { code: 'invalid' })
  assert.throws(() => parseCsv(new Uint8Array([0x81, 0xff, 0x82]), 'bad.csv'), { code: 'encoding' })
  assert.throws(() => parseCsv(strToU8(' \n'), 'empty.csv'), { code: 'noText' })
})

test('real Excel reads all worksheets, cached formulas, zeros, dates and merge references', async () => {
  const result = await parseDocumentBytes(await sampleXlsx(), 'report.xlsx', 'xlsx')
  assert.deepEqual([...new Set(result.chunks.map(chunk => chunk.sheet))], ['交易明细', '风险指标'])
  const data = result.chunks.map(chunk => chunk.text).join('\n')
  assert.match(data, /000001/)
  assert.match(data, /2026-12-07/)
  assert.match(data, /cached\\":\\"3/)
  assert.match(data, /cached\\":null/)
  assert.match(data, /merged: A8/)
  assert.match(data, /false/)
  assert.deepEqual(result.selectedIds, [0])
  assert.ok(result.chunks.length > 2)
})

test('rows and columns are chunked and source coordinates cover every value', () => {
  const rows = Array.from({ length: 101 }, (_, i) => ({ number: i + 3, values: Array.from({ length: 25 }, (_, j) => `${i}:${j}`) }))
  const chunks = gridChunks(rows, 'Wide')
  assert.equal(columnName(26), 'AA')
  assert.ok(chunks.some(chunk => chunk.startColumn === 'Y' && chunk.endColumn === 'Y'))
  const found = new Set()
  for (const chunk of chunks) for (const line of chunk.text.split('\n').slice(1)) for (const value of JSON.parse(line).values) found.add(value)
  assert.equal(found.size, 101 * 25)
  assert.ok(chunks.every(chunk => chunk.text.length <= DOCUMENT_LIMITS.chunkCharacters))
  assert.throws(() => gridChunks([{ number: 1, values: Array(201).fill('') }], 'Too wide'), { code: 'tooComplex' })
})

test('large individual text chunks retain exact Unicode content', () => {
  const text = '😺'.repeat(6000)
  const chunks = textChunks(text, { kind: 'page', page: 7 })
  assert.equal(chunks.map(chunk => chunk.text).join(''), text)
  assert.ok(chunks.every(chunk => chunk.page === 7 && !/[\uD800-\uDBFF]$/.test(chunk.text)))
})

test('only selected sections enter message/history with explicit partial coverage', () => {
  const doc = finishDocument('private.pdf', 'pdf', [{ kind: 'page', page: 1, text: 'Selected' }, { kind: 'page', page: 2, text: 'DO NOT SEND ME' }])
  const payload = appendPastedText('Question', documentPayloads([doc]))
  assert.doesNotMatch(payload, /DO NOT SEND ME/)
  assert.match(payload, /Only the selected excerpts/)
  const restored = splitPastedText(payload).items[0]
  assert.deepEqual(restored.coverage, { selected: 1, total: 2 })
  assert.equal(restored.format, 'PDF')
  doc.selectedIds = []
  assert.deepEqual(documentPayloads([doc]), [])
})

test('invalid archives, missing OOXML body and XML entities are rejected', async () => {
  await assert.rejects(parseDocumentBytes(strToU8('not a zip'), 'x.xlsx', 'xlsx'), { code: 'invalid' })
  assert.throws(() => parseDocx(zipSync({ 'word/document.xml': strToU8('<!DOCTYPE x [<!ENTITY attack "value">]><x/>') }), 'x.docx'), { code: 'invalid' })
  assert.throws(() => parseDocx(zipSync({ 'hello.txt': strToU8('data') }), 'x.docx'), { code: 'invalid' })
  const big = zipSync({ 'word/document.xml': new Uint8Array(DOCUMENT_LIMITS.expandedBytes + 1) })
  assert.throws(() => parseDocx(big, 'bomb.docx'), { code: 'tooComplex' })
})

test('file readers have no upload or storage calls and provide cancellation', () => {
  const source = fs.readFileSync(new URL('../../src/views/ai-analysis/components/localDocuments.js', import.meta.url), 'utf8')
  assert.doesNotMatch(source, /fetch\(|axios|localStorage|indexedDB|data_url/)
  assert.match(source, /file.arrayBuffer/)
  assert.match(source, /worker.terminate/)
  assert.match(source, /isEvalSupported: false/)
})

test('chunk checkboxes expose translated label text inside their native label', () => {
  const source = fs.readFileSync(new URL('../../src/views/ai-analysis/components/DocumentAttachments.vue', import.meta.url), 'utf8')
  assert.match(source, /<a-checkbox[^>]*>[\s\S]*?<span class="document-selection-label">\{\{ \$t\('researchComposer.documentSelectPart', \{ label: label\(chunk\) \}\) \}\}<\/span>[\s\S]*?<\/a-checkbox>/)
  assert.match(source, /\.document-selection-label\s*\{[^}]*clip-path: inset\(50%\)/)
})

test('adding files after a module reload never replaces retained attachment IDs', async () => {
  const compiler = createRequire(import.meta.url)('vue/compiler-sfc')
  const source = fs.readFileSync(new URL('../../src/views/ai-analysis/components/DocumentAttachments.vue', import.meta.url), 'utf8')
  const descriptor = compiler.parse({ source })
  const ast = compiler.compileScript(descriptor, { id: 'document-identity' }).scriptAst
  const declaration = ast.find(node => node.type === 'ExportDefaultDeclaration').declaration
  const methods = declaration.properties.find(node => node.key.name === 'methods').value.properties
  const code = methods.filter(node => ['readFiles', 'replace'].includes(node.key.name)).map(node => descriptor.script.content.slice(node.start, node.end)).join(',')
  const old = [1, 2, 4].map(id => ({ id, name: `retained-${id}.csv`, status: 'ready', document: { selectedIds: [0] } }))
  const vm = {
    ...new Function('DOCUMENT_LIMITS', 'validateDocument', 'readLocalDocument', `let sequence = 0; return ({${code}})`)(DOCUMENT_LIMITS, validateDocument, async file => ({ name: file.name })),
    items: [...old], controllers: new Map(),
    $emit (event, items) { this.items = items },
    async $nextTick () {}
  }
  await vm.readFiles([{ name: 'new-a.csv', size: 1 }, { name: 'new-b.csv', size: 1 }])
  assert.deepEqual(vm.items.slice(0, 3), old)
  assert.deepEqual(vm.items.map(item => item.id), [1, 2, 4, 3, 5])
  assert.equal(vm.items[3].document.name, 'new-a.csv')
  assert.equal(vm.items[4].document.name, 'new-b.csv')
})
