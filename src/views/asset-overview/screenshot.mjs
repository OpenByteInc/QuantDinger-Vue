const maxBytes = 2900000

function readData (file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('invalid'))
    reader.readAsDataURL(file)
  })
}

export async function screenshotData (file) {
  if (!['image/png', 'image/jpeg'].includes(file.type)) throw new Error('invalid')
  if (!file.size || file.size > 15000000) throw new Error('limit')
  if (file.size <= maxBytes) return readData(file)
  const url = URL.createObjectURL(file)
  try {
    const picture = new Image()
    picture.src = url
    await picture.decode()
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 2600 / Math.max(picture.width, picture.height))
    canvas.width = Math.round(picture.width * scale)
    canvas.height = Math.round(picture.height * scale)
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(picture, 0, 0, canvas.width, canvas.height)
    for (const quality of [0.92, 0.78]) {
      const data = canvas.toDataURL('image/jpeg', quality)
      if (data.startsWith('data:image/jpeg;base64,') && data.length <= 4000000) return data
    }
    throw new Error('limit')
  } finally {
    URL.revokeObjectURL(url)
  }
}
