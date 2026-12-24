<template>
  <canvas class="market-landscape" aria-hidden="true" />
</template>

<script>
// Decorative price path, independent of quotes and the user's watchlist.
const closes = [
  63, 59, 61, 56, 48, 50, 46, 43, 47, 53, 51, 56, 54, 50, 48, 50, 45, 39,
  35, 39, 36, 29, 33, 38, 35, 42, 46, 43, 40, 42, 36, 30, 26, 30, 27, 23,
  26, 34, 37, 32, 35, 29, 24, 21, 25, 20, 14, 18, 15, 10
]

const { sin, cos, exp, PI } = Math
const last = closes.length - 1
// Fewer folds than the original 86 and sparser gradient stops: the shape reads
// the same, the per-frame path count is halved.
const LAYERS = 64
const STOPS = 8
const FRAME_MS = 40
const clamp = value => Math.max(0, Math.min(1, value))
const bell = distance => exp(-distance * distance)
const sweepAt = t => (t * 0.145 % 1) * 1.7 - 0.35
const silver = Array.from({ length: 256 }, (_, i) => 'rgba(239,239,239,' + i / 255 + ')')

// One radial sprite reused for every glow instead of building a radial
// gradient per spark, candle and pointer halo on each frame.
function buildGlowSprite () {
  const size = 128
  const sprite = document.createElement('canvas')
  sprite.width = size
  sprite.height = size
  const ctx = sprite.getContext('2d')
  const light = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  light.addColorStop(0, 'rgba(255,255,255,1)')
  light.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = light
  ctx.fillRect(0, 0, size, size)
  return sprite
}

function drawGrid (ctx, w, h, step, pointer, glow) {
  if (pointer.strength > 0) {
    const x = pointer.x * w
    const y = pointer.y * h
    glow(ctx, x, y, step * 9, pointer.strength * 0.095)
    ctx.fillStyle = 'rgba(255,255,255,' + 0.14 * pointer.strength + ')'
    ctx.fillRect(x, 0, 1, h)
    ctx.fillRect(0, y, w, 1)
  }
}

// The ruler never moves, so it is painted once per size into an offscreen
// canvas and blitted; only the pointer crosshair is drawn per frame.
function paintGrid (w, h, step) {
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  const sheet = document.createElement('canvas')
  sheet.width = Math.max(1, Math.round(w * ratio))
  sheet.height = Math.max(1, Math.round(h * ratio))
  const ctx = sheet.getContext('2d')
  ctx.setTransform(sheet.width / w, 0, 0, sheet.height / h, 0, 0)
  const grid = step * 6
  const top = h * closes[last] / 100
  const lines = ctx.createLinearGradient(0, 0, 0, h)
  lines.addColorStop(0, 'rgba(255,255,255,.085)')
  lines.addColorStop(0.72, 'rgba(255,255,255,0)')
  ctx.fillStyle = lines
  for (let x = step * last; x > 0; x -= grid) {
    ctx.fillRect(x, 0, 0.8, h * 0.72)
    for (let y = top; y < h * 0.72; y += grid) {
      ctx.fillRect(x - grid, y, grid, 0.8)
      ctx.globalAlpha = 1 - y / h
      ctx.fillStyle = 'rgba(255,255,255,.23)'
      ctx.fillRect(x - 2, y, 5, 1)
      ctx.fillRect(x, y - 2, 1, 5)
      ctx.fillStyle = lines
      ctx.globalAlpha = 1
    }
  }
  return sheet
}

function buildLines (ctx, w, t, count) {
  return Array.from({ length: count }, (_, bucket) => {
    const z = bucket / (count - 1 || 1)
    const line = ctx.createLinearGradient(0, 0, w, 0)
    for (let x = 0; x <= 1; x += STOPS / 100) {
      const shine = (0.5 + 0.5 * cos(x * 14 - z * 7 - t * 0.68)) ** 4
      const glint = bell((x - sweepAt(t)) * 16)
      const alpha = (0.16 + 0.77 * shine + 0.58 * glint) * 0.7
      line.addColorStop(x, silver[Math.round(clamp(alpha) * 255)])
    }
    return line
  })
}

function drawSurface (ctx, w, h, t, pointer, horizon, lines, glow) {
  const sections = horizon.length - 1
  const swell = 0.042 * sin(0.61 * t)
  const sweep = sweepAt(t)
  const age = t - pointer.ripple
  const ripple = age < 1.7 ? (1 - age / 1.7) ** 2 : 0
  horizon.fill(1)
  ctx.lineWidth = 0.9

  // Colour comes from three depth-bucketed gradients (near / mid / far) that
  // are rebuilt once per frame, instead of one gradient with ~40 stops per
  // layer; depth within a bucket is applied as layer opacity.
  const lastBucket = lines.length - 1

  // Trace from the foreground back, skipping the parts occluded by a nearer fold.
  for (let i = LAYERS; i >= 0; i--) {
    const z = i / LAYERS
    const phase = z * 5 + 0.25 * sin(0.52 * t + z * 3)
    const layerBeam = sweep + 0.12 * sin(z * 6 - t * 0.7)
    const spark = i % 5 === 0 ? (layerBeam + 0.042 * sin(i * 18)) * sections : -1
    let prevY, prevGap
    ctx.beginPath()
    for (let j = 0; j <= sections; j++) {
      const x = j / sections
      const u = x + 0.11 * sin(phase + x * 3) - z * 0.12 + swell
      const ridge = 0.21 * bell((u - 0.81) * 6.4) + 0.13 * bell((u - 0.23) * 6.1)
      const fold = 0.08 * sin(10 * u + z * 6 - t * 0.56) + 0.045 * cos(16 * u - z * 5 + t * 0.62)
      let y = 0.73 - x * 0.22 + z * 0.61 - ridge + fold + 0.02 * cos(23 * u + z * 7 - t)
      // Compress high crests smoothly as they approach the candlesticks.
      const clearance = y - (0.67 - x * 0.43)
      y += 0.44 * (Math.sqrt(clearance * clearance + 0.008) - clearance)
      let focus = 0
      if (pointer.strength > 0) {
        focus = pointer.strength * bell((x - pointer.x) * 7) * bell((y - pointer.y) * 4)
        y -= 0.075 * focus
      }
      if (ripple) {
        const dx = (x - pointer.originX) * w / h
        const dy = y - pointer.originY
        const distance = Math.sqrt(dx * dx + dy * dy) - age * 0.65
        const crest = ripple * bell(distance * 7)
        y += 0.048 * crest * sin(distance * 38)
        focus += crest
      }
      const gap = horizon[j] - y
      if (j && (prevGap > 0) !== (gap > 0)) {
        const fraction = prevGap / (prevGap - gap)
        const edgeX = (j - 1 + fraction) * w / sections
        const edgeY = (prevY + (y - prevY) * fraction) * h
        if (gap > 0) ctx.moveTo(edgeX, edgeY)
        else ctx.lineTo(edgeX, edgeY)
      }
      if (gap > 0) {
        horizon[j] = y
        if (j) ctx.lineTo(x * w, y * h)
        else ctx.moveTo(x * w, y * h)
      }
      if (gap > 0 && prevGap > 0 && j - 1 < spark && spark <= j) {
        const radius = 1.25 + 0.6 * sin(i + t * 4)
        const px = spark * w / sections
        const py = h * (y + (prevY - y) * (j - spark))
        ctx.globalAlpha = 1
        glow(ctx, px, py, 12 * radius, 0.22 + focus * 0.4)
        ctx.fillStyle = '#fff'
        ctx.fillRect(px - radius, py - 0.9, radius * 2, 1.8)
      }
      prevGap = gap
      prevY = y
    }
    ctx.strokeStyle = lines[Math.min(lastBucket, Math.floor(z * lines.length))]
    ctx.globalAlpha = clamp(1 - z * 0.66)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

function drawCandles (ctx, w, h, step, t, pointer, still, glow) {
  const lastX = last * step
  const pulse = still ? 0 : (Math.max(0, t - 1.17) / 2.65) % 1
  const drift = still ? 0 : 1.12 * sin(t * 2.5) + 0.55 * sin(t * 5.6) + 0.26 * sin(t * 9.1)
  const close = closes[last] + drift
  const lastY = h * close / 100
  const scan = still ? -1 : t < 2 ? t * 0.65 - 0.08 : sweepAt(t)
  const lit = still ? 1 : clamp((t - 0.95) * 4)
  glow(ctx, lastX, lastY, step * (5 + sin(t * 2)), lit * (0.18 + 0.09 * cos(2 * PI * pulse)))
  ctx.strokeStyle = 'rgba(255,255,255,' + 0.5 * lit + ')'
  ctx.setLineDash([3, 4])
  ctx.beginPath()
  ctx.moveTo(lastX, lastY)
  ctx.lineTo(w, lastY)
  ctx.stroke()
  ctx.setLineDash([])

  for (let i = 0; i <= last; i++) {
    const x = i * step
    const price = i === last ? close : closes[i]
    const open = (closes[i - 1] || price) + sin(i * 5) * 1.5
    const top = Math.min(price, open) * h / 100
    const body = Math.max(3, Math.abs(price - open) * h / 100)
    const wick = (1.5 + sin(i * 7)) * h / 100
    const focus = pointer.strength * bell((x / w - pointer.x) * 24)
    const shine = Math.max(focus, bell((x / w - scan) * 18))
    const reveal = still ? 1 : clamp((t - 1.08 * x / w) * 3.5)
    const size = 1 - 0.65 * (1 - reveal) ** 3
    const y = top + (price < open ? body * (1 - size) : 0)
    if (shine > 0.06) glow(ctx, x, top + body / 2, step * 2.6, shine * 0.125)
    ctx.globalAlpha = clamp(0.34 + i / last + shine) * (0.32 + 0.68 * reveal)
    ctx.fillStyle = price < open ? '#f8f8f8' : '#797979'
    ctx.fillRect(x - 0.5, y - wick * size, 1, (body + wick * 2) * size)
    ctx.fillRect(x - step * 0.26, y, step * 0.52, body * size)
    ctx.globalAlpha = 1
  }

  if (!still) {
    ctx.strokeStyle = 'rgba(255,255,255,' + 0.55 * lit * (1 - pulse) ** 2 + ')'
    ctx.beginPath()
    ctx.arc(lastX, lastY, step * (0.4 + 2.25 * pulse), 0, 2 * PI)
    ctx.stroke()
  }
}

function mountLandscape (canvas) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const pointer = { x: 0, y: 0, strength: 0, ripple: -2 }
  const sprite = buildGlowSprite()
  let w, h, horizon, grid, frame, previous
  let visible = false
  let t = 0
  let hover = false

  function glow (target, x, y, radius, alpha) {
    if (alpha <= 0.002) return
    const size = radius * 2
    target.globalAlpha = clamp(alpha)
    target.drawImage(sprite, x - radius, y - radius, size, size)
    target.globalAlpha = 1
  }

  function paint (still = false) {
    const step = w * 0.91 / last
    ctx.clearRect(0, 0, w, h)
    if (grid) ctx.drawImage(grid, 0, 0, w, h)
    drawGrid(ctx, w, h, step, pointer, glow)
    drawSurface(ctx, w, h, still ? 0 : t, pointer, horizon, buildLines(ctx, w, still ? 0 : t, 3), glow)
    drawCandles(ctx, w, h, step, still ? 0 : t, pointer, still, glow)
  }

  function tick (now) {
    frame = requestAnimationFrame(tick)
    const elapsed = now - previous
    if (elapsed < FRAME_MS) return
    previous = now
    const dt = Math.min(elapsed / 1000, 0.08)
    t += dt
    const ease = 1 - exp(-dt * 12)
    pointer.strength += ((hover ? 1 : 0) - pointer.strength) * ease
    if (!hover && pointer.strength < 0.005) pointer.strength = 0
    paint()
  }

  function sync () {
    cancelAnimationFrame(frame)
    const onScreen = visible && w > 0 && h > 0 && !document.hidden
    if (!onScreen || motion.matches) {
      hover = false
      pointer.strength = 0
      pointer.ripple = -2
      if (onScreen) paint(true)
      return
    }
    previous = performance.now()
    paint()
    frame = requestAnimationFrame(tick)
  }

  function move (event) {
    if (motion.matches || !w || !h) return
    hover = true
    pointer.x = event.offsetX / w
    pointer.y = event.offsetY / h
  }

  function leave () { hover = false }

  function ripple (event) {
    if (motion.matches || event.button !== 0) return
    move(event)
    pointer.ripple = t
    pointer.originX = pointer.x
    pointer.originY = pointer.y
  }

  const resize = new ResizeObserver(() => {
    w = canvas.clientWidth
    h = canvas.clientHeight
    if (w && h) {
      const scale = Math.min(window.devicePixelRatio || 1, 1.5, 1600 / w, 1200 / h)
      canvas.width = Math.round(w * scale)
      canvas.height = Math.round(h * scale)
      ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0)
      horizon = new Float32Array(Math.min(200, Math.ceil(w / 5)) + 1)
      grid = paintGrid(w, h, w * 0.91 / last)
    }
    sync()
  })
  const viewport = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    sync()
  })
  resize.observe(canvas)
  viewport.observe(canvas)
  document.addEventListener('visibilitychange', sync)
  motion.addEventListener('change', sync)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerleave', leave)
  canvas.addEventListener('pointerdown', ripple)

  return () => {
    cancelAnimationFrame(frame)
    resize.disconnect()
    viewport.disconnect()
    document.removeEventListener('visibilitychange', sync)
    motion.removeEventListener('change', sync)
    canvas.removeEventListener('pointermove', move)
    canvas.removeEventListener('pointerleave', leave)
    canvas.removeEventListener('pointerdown', ripple)
  }
}

export default {
  name: 'MarketLandscape',
  mounted () {
    this.dispose = mountLandscape(this.$el)
  },
  beforeDestroy () {
    this.dispose?.()
  }
}
</script>
