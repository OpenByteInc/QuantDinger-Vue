import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { contourSegments, layerValue, fieldDomain, fieldTimeX, frameAtFieldX } from './field.mjs'
import { surfaceGrid, surfaceValue, candleTone } from './surface.mjs'
import { dingerPalette } from './palette.mjs'

const palette = ['#17232c', '#244e65', '#17858f', '#64c7b2', '#d7d49b', '#efb969']
export function fieldColor(value, layer, domain, light = false, themePalette = null) {
  const n = Math.min(1, Math.max(0, Math.abs(value) / domain))
  if (layer === 'delta') return new THREE.Color(light ? '#f1f4f6' : '#182025').lerp(new THREE.Color(value >= 0 ? '#22bfa4' : '#f05e71'), Math.pow(n, 0.6))
  const q = Math.pow(n, 0.65) * (palette.length - 1); const i = Math.floor(q)
  const colors = themePalette?.heat || (light ? ['#e8f0f3', '#bbd5df', '#6db6c2', '#2f9c9b', '#b6b76e', '#d89740'] : palette)
  return new THREE.Color(colors[i]).lerp(new THREE.Color(colors[Math.min(i + 1, colors.length - 1)]), q - i)
}

export function flowColor(cell, light = false) {
  const base = new THREE.Color(light ? '#d4dfe1' : '#26343b')
  if (!cell.volume) return new THREE.Color(light ? '#f4f7f8' : '#172027')
  const imbalance = cell.delta / cell.volume
  const intensity = Math.min(1, Math.abs(imbalance) / 0.6)
  return base.lerp(new THREE.Color(imbalance >= 0 ? light ? '#078c78' : '#22bfa4' : light ? '#ce465d' : '#f05e71'), intensity)
}

export function candleColor(direction, intensity, light = false, themePalette = null) {
  const tone = candleTone(direction)
  const colors = themePalette?.surface || (light ? { up: '#008c80', down: '#cc4261', neutral: '#788897' } : { up: '#19b9a4', down: '#e65575', neutral: '#84909b' })
  const color = new THREE.Color(colors[tone])
  const strength = Math.min(1, Math.max(0, intensity))
  return light ? color.multiplyScalar(0.82 + strength * 0.18) : color.lerp(new THREE.Color('#17242b'), (1 - strength) * 0.38)
}

export class DingerRenderer {
  constructor(element, { onSelect, onHover, onEvent, label, sceneLabel, compact = false, onTimePan, onTimeZoom, onError }) {
    this.element = element
    this.compact = compact
    this.onSelect = onSelect
    this.onHover = onHover
    this.onEvent = onEvent
    this.onTimePan = onTimePan
    this.onTimeZoom = onTimeZoom
    this.navigation = 'rotate'
    this.labelCopy = label
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.setClearColor('#141414')
    const canvas = this.renderer.domElement
    canvas.setAttribute('role', 'img')
    canvas.setAttribute('aria-label', sceneLabel)
    canvas.tabIndex = 0
    element.appendChild(canvas)
    this.scene = new THREE.Scene()
    this.camera = new THREE.OrthographicCamera(-28, 28, 14, -14, 0.1, 200)
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.12
    this.controls.enablePan = false
    this.controls.minPolarAngle = 0.15
    this.controls.maxPolarAngle = Math.PI * 0.47
    this.controls.minAzimuthAngle = -0.65
    this.controls.maxAzimuthAngle = 0.85
    this.controls.minZoom = 0.7
    this.controls.maxZoom = 2
    this.controls.target.set(0, 1, 0)
    this.camera.position.set(16, 26, 32)
    this.ambientLight = new THREE.AmbientLight('#ffffff', 1.25)
    this.keyLight = new THREE.DirectionalLight('#f1f7ff', 1.55)
    this.keyLight.position.set(-20, 35, 20)
    this.scene.add(this.ambientLight, this.keyLight)
    this.group = new THREE.Group()
    this.marker = new THREE.Group()
    this.scene.add(this.group, this.marker)
    this.labels = []
    const tag = document.createElement('span')
    tag.className = 'axis-label selected-sample-tag'
    element.appendChild(tag)
    tag.style.display = 'none'
    this.sampleLabel = { node: tag, point: new THREE.Vector3(), priority: 20 }
    this.axisLeaders = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    this.axisLeaders.setAttribute('class', 'axis-leaders')
    this.axisLeaders.setAttribute('aria-hidden', 'true')
    this.leaderPath = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    this.axisLeaders.appendChild(this.leaderPath)
    element.appendChild(this.axisLeaders)
    this.ray = new THREE.Raycaster()
    this.mouse = new THREE.Vector2()
    this.down = null
    this.pointerDown = e => {
      this.down = { x: e.clientX, y: e.clientY, lastX: e.clientX, pan: this.navigation === 'pan' && e.button === 0 }
      if (this.down.pan)canvas.setPointerCapture(e.pointerId)
    }
    this.pointerMove = e => {
      if (this.down) {
        if (this.down.pan && Math.abs(e.clientX - this.down.x) > 3) {
          const a = new THREE.Vector3(-21 * this.stretch, 0, 0).project(this.camera); const b = new THREE.Vector3(21 * this.stretch, 0, 0).project(this.camera)
          const span = Math.max(1, (b.x - a.x) * this.element.clientWidth / 2)
          this.onTimePan?.((e.clientX - this.down.lastX) / span)
          this.down.lastX = e.clientX
        }
        return
      }
      const point = this.pick(e)
      this.onHover?.(point)
      canvas.style.cursor = point ? 'crosshair' : 'grab'
    }
    this.pointerUp = e => {
      if (this.down && Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) < 5) {
        const point = this.pick(e)
        if (point) this.onSelect?.(point)
      }
      this.down = null
      if (canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId)
    }
    this.contextLost = () => { this.setActive(false); onError?.() }
    this.pointerCancel = () => { this.down = null }
    this.wheel = e => { if (this.navigation === 'pan') { e.preventDefault(); this.onTimeZoom?.(e.deltaY < 0 ? 1 : -1) } }
    this.pointerLeave = () => this.onHover?.(null)
    this.keyDown = e => {
      if (this.navigation === 'pan' && ['+', '=', '-', '_'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); this.onTimeZoom?.(['+', '='].includes(e.key) ? 1 : -1); return }
      if (this.navigation === 'pan' && ['PageUp', 'PageDown'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); this.onTimePan?.(e.key === 'PageUp' ? 0.6 : -0.6); return }
      const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]
      if (!delta || !this.selection) return
      e.preventDefault()
      e.stopPropagation()
      this.onSelect?.({ t: Math.max(0, Math.min(this.options.through - 1, this.selection.t + delta[0])), p: Math.max(0, Math.min(this.field.prices.length - 1, this.selection.p + delta[1])) })
    }
    canvas.addEventListener('pointerdown', this.pointerDown)
    canvas.addEventListener('pointermove', this.pointerMove)
    canvas.addEventListener('pointerup', this.pointerUp)
    canvas.addEventListener('pointerleave', this.pointerLeave)
    canvas.addEventListener('pointercancel', this.pointerCancel)
    canvas.addEventListener('wheel', this.wheel, { passive: false })
    canvas.addEventListener('keydown', this.keyDown)
    canvas.addEventListener('webglcontextlost', this.contextLost)
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(element)
    this.resize()
    const render = () => {
      if (!this.active) return
      this.frame = requestAnimationFrame(render)
      this.controls.update()
      this.renderer.render(this.scene, this.camera)
      const occupied = []
      const judgement = this.element.parentElement.querySelector('.qd-dinger-judgement')
      if (judgement) {
        const panel = judgement.getBoundingClientRect(); const bounds = this.element.getBoundingClientRect()
        occupied.push({ left: panel.left - bounds.left - 4, right: panel.right - bounds.left + 4, top: panel.top - bounds.top - 4, bottom: panel.bottom - bounds.top + 4 })
      }
      const project = point => {
        const v = point.clone().multiply(new THREE.Vector3(this.stretch, 1, 1)).project(this.camera)
        return { x: (v.x + 1) * this.element.clientWidth / 2, y: (-v.y + 1) * this.element.clientHeight / 2 }
      }
      const priceTicks = this.labels.filter(l => l.node.classList.contains('price-label')).map(l => ({ ...l, ...project(l.point) })).sort((a, b) => a.y - b.y)
      const gap = this.element.clientWidth < 450 ? 16 : 21
      let lastY = (this.compact ? 52 : 122) - gap
      for (const tick of priceTicks) { tick.displayY = Math.max(tick.y, lastY + gap); lastY = tick.displayY }
      const excess = Math.max(0, lastY - (this.element.clientHeight - (this.compact ? 30 : 78)))
      for (const tick of priceTicks) tick.displayY -= excess
      const axisPositions = new Map(priceTicks.map(tick => [tick.node, { x: Math.min(this.element.clientWidth - tick.node.offsetWidth / 2 - 10, tick.x), y: tick.displayY }]))
      const priceTitle = this.labels.find(l => l.node.classList.contains('price-axis-title'))
      if (priceTitle && priceTicks.length) axisPositions.set(priceTitle.node, { x: Math.min(this.element.clientWidth - priceTitle.node.offsetWidth / 2 - 8, priceTicks[0].x), y: priceTicks[0].displayY - 25 })
      const leaders = []
      const ordered = [...this.labels, this.sampleLabel].sort((a, b) => b.priority - a.priority)
      for (const { node, point, pin } of ordered) {
        const v = point.clone().multiply(new THREE.Vector3(this.stretch, 1, 1)).project(this.camera)
        const position = axisPositions.get(node) || project(point)
        let { x, y } = position
        const w = node.offsetWidth; const h = node.offsetHeight
        if (pin) {
          const candidates = [-26, -49, 26, -72].map(dy => ({ x: Math.max(w / 2 + 8, Math.min(this.element.clientWidth - w / 2 - 8, x)), y: y + dy }))
          const available = candidates.find(c => c.y > 14 + h / 2 && c.y + h / 2 < this.element.clientHeight - 14 && !occupied.some(b => c.x - w / 2 - 5 < b.right && c.x + w / 2 + 5 > b.left && c.y - h / 2 - 5 < b.bottom && c.y + h / 2 + 5 > b.top))
          if (available) { x = available.x; y = available.y }
        }
        if (node.classList.contains('quantity-axis-title')) {
          const top = project(new THREE.Vector3(-22.2, this.scale, 11.5))
          x = Math.max(w / 2 + 8, Math.min(this.element.clientWidth - w / 2 - 8, x))
          y = Math.max(this.compact ? 24 : 105, top.y - 27)
        } else if (node.classList.contains('quantity-axis-tick')) {
          x = Math.max(w / 2 + 6, x)
        } else if (node.classList.contains('axis-title') && !node.classList.contains('price-axis-title')) {
          y = Math.max(this.compact ? 24 : 105, Math.min(this.element.clientHeight - (this.compact ? 22 : 80), y))
        } else if (node === this.sampleLabel.node) {
          x = Math.max(w / 2 + 8, Math.min(this.element.clientWidth - w / 2 - 8, x))
          y = Math.max(this.compact ? 30 : 111, Math.min(this.element.clientHeight - (this.compact ? 30 : 80), y))
        }
        const box = { left: x - w / 2 - 3, right: x + w / 2 + 3, top: y - h / 2 - 3, bottom: y + h / 2 + 3 }
        const hidden = v.z > 1 || box.left < 3 || box.right > this.element.clientWidth - 3 || box.top < (this.compact ? 10 : 75) || box.bottom > this.element.clientHeight - (this.compact ? 10 : 64) || occupied.some(b => box.left < b.right && box.right > b.left && box.top < b.bottom && box.bottom > b.top)
        node.style.left = `${x}px`
        node.style.top = `${y}px`
        node.style.visibility = hidden ? 'hidden' : 'visible'
        if (!hidden) occupied.push(box)
        if (!hidden && node.classList.contains('price-label')) {
          const anchor = project(new THREE.Vector3(21.5, point.y, point.z))
          leaders.push(`M${anchor.x},${anchor.y}L${box.left - 2},${y}`)
        }
        if (!hidden && node === this.sampleLabel.node && Math.abs(position.y - y) > 4) leaders.push(`M${position.x},${position.y}L${x},${box.top - 2}`)
        if (!hidden && pin) leaders.push(`M${position.x},${position.y}L${x},${y + (y < position.y ? h / 2 : -h / 2)}`)
      }
      this.leaderPath.setAttribute('d', leaders.join(' '))
    }
    this.renderLoop = render
    this.active = true
    render()
  }

  setActive(active) {
    if (this.active === active) return
    this.active = active
    if (active) this.renderLoop(); else cancelAnimationFrame(this.frame)
  }

  resize() {
    const w = this.element.clientWidth; const h = this.element.clientHeight
    if (w < 1 || h < 1) return
    this.stretch = this.compact ? Math.max(1, w / Math.max(h, 1) / 1.6) : 1
    this.scene.scale.x = this.stretch
    this.renderer.setSize(w, h)
    const half = this.compact ? Math.max(16, 32 / (w / h)) : Math.max(13, 28 / (w / h))
    this.camera.left = -half * w / h
    this.camera.right = half * w / h
    this.camera.top = half
    this.camera.bottom = -half
    this.camera.updateProjectionMatrix()
  }

  clear(group) {
    group.traverse(o => {
      if (o.isInstancedMesh) o.dispose()
      o.geometry?.dispose()
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.map?.dispose(); m.dispose() })
    })
    group.clear()
  }

  line(points, color, opacity = 1, group = this.group) {
    const geometry = new THREE.BufferGeometry().setFromPoints(points.map(p => new THREE.Vector3(...p)))
    const line = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }))
    group.add(line)
    return line
  }

  label(text, point, className = '', priority = 1, pin = false) {
    const node = document.createElement(pin ? 'button' : 'span')
    if (pin) node.type = 'button'
    node.className = `axis-label ${className}`
    node.textContent = text
    this.element.appendChild(node)
    this.labels.push({ node, point: new THREE.Vector3(...point), priority, pin })
    return node
  }

  coords(t, p, height = 0) {
    return [fieldTimeX(this.field, t), height, this.field.prices.length === 1 ? 0 : 11.5 - p / (this.field.prices.length - 1) * 23]
  }

  setNavigation(mode) {
    this.navigation = mode
    this.controls.enableRotate = this.options?.mode !== 'heatmap' && mode === 'rotate'
    this.controls.enableZoom = mode !== 'pan'
  }

  setView(mode) {
    this.controls.enableRotate = mode !== 'heatmap' && this.navigation === 'rotate'
    this.camera.up.set(0, 1, 0)
    this.controls.target.set(0, mode !== 'heatmap' ? 1 : 0, 0)
    this.camera.position.set(...(mode !== 'heatmap' ? this.compact ? [2, 32, 32] : [16, 26, 32] : [0, 42, 0.001]))
    this.camera.zoom = 1
    this.controls.update()
    this.camera.updateProjectionMatrix()
  }

  setData(field, options) {
    const oldMode = this.options?.mode
    const focusTime = this.labels.find(l => l.node === document.activeElement)?.node.dataset.eventTime
    this.field = field
    this.options = options
    this.clear(this.group)
    this.labels.forEach(l => l.node.remove())
    this.labels = []
    const { layer, mode, through, exaggeration, threshold, showPath, theme } = options
    const light = theme === 'light'
    const colorsForTheme = options.palette || dingerPalette('#13c2c2', light)
    this.palette = colorsForTheme
    this.ambientLight.intensity = light ? 2.1 : 1.25
    this.keyLight.intensity = light ? 1.2 : 1.55
    this.keyLight.color.set(light ? '#ffffff' : '#f1f7ff')
    const domain = fieldDomain(field, layer, through)
    this.domain = domain
    this.scale = mode !== 'heatmap' ? exaggeration / 50 * 8 : 0
    this.renderer.setClearColor(light ? '#ffffff' : '#141414')
    const values = field.frames.slice(0, through).map(f => f.cells.map(c => Math.abs(layerValue(c, layer))))
    this.values = values
    const height = v => v < threshold / 100 * domain ? 0 : Math.min(v / domain, 1.5) * this.scale
    const width = values.length; const depth = field.prices.length
    const steps = this.element.clientWidth < 600 ? 2 : 3
    const smoothValues = surfaceGrid(values, steps)
    const directions = field.frames.slice(0, through).map(f => f.cells.map(c => c.direction || 0))
    const smoothDirections = surfaceGrid(directions, steps)
    const surfaceWidth = smoothValues.length; const surfaceDepth = smoothValues[0].length
    const positions = []; const colors = []; const indices = []
    for (let t = 0; t < surfaceWidth; t++) {
      for (let p = 0; p < surfaceDepth; p++) {
        const value = smoothValues[t][p]
        positions.push(...this.coords(t / steps, p / steps, height(value)))
        const c = mode === 'heatmap' ? fieldColor(value, layer, domain, light, colorsForTheme) : candleColor(smoothDirections[t][p], Math.sqrt(value / domain), light, colorsForTheme)
        colors.push(c.r, c.g, c.b)
      }
    }
    for (let t = 0; t < surfaceWidth - 1; t++) {
      for (let p = 0; p < surfaceDepth - 1; p++) {
        if (Math.max(smoothValues[t][p], smoothValues[t + 1][p], smoothValues[t][p + 1], smoothValues[t + 1][p + 1]) <= 0) continue
        const a = t * surfaceDepth + p; const b = a + surfaceDepth
        indices.push(a, b, a + 1, b, b + 1, a + 1)
      }
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    const material = mode !== 'heatmap'
      ? new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1, metalness: 0 })
      : new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
    this.surface = new THREE.Mesh(geometry, material)
    if (mode === 'touch') {
      geometry.dispose(); material.dispose()
      const occupied = field.frames.slice(0, through).flatMap((f, t) => f.cells.map((c, p) => ({ t, p, value: layerValue(c, layer), direction: c.direction || 0 }))).filter(c => c.value > 0)
      const boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), occupied.length)
      const dummy = new THREE.Object3D()
      const edges = []
      occupied.forEach(({ t, p, value, direction }, i) => {
        const h = height(value); const pos = this.coords(t, p, h / 2)
        dummy.position.set(...pos)
        dummy.scale.set(Math.max(0.025, 42 * field.frames[t].count / (field.window.right - field.window.left) * 0.7), Math.max(0.002, h), 23 / depth * 0.8)
        dummy.updateMatrix(); boxes.setMatrixAt(i, dummy.matrix); boxes.setColorAt(i, candleColor(direction, Math.sqrt(value / domain), light, colorsForTheme))
        const x = dummy.scale.x / 2; const z = dummy.scale.z / 2
        const corners = [[-x, h, -z], [x, h, -z], [x, h, z], [-x, h, z]]
        corners.forEach((corner, n) => {
          const next = corners[(n + 1) % 4]
          edges.push(pos[0] + corner[0], corner[1], pos[2] + corner[2], pos[0] + next[0], next[1], pos[2] + next[2])
          edges.push(pos[0] + corner[0], 0, pos[2] + corner[2], pos[0] + corner[0], h, pos[2] + corner[2])
        })
      })
      const edgeGeometry = new THREE.BufferGeometry()
      edgeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(edges, 3))
      this.group.add(new THREE.LineSegments(edgeGeometry, new THREE.LineBasicMaterial({ color: light ? '#34465f' : '#cbdae0', transparent: true, opacity: light ? 0.18 : 0.19 })))
      this.surface = boxes
    }
    this.group.add(this.surface)
    if (width === 1) this.line(values[0].map((value, p) => this.coords(0, p, height(value))), colorsForTheme.path, 0.95)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(42, 23), new THREE.MeshBasicMaterial({ color: light ? '#fbfcfe' : '#161a1e', side: THREE.DoubleSide }))
    floor.rotation.x = -Math.PI / 2
    floor.position.y = -0.04
    this.group.add(floor)
    const grid = light ? '#bcc8d6' : '#46505b'
    const priceTicks = [...new Set(Array.from({ length: 6 }, (_, i) => Math.round(i * (depth - 1) / 5)))]
    for (const p of priceTicks) {
      this.line([this.coords(0, p, -0.015), this.coords(field.frames.length - 1, p, -0.015)], grid, 0.28)
      const z = this.coords(0, p)[2]
      this.line([[21, 0.03, z], [21.5, 0.03, z]], grid, 0.8)
      this.label(this.labelCopy.formatPrice(field.prices[p]), [23.4, 0, z], 'price-label', 25)
    }
    this.line([[21, 0.03, 11.5], [21, 0.03, -11.5]], grid, 0.8)
    this.label(this.labelCopy.price, [23.2, 0, -13.2], 'axis-title price-axis-title', 30)
    this.line([[-21, 0.03, 11.5], [21, 0.03, 11.5]], grid, 0.8)
    this.label(this.labelCopy.time, [0, 0, 16], 'axis-title', 10)
    if (mode !== 'heatmap') {
      this.line([[-22.2, 0, 11.5], [-22.2, this.scale, 11.5]], grid, 0.9)
      for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
        const y = fraction * this.scale
        this.line([[-22.2, y, 11.5], [-21.7, y, 11.5]], grid, 0.9)
        this.label(this.labelCopy.formatQuantity(domain * fraction), [-23.6, y, 11.5], 'quantity-axis-tick', fraction === 0 || fraction === 1 ? 5 : 2)
      }
      this.label(this.labelCopy[layer], [-21.5, this.scale + 1.6, 11.5], 'axis-title quantity-axis-title', 10)
    }
    for (let t = 0; t < field.frames.length; t += Math.max(1, Math.round(field.frames.length / 6))) {
      this.line([this.coords(t, 0, -0.015), this.coords(t, depth - 1, -0.015)], grid, 0.24)
      this.label(this.labelCopy.formatTime(field.frames[t].timestamp), this.coords(t, -2.5), 'time-label')
    }
    if (mode === 'terrain' || mode === 'heatmap') {
      for (const fraction of [0.1, 0.25, 0.4, 0.6, 0.8]) {
        if (fraction < threshold / 100) continue
        const raw = fraction * domain
        const segments = contourSegments(smoothValues, raw)
        const points = segments.flatMap(pair => pair.map(([t, p]) => this.coords(t / steps, p / steps, height(raw) + 0.035)))
        if (points.length) {
          const geo = new THREE.BufferGeometry().setFromPoints(points.map(p => new THREE.Vector3(...p)))
          const contourColor = light ? (mode === 'heatmap' && fraction < 0.4 ? colorsForTheme.path : '#ffffff') : '#e9f3e7'
          const contours = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: contourColor, transparent: true, opacity: mode === 'heatmap' ? 0.68 : light ? 0.3 : 0.35, depthWrite: false }))
          if (mode === 'heatmap') { contours.material.depthTest = false; contours.renderOrder = 3 }
          this.group.add(contours)
          if (mode === 'heatmap' && [0.25, 0.6].includes(fraction) && segments.length) {
            const [t, p] = segments[Math.floor(segments.length / 2)][0]
            this.label(this.labelCopy.formatQuantity(raw), this.coords(t / steps, p / steps, 0.05), 'contour-label', 6)
          }
        }
      }
    }
    if (mode === 'terrain') {
      for (let p = 0; p < surfaceDepth; p += light ? 8 : 4) this.line(smoothValues.map((row, t) => this.coords(t / steps, p / steps, height(row[p]) + 0.015)), light ? '#587890' : '#c7e6de', light ? 0.06 : 0.1)
    }
    if (showPath) {
      const points = field.frames.slice(0, through).map((f, t) => {
        const p = (f.close - field.prices[0]) / field.priceStep
        const nearest = Math.max(0, Math.min(depth - 1, Math.round(p)))
        return this.coords(t, p, layer === 'flow' ? 0.25 : height(values[t][nearest]) + 0.16)
      })
      const path = this.line(points, colorsForTheme.path, 0.95)
      if (layer === 'flow') {
        path.material.depthTest = false
        path.renderOrder = 5
        for (let n = 5; n < points.length; n += Math.max(6, Math.floor(points.length / 7))) {
          const a = new THREE.Vector3(...points[n - 2]); const b = new THREE.Vector3(...points[n])
          const direction = b.clone().sub(a)
          if (direction.length() > 0.1) {
            const arrow = new THREE.ArrowHelper(direction.normalize(), b, 0.7, colorsForTheme.path, 0.35, 0.23)
            arrow.line.material.depthTest = false; arrow.cone.material.depthTest = false; this.group.add(arrow)
          }
        }
      }
    }
    if (Number.isFinite(options.lastPrice) && options.lastPrice >= field.prices[0] && options.lastPrice <= field.prices.at(-1)) {
      const p = (options.lastPrice - field.prices[0]) / field.priceStep
      this.line([this.coords(0, p, 0.12), this.coords(field.frames.length - 1, p, 0.12)], colorsForTheme.path, light ? 0.7 : 0.95)
      this.label(this.labelCopy.formatPrice(options.lastPrice), this.coords(field.frames.length - 1, p, 0.4), 'live-price-label', 15)
    }
    for (const level of options.levels || []) {
      const price = (level.low + level.high) / 2
      if (price < field.prices[0] || price > field.prices.at(-1)) continue
      const p = (price - field.prices[0]) / field.priceStep
      const color = level.kind === 'center' ? colorsForTheme.center : level.kind === 'upper' ? colorsForTheme.downText : colorsForTheme.upText
      const a = this.coords(0, p, 0.2)
      const b = this.coords(field.frames.length - 1, p, 0.2)
      const guide = this.line([a, b], color, 0.8)
      guide.material.depthTest = false
      guide.renderOrder = 6
      const text = `${this.labelCopy.level(level.kind)} ${this.labelCopy.formatPrice(level.low)}–${this.labelCopy.formatPrice(level.high)}`
      this.label(text, [a[0] + 7, 0.35, a[2]], `judgement-label judgement-label--${level.kind}`, level.kind === 'center' ? 13 : 12)
    }
    const visibleEvents = (options.events || []).filter(event => event.index >= field.window.left && event.index <= field.window.right && event.price >= field.prices[0] && event.price <= field.prices.at(-1))
    const budget = this.element.clientWidth < 600 ? 3 : 6
    const buckets = new Map()
    const firstIndex = visibleEvents[0]?.index || 0
    const eventSpan = Math.max(1, (visibleEvents.at(-1)?.index || 0) - firstIndex + 1)
    const rank = event => event.timestamp === options.selectedEvent ? 4 : ['upStall', 'downStall', 'contested'].includes(event.state) ? 3 : ['buyer', 'seller'].includes(event.state) ? 2 : 1
    visibleEvents.forEach(event => {
      const bucket = Math.floor((event.index - firstIndex) / eventSpan * budget)
      const previous = buckets.get(bucket)
      if (!previous || rank(event) >= rank(previous)) buckets.set(bucket, event)
    })
    ;[...buckets.values()].forEach((event, i) => {
      const t = field.frames.findIndex(f => event.timestamp >= f.timestamp && event.timestamp <= f.endTimestamp)
      if (t < 0) return
      const p = (event.price - field.prices[0]) / field.priceStep
      const h = height(surfaceValue(values, t, p))
      const x = -21 + (event.index - field.window.left) / (field.window.right - field.window.left) * 42
      const z = this.coords(t, p)[2]
      const tone = ['buyer', 'upThin'].includes(event.state) ? 'up' : ['seller', 'downThin'].includes(event.state) ? 'down' : ['upStall', 'downStall', 'contested'].includes(event.state) ? 'stall' : 'neutral'
      const color = tone === 'stall' ? new THREE.Color(colorsForTheme.center) : candleColor(tone === 'up' ? 1 : tone === 'down' ? -1 : 0, 1, light, colorsForTheme)
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color, depthTest: false }))
      dot.position.set(x, h + 0.12, z); dot.renderOrder = 7; this.group.add(dot)
      const selected = event.timestamp === options.selectedEvent
      const node = this.label(`${tone === 'up' ? '↑' : tone === 'down' ? '↓' : '↔'} ${this.labelCopy.event(event.state)} · ${this.labelCopy.formatTime(event.timestamp)}`, [x, h + 0.12, z], `event-label event-label--${tone}`, selected ? 25 : 23 + i / 100, true)
      node.dataset.eventTime = event.timestamp
      node.title = this.labelCopy.inspect
      node.setAttribute('aria-pressed', String(selected))
      node.onclick = () => this.onEvent?.(event)
      node.onkeydown = e => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.onEvent?.(null) }
      }
      if (focusTime === String(event.timestamp)) node.focus({ preventScroll: true })
    })
    if (oldMode !== mode) this.setView(mode)
    if (this.selection) this.setSelection(this.selection)
  }

  setSelection(selection) {
    if (!this.field) { this.selection = selection; return }
    const t = Math.max(0, Math.min(this.options.through - 1, selection.t))
    const p = Math.max(0, Math.min(this.field.prices.length - 1, selection.p))
    this.sampleLabel.node.style.display = ''
    this.selection = { t, p }
    this.clear(this.marker)
    const raw = Math.abs(layerValue(this.field.frames[t].cells[p], this.options.layer))
    const h = raw < this.options.threshold / 100 * this.domain ? 0 : Math.min(raw / this.domain, 1.5) * this.scale
    const [x, , z] = this.coords(t, p)
    this.line([[x, 0.03, 11.5], [x, 0.03, -11.5]], '#d7e2ec', 0.5, this.marker)
    this.line([[-21, 0.03, z], [21, 0.03, z]], '#d7e2ec', 0.4, this.marker)
    const guideHeight = this.options.mode === 'heatmap' ? h + 1.5 : Math.max(this.scale * 1.5 + 2, h + 3)
    const guide = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, 0.03, z), new THREE.Vector3(x, guideHeight, z)]),
      new THREE.LineDashedMaterial({ color: this.palette.path, transparent: true, opacity: 0.85, dashSize: 0.35, gapSize: 0.22, depthTest: false, depthWrite: false })
    )
    guide.computeLineDistances()
    guide.renderOrder = 10
    this.marker.add(guide)
    const ring = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), new THREE.MeshBasicMaterial({ color: this.palette.path, depthTest: false }))
    ring.position.set(x, h + 0.15, z)
    ring.renderOrder = 11
    this.marker.add(ring)
    this.sampleLabel.node.textContent = this.labelCopy.sample(this.field.prices[p], layerValue(this.field.frames[t].cells[p], this.options.layer))
    this.sampleLabel.point.set(x, this.options.mode !== 'heatmap' ? guideHeight + 0.75 : 0.2, z)
  }

  pick(e) {
    if (!this.surface) return null
    const r = this.renderer.domElement.getBoundingClientRect()
    this.mouse.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1)
    this.ray.setFromCamera(this.mouse, this.camera)
    const hit = this.ray.intersectObject(this.surface)[0]
    if (!hit) return null
    this.scene.worldToLocal(hit.point)
    const t = frameAtFieldX(this.field, hit.point.x)
    if (t === null) return null
    return { t, p: Math.max(0, Math.min(this.field.prices.length - 1, Math.round((11.5 - hit.point.z) / 23 * (this.field.prices.length - 1)))) }
  }

  destroy() {
    cancelAnimationFrame(this.frame)
    this.observer.disconnect()
    this.controls.dispose()
    this.clear(this.group)
    this.clear(this.marker)
    this.labels.forEach(l => l.node.remove())
    this.sampleLabel.node.remove()
    this.axisLeaders.remove()
    const c = this.renderer.domElement
    c.removeEventListener('pointerdown', this.pointerDown)
    c.removeEventListener('pointermove', this.pointerMove)
    c.removeEventListener('pointerup', this.pointerUp)
    c.removeEventListener('pointerleave', this.pointerLeave)
    c.removeEventListener('pointercancel', this.pointerCancel)
    c.removeEventListener('wheel', this.wheel)
    c.removeEventListener('keydown', this.keyDown)
    c.removeEventListener('webglcontextlost', this.contextLost)
    c.remove()
    this.active = false
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
