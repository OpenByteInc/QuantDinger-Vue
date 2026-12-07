import { unzipSync, strFromU8 } from 'fflate'
import { XMLParser, XMLValidator } from 'fast-xml-parser'
import Papa from 'papaparse'
import { DOCUMENT_LIMITS, documentError, finishDocument, gridChunks, textChunks } from './documentChunks.mjs'

function inspectZip (bytes, required) {
  let total = 0; let entries = 0; let found = false
  unzipSync(bytes, { filter: entry => {
    total += entry.originalSize
    if (++entries > 10000 || total > DOCUMENT_LIMITS.expandedBytes) throw documentError('tooComplex')
    if (entry.name === required) found = true
    return false
  } })
  if (!found) throw documentError('invalid')
}

function inlineText (nodes) {
  return (nodes || []).map(node => {
    if (node['#text'] !== undefined) return String(node['#text'])
    const tag = Object.keys(node).find(key => key !== ':@')
    if (['w:del', 'w:instrText'].includes(tag)) return ''
    if (tag === 'w:tab') return '\t'
    if (['w:br', 'w:cr'].includes(tag)) return '\n'
    return Array.isArray(node[tag]) ? inlineText(node[tag]) : ''
  }).join('')
}

export function parseDocx (bytes, name) {
  inspectZip(bytes, 'word/document.xml')
  const files = unzipSync(bytes, { filter: entry => entry.name === 'word/document.xml' })
  const xml = strFromU8(files['word/document.xml'])
  if (/<!DOCTYPE|<!ENTITY/i.test(xml) || XMLValidator.validate(xml) !== true) throw documentError('invalid')
  const tree = new XMLParser({ preserveOrder: true, ignoreAttributes: false, parseTagValue: false, trimValues: false }).parse(xml)
  const body = tree.find(node => node['w:document'])?.['w:document'].find(node => node['w:body'])?.['w:body']
  if (!body) throw documentError('invalid')
  const chunks = []; let paragraph = 0; let table = 0
  for (const node of body) {
    if (node['w:p']) chunks.push(...textChunks(inlineText(node['w:p']), { kind: 'paragraph', paragraph: ++paragraph }))
    if (node['w:tbl']) {
      table++
      const rows = node['w:tbl'].filter(row => row['w:tr']).map((row, index) => ({
        number: index + 1,
        values: row['w:tr'].filter(cell => cell['w:tc']).map(cell => cell['w:tc'].filter(p => p['w:p']).map(p => inlineText(p['w:p'])).join('\n'))
      }))
      chunks.push(...gridChunks(rows, `Table ${table}`).map(chunk => ({ ...chunk, kind: 'table', table })))
    }
  }
  return finishDocument(name, 'docx', chunks, ['docxTextOnly'])
}

export function parseCsv (bytes, name) {
  let text
  try {
    const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8'
    text = new TextDecoder(encoding, { fatal: true }).decode(bytes)
  } catch (_) { throw documentError('encoding') }
  const rows = []; let number = 0; let cells = 0
  Papa.parse(text, { dynamicTyping: false, skipEmptyLines: false, step: (result, parser) => {
    number++
    if (result.errors.some(error => error.code !== 'UndetectableDelimiter')) { parser.abort(); throw documentError('invalid') }
    if (number > DOCUMENT_LIMITS.rows || result.data.length > DOCUMENT_LIMITS.columns || (cells += result.data.length) > DOCUMENT_LIMITS.cells) { parser.abort(); throw documentError('tooComplex') }
    if (result.data.some(value => value.trim() !== '')) rows.push({ number, values: result.data })
  } })
  return finishDocument(name, 'csv', gridChunks(rows, name))
}

function cellText (value) {
  if (value == null) return ''
  if (value instanceof Date) return value.toISOString()
  if (typeof value !== 'object') return String(value)
  if (value.formula || value.sharedFormula) return JSON.stringify({ formula: value.formula || value.sharedFormula, cached: value.result === undefined ? null : cellText(value.result) })
  if (value.richText) return value.richText.map(item => item.text).join('')
  return String(value.text || value.error || '')
}

export async function parseXlsx (bytes, name) {
  inspectZip(bytes, 'xl/workbook.xml')
  const { default: ExcelJS } = await import('exceljs')
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(bytes, { ignoreNodes: ['picture', 'drawing', 'extLst'] })
  const chunks = []; let cells = 0
  if (workbook.worksheets.length > 50) throw documentError('tooComplex')
  for (const sheet of workbook.worksheets) {
    if (sheet.rowCount > DOCUMENT_LIMITS.rows || sheet.columnCount > DOCUMENT_LIMITS.columns) throw documentError('tooComplex')
    const rows = []
    sheet.eachRow((row, number) => {
      if ((cells += row.cellCount) > DOCUMENT_LIMITS.cells) throw documentError('tooComplex')
      rows.push({ number, values: Array.from({ length: sheet.columnCount }, (_, index) => {
        const cell = row.getCell(index + 1)
        if (cell.isMerged && cell.master.address !== cell.address) return `[merged: ${cell.master.address}]`
        const text = cellText(cell.value)
        return cell.numFmt && cell.numFmt !== 'General' && text ? JSON.stringify({ value: text, numberFormat: cell.numFmt }) : text
      }) })
    })
    chunks.push(...gridChunks(rows, sheet.name))
  }
  return finishDocument(name, 'xlsx', chunks, ['cachedValues'])
}

export async function parseDocumentBytes (bytes, name, kind) {
  try {
    if (kind === 'docx') return parseDocx(bytes, name)
    if (kind === 'csv') return parseCsv(bytes, name)
    if (kind === 'xlsx') return await parseXlsx(bytes, name)
    throw documentError('unsupported')
  } catch (error) {
    if (['unsupported', 'empty', 'tooLarge', 'tooComplex', 'invalid', 'encoding', 'noText'].includes(error.code)) throw error
    throw documentError('invalid')
  }
}
