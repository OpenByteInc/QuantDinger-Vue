//
//   import pyodideService from '@/services/pyodide/pyodideService'
//   const json = await pyodideService.runStrategy({ userCode, rawData, params })

import { wrap } from 'comlink'
import { pyodideVersion } from './runtime.js'

let workerInstance = null
let api = null
let readyPromise = null
let state = {
  ready: false,
  loading: false,
  failed: false,
  error: null
}
const listeners = new Set()

function notify () {
  for (const cb of listeners) {
    try { cb({ ...state }) } catch (_) {}
  }
}

function _setState (patch) {
  state = { ...state, ...patch }
  notify()
}

function _readEnv () {
  const env = (typeof import.meta !== 'undefined' && import.meta.env) || {}
  const preferCdnRaw = env.VITE_PYODIDE_PREFER_CDN
  const preferCdn = ['true', '1', 'yes'].includes(preferCdnRaw)
  return {
    cdnBase: env.VITE_PYODIDE_CDN_BASE || '',
    localBase: env.VITE_PYODIDE_LOCAL_BASE || '',
    preferCdn,
    version: env.VITE_PYODIDE_VERSION || pyodideVersion
  }
}

function _createWorker () {
  if (workerInstance) return
  workerInstance = new Worker(new URL('./pyodide.worker.js', import.meta.url), {
    type: 'module',
    name: 'pyodide'
  })
  api = wrap(workerInstance)
}

async function ensureReady () {
  if (state.ready) return
  if (readyPromise) return readyPromise

  _createWorker()
  _setState({ loading: true, failed: false, error: null })

  readyPromise = (async () => {
    try {
      await api.init(_readEnv())
      _setState({ ready: true, loading: false, failed: false, error: null })
    } catch (err) {
      // A new worker can retry failed module imports after connectivity returns.
      workerInstance.terminate()
      workerInstance = null
      api = null
      readyPromise = null
      _setState({ ready: false, loading: false, failed: true, error: err && err.message ? err.message : String(err) })
      throw err
    }
  })()

  return readyPromise
}

function prewarm () {
  ensureReady().catch(() => {})
}

async function runStrategy (payload) {
  await ensureReady()
  return api.runStrategy(payload)
}

async function runPython (code, globalsObj) {
  await ensureReady()
  return api.runPython(code, globalsObj)
}

async function loadPackages (pkgs) {
  await ensureReady()
  return api.loadPackages(pkgs)
}

function onStateChange (cb) {
  listeners.add(cb)
  try { cb({ ...state }) } catch (_) {}
  return () => listeners.delete(cb)
}

function getState () {
  return { ...state }
}

export default {
  prewarm,
  ensureReady,
  runStrategy,
  runPython,
  loadPackages,
  onStateChange,
  getState
}
