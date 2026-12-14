// Page only the rows. Section totals and counts describe the whole filtered group.
export function sectionPage (sections, start, size) {
  const result = []
  let offset = 0
  for (const section of sections) {
    const totalRows = section.rows.length
    if (offset >= start + size) break
    if (offset + totalRows > start) {
      const rows = section.rows.slice(Math.max(0, start - offset), start + size - offset)
      if (rows.length) result.push({ ...section, totalRows, rows })
    }
    offset += totalRows
  }
  return result
}
