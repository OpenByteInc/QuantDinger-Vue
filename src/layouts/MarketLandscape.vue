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
const clamp = value => Math.max(0, Math.min(1, value))
const bell = distance => exp(-distance * distance)
const sweepAt = t => (t * 0.145 % 1) * 1.7 - 0.35
const silver = Array.from({ length: 256 }, (_, i) => 'rgba(239,239,239,' + i / 255 + ')')

function glow (ctx, x, y, radius, alpha) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius)
  light.addColorStop(0, 'rgba(255,255,255,' + alpha + ')')
  light.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = light
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
}

function drawGrid (ctx, w, h, step, pointer) {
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
  if (pointer.strength > 0) {
    const x = pointer.x * w
    const y = pointer.y * h
    glow(ctx, x, y, step * 9, pointer.strength * 0.095)
    ctx.fillStyle = 'rgba(255,255,255,' + 0.14 * pointer.strength + ')'
    ctx.fillRect(x, 0, 1, h)
    ctx.fillRect(0, y, w, 1)
  }
}

function drawSurface (ctx, w, h, t, pointer, horizon) {
  const layers = 86
  const sections = horizon.length - 1
  const swell = 0.042 * sin(0.61 * t)
  const sweep = sweepAt(t)
  const age = t - pointer.ripple
  const ripple = age < 1.7 ? (1 - age / 1.7) ** 2 : 0
  horizon.fill(1)
  ctx.lineWidth = 0.9

  // Trace from the foreground back, skipping the parts occluded by a nearer fold.
  for (let i = layers; i >= 0; i--) {
    const z = i / layers
    const line = ctx.createLinearGradient(0, 0, w, 0)
    const phase = z * 5 + 0.25 * sin(0.52 * t + z * 3)
    const beam = sweep + 0.12 * sin(z * 6 - t * 0.7)
    const spark = i % 5 === 0 ? (beam + 0.042 * sin(i * 18)) * sections : -1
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
      if (j % 5 === 0) {
        const shine = (0.5 + 0.5 * cos(u * 14 - z * 7 - t * 0.68)) ** 4
        const glint = bell((x - beam) * 16)
        const alpha = (0.16 + 0.77 * shine + 0.58 * glint) * (1 - z * 0.66) + focus * 0.74
        const shade = 0.24 + 0.76 * clamp(0.6 + clearance * 5)
        line.addColorStop(x, silver[Math.round(clamp(alpha * shade) * 255)])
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
        glow(ctx, px, py, 12 * radius, 0.22)
        ctx.fillStyle = '#fff'
        ctx.fillRect(px - radius, py - 0.9, radius * 2, 1.8)
      }
      prevGap = gap
      prevY = y
    }
    ctx.strokeStyle = line
    ctx.stroke()
  }
}

function drawCandles (ctx, w, h, step, t, pointer, still) {
  const lastX = last * step
  const pulse = still ? 0 : (Math.max(0, t - 1.17) / 2.65) % 1
  const drift = 1.12 * sin(t * 2.5) + 0.55 * sin(t * 5.6) + 0.26 * sin(t * 9.1)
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
  let w, h, horizon, frame, previous
  let visible = false
  let t = 0
  let hover = false

  function paint (still = false) {
    const step = w * 0.91 / last
    ctx.clearRect(0, 0, w, h)
    drawGrid(ctx, w, h, step, pointer)
    drawSurface(ctx, w, h, still ? 0 : t, pointer, horizon)
    drawCandles(ctx, w, h, step, still ? 0 : t, pointer, still)
  }

  function tick (now) {
    frame = requestAnimationFrame(tick)
    const elapsed = now - previous
    if (elapsed < 32) return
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
      const scale = Math.min(window.devicePixelRatio || 1, 2, 2000 / w, 1500 / h)
      canvas.width = Math.round(w * scale)
      canvas.height = Math.round(h * scale)
      ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0)
      horizon = new Float32Array(Math.min(200, Math.ceil(w / 5)) + 1)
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
