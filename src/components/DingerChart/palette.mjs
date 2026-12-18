const clamp = (value, low, high) => Math.max(low, Math.min(high, value))

function rgb (hex) {
  return [1, 3, 5].map(offset => parseInt(hex.slice(offset, offset + 2), 16) / 255)
}

function hue (hex) {
  const [r, g, b] = rgb(hex)
  const max = Math.max(r, g, b); const min = Math.min(r, g, b); const d = max - min
  if (d < 0.02) return null
  return ((max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4) / 6 + 1) % 1
}

function hsl (h, s, l) {
  const channel = n => {
    const k = (n + h * 12) % 12
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))
  }
  return '#' + [0, 8, 4].map(n => Math.round(clamp(channel(n), 0, 1) * 255).toString(16).padStart(2, '0')).join('')
}

function luminance (hex) {
  const channels = rgb(hex).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
}

function textColor (h, s, light, backgroundColor = light ? '#ffffff' : '#141414') {
  let l = light ? 0.42 : 0.65
  const background = luminance(backgroundColor)
  for (let i = 0; i < 40; i++) {
    const color = hsl(h, s, l)
    const foreground = luminance(color)
    if ((Math.max(background, foreground) + 0.05) / (Math.min(background, foreground) + 0.05) >= 4.8) return color
    l = clamp(l + (light ? -0.01 : 0.01), 0.05, 0.95)
  }
  return light ? '#273142' : '#d6d9df'
}

export function dingerPalette (primaryColor, light) {
  const accent = /^#[0-9a-f]{6}$/i.test(primaryColor || '') ? primaryColor.toLowerCase() : '#13c2c2'
  const accentHue = hue(accent)
  const neutral = accentHue === null
  const h = accentHue ?? 0.46
  // Warm accents belong to the downward side; cool accents to the upward side.
  // The opposite side stays distinct, including under red and orange themes.
  const warm = h < 0.19 || h > 0.88
  const upHue = warm ? 0.46 : h
  const downHue = warm ? h : 0.015
  const fill = hsl(h, neutral ? 0 : 0.44, light ? 0.95 : 0.16)
  const ink = textColor(h, neutral ? 0 : 0.72, light, fill)
  const upText = textColor(upHue, 0.72, light)
  const downText = textColor(downHue, 0.72, light)
  const path = light ? textColor(h, neutral ? 0 : 0.62, true) : hsl(h, neutral ? 0 : 0.62, 0.81)
  const center = light ? '#98651c' : '#e9bc66'
  const heat = (light ? [0.96, 0.86, 0.71, 0.54, 0.38, 0.25] : [0.12, 0.22, 0.34, 0.47, 0.64, 0.8]).map((l, i) => hsl(h, light ? 0.36 + i * 0.075 : 0.36 + Math.min(i, 4) * 0.09, l))
  return {
    surface: {
      up: hsl(upHue, 0.76, light ? 0.43 : 0.53),
      down: hsl(downHue, 0.76, light ? 0.56 : 0.61),
      neutral: hsl(0.59, 0.18, light ? 0.62 : 0.55)
    },
    heat,
    path,
    center,
    upText,
    downText,
    css: {
      '--dg-active': ink,
      '--dg-fill': fill,
      '--dg-up': upText,
      '--dg-down': downText,
      '--dg-path': path,
      '--dg-center': center,
      '--dg-path-border': hsl(h, 0.33, light ? 0.8 : 0.3),
      '--dg-heatmap': `linear-gradient(90deg, ${heat.join(', ')})`
    }
  }
}
