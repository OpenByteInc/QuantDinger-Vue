import { zipSync, strToU8 } from 'fflate'
import ExcelJS from 'exceljs'

export function sampleDocx () {
  return zipSync({ 'word/document.xml': strToU8('<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>策略研究报告</w:t></w:r></w:p><w:p><w:r><w:t>收益率 12.5%，回撤 -8%。</w:t></w:r><w:r><w:tab/><w:t>第二段 &amp; &lt;script&gt; 不执行</w:t></w:r></w:p><w:tbl><w:tr><w:tc><w:p><w:r><w:t>标的</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>收益</w:t></w:r></w:p></w:tc></w:tr><w:tr><w:tc><w:p><w:r><w:t>BTC</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>120.50</w:t></w:r></w:p></w:tc></w:tr></w:tbl><w:p><w:r><w:t>表格之后仍保留顺序。</w:t></w:r></w:p></w:body></w:document>') })
}

export async function sampleXlsx () {
  const book = new ExcelJS.Workbook()
  const trades = book.addWorksheet('交易明细')
  trades.addRow(['代码', '收益', '日期', '备注'])
  for (let i = 1; i <= 125; i++) trades.addRow([String(i).padStart(6, '0'), i % 2 ? -1.25 : 2.5, new Date('2026-12-07T00:00:00Z'), `Trade ${i}`])
  const metrics = book.addWorksheet('风险指标')
  metrics.addRow(['名称', '数值'])
  metrics.addRow(['公式有缓存', { formula: '1+2', result: 3 }])
  metrics.addRow(['公式无缓存', { formula: '2+3' }])
  metrics.addRow(['零值', 0])
  metrics.addRow(['布尔值', false])
  metrics.addRow(['百分比', 0.125])
  metrics.getCell('B6').numFmt = '0.00%'
  metrics.mergeCells('A8:B8'); metrics.getCell('A8').value = '合并单元格'
  return new Uint8Array(await book.xlsx.writeBuffer())
}

export function sampleCsv () {
  return strToU8('\ufeff代码,收益,备注\r\n000001,-12.5,"quoted, value"\r\n000002,0,"two\r\nlines"\r\n000003,3,"say ""hello"""\r\n')
}

export function samplePdf (pages = ['Strategy research page one. Return 12.5 percent.', 'Risk review page two. Drawdown 8 percent.']) {
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Kids [${pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] /Count ${pages.length} >>`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
  pages.forEach((text, index) => {
    const stream = text ? `BT /F1 12 Tf 40 760 Td (${text.replace(/[\\()]/g, '\\$&')}) Tj ET` : ''
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + index * 2} 0 R >>`, `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`)
  })
  let result = '%PDF-1.4\n'; const offsets = [0]
  objects.forEach((object, i) => { offsets.push(result.length); result += `${i + 1} 0 obj\n${object}\nendobj\n` })
  const xref = result.length
  result += `xref\n0 ${offsets.length}\n0000000000 65535 f \n` + offsets.slice(1).map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')
  return strToU8(result + `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`)
}
