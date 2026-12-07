import { DOCUMENT_LIMITS, documentError, finishDocument, textChunks, validateDocument } from './documentChunks.mjs'

async function parsePdf (buffer, name, signal) {
  const pdfjs = await import('pdfjs-dist')
  const { default: workerSrc } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = workerSrc
  if (signal.aborted) throw documentError('cancelled')
  const task = pdfjs.getDocument({ data: new Uint8Array(buffer), isEvalSupported: false, useSystemFonts: false })
  const abort = () => { task.destroy() }
  signal.addEventListener('abort', abort, { once: true })
  let password = false
  task.onPassword = () => { password = true; task.destroy() }
  try {
    const pdf = await task.promise
    if (pdf.numPages > DOCUMENT_LIMITS.pages) throw documentError('tooComplex')
    const chunks = []; let characters = 0; let emptyPages = 0
    for (let page = 1; page <= pdf.numPages; page++) {
      if (signal.aborted) throw documentError('cancelled')
      const handle = await pdf.getPage(page)
      const content = await handle.getTextContent()
      const text = content.items.map(item => (item.str || '') + (item.hasEOL ? '\n' : ' ')).join('').trim()
      if (!text) emptyPages++
      if ((characters += text.length) > DOCUMENT_LIMITS.characters) throw documentError('tooComplex')
      chunks.push(...textChunks(text, { kind: 'page', page }))
      handle.cleanup()
    }
    return finishDocument(name, 'pdf', chunks, emptyPages ? ['pdfTextOnly', 'emptyPages'] : ['pdfTextOnly'])
  } catch (error) {
    if (password || error.name === 'PasswordException') throw documentError('password')
    if (signal.aborted) throw documentError('cancelled')
    if (error.code) throw error
    throw documentError('invalid')
  } finally { signal.removeEventListener('abort', abort); await task.destroy() }
}

export async function readLocalDocument (file, signal) {
  const kind = validateDocument(file)
  const buffer = await file.arrayBuffer()
  if (signal.aborted) throw documentError('cancelled')
  if (kind === 'pdf') return parsePdf(buffer, file.name, signal)
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./documentParser.worker.js', import.meta.url), { type: 'module' })
    const finish = (error, result) => { worker.terminate(); signal.removeEventListener('abort', abort); error ? reject(error) : resolve(result) }
    const abort = () => finish(documentError('cancelled'))
    signal.addEventListener('abort', abort, { once: true })
    worker.onmessage = ({ data }) => finish(data.error ? documentError(data.error) : null, data.result)
    worker.onerror = () => finish(documentError('invalid'))
    worker.postMessage({ buffer, name: file.name, kind }, [buffer])
  })
}
