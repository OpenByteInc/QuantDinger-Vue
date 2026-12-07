import { parseDocumentBytes } from './documentParsers.mjs'

self.onmessage = async ({ data }) => {
  try { self.postMessage({ result: await parseDocumentBytes(new Uint8Array(data.buffer), data.name, data.kind) }) } catch (error) { self.postMessage({ error: error.code || 'invalid' }) }
}
