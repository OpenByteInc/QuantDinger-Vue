export async function resolveProfessionalTask (response, read, pause = ms => new Promise(resolve => setTimeout(resolve, ms))) {
  const id = response?.data?.task_id
  if (!Number.isSafeInteger(id) || id <= 0 || response.data.status !== 'processing') return response
  let misses = 0
  const started = Date.now()
  while (response?.data?.status === 'processing' && response.code === 1) {
    if (response.data.task_id !== id || Date.now() - started > 3600000) return { code: 0 }
    await pause(Date.now() - started < 60000 ? 3000 : 6000)
    try {
      response = await read(id)
      misses = 0
    } catch (error) {
      const status = error?.response?.status
      if ((status && status < 500) || ++misses >= 3) throw error
    }
  }
  return response
}
