export async function readSheet (file, labels) {
  if (!file || file.size > 4000000) throw new Error('limit')
  let table
  if (/\.xlsx$/i.test(file.name)) {
    const data = await file.arrayBuffer()
    // Limit expanded workbook size before handing it to the spreadsheet parser.
    const { unzipSync } = await import('fflate')
    let expanded = 0
    unzipSync(new Uint8Array(data), {
      filter: entry => {
        expanded += entry.originalSize
        if (expanded > 16000000) throw new Error('limit')
        return false
      }
    })
    const Excel = (await import('exceljs')).default
    const book = new Excel.Workbook()
    await book.xlsx.load(data)
    table = []
    book.worksheets[0].eachRow(row => {
      if (table.length > 200) throw new Error('limit')
      table.push(row.values.slice(1).map(cell => cell && typeof cell === 'object' ? cell.result : cell))
    })
  } else {
    const parser = (await import('papaparse')).default
    const parsed = parser.parse(await file.text(), { skipEmptyLines: 'greedy', preview: 202 })
    if (parsed.errors.length) throw new Error('invalid')
    table = parsed.data
  }
  if (table.length < 2 || table.length > 201) throw new Error('limit')
  const keys = ['symbol', 'market', 'quantity', 'currency', 'cost', 'price', 'side', 'group', 'sector']
  const header = table.shift().map(s => String(s).trim().toLowerCase())
  return table.map(line => {
    const item = {}
    for (const key of keys) {
      const i = header.findIndex(s => [key, labels(key).toLowerCase()].includes(s))
      if (i >= 0) item[key] = line[i]
    }
    item.market = ['USStock', 'HKStock', 'CNStock', 'Crypto', 'Forex', 'Futures', 'Fund', 'Other', 'Cash'].find(k => labels(k) === item.market) || item.market
    item.currency = String(item.currency ?? '').trim().toUpperCase()
    item.side = String(item.side ?? '').trim() || 'long'
    if (item.side === labels('short')) item.side = 'short'
    if (item.side === labels('long')) item.side = 'long'
    return item
  })
}
