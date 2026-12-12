const t=`'use client'
import { useLayoutEffect, useRef } from 'react'

export type KineticPointcloudMorphProps = {
  theme?: 'light' | 'dark'
  lang?: 'zh' | 'en'
  runState?: 'active' | 'ambient' | 'paused'
  maxDpr?: number
  timeScale?: number
  onTelemetry?: (stats: { fps: number; metric: string }) => void
  onReady?: () => void
  interval?: number
  swirl?: number
  spring?: number
  radius?: number
  size?: number
  hue?: number
  cycle?: boolean
  data?: string[]
  action?: number
}
const tau = 2 * Math.PI
const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(v, hi))
const count = 5600
const defaults = ['OPTIC', 'PHYSICS', 'EMBODIED', '60 FPS']
const vec = () => new Float32Array(count)

// Sample the alpha silhouette of real font outlines on a jittered hexagonal
// lattice. Normalize by ink bounds, including descenders and ideographs.
type Glyph = { x: Float32Array; y: Float32Array; ratio: number; pitch: number }
function typeset(text: string): Glyph {
  const layer = document.createElement('canvas')
  const c = layer.getContext('2d', { willReadFrequently: true })!
  const font = '900 216px "Arial Black", Arial, "Microsoft YaHei", sans-serif'
  c.font = font
  const m = c.measureText(text)
  const left = m.actualBoundingBoxLeft,
    right = m.actualBoundingBoxRight
  const top = m.actualBoundingBoxAscent,
    bottom = m.actualBoundingBoxDescent
  const width = Math.max(1, Math.ceil(left + right)),
    height = Math.max(1, Math.ceil(top + bottom))
  layer.width = width + 4
  layer.height = height + 4
  c.font = font
  c.fillText(text, left + 2, top + 2)
  const ink = c.getImageData(2, 2, width, height).data
  let area = 0
  for (let i = 3; i < ink.length; i += 4) if (ink[i] > 100) area++
  if (!area && text !== '?') return typeset('?')
  let seed = 4381
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const spacing = Math.sqrt(Math.max(1, area) / count)
  const points: number[] = []
  for (let column = 0; column * spacing < width; column++) {
    for (let row = 0; row * spacing * 0.86 < height; row++) {
      const x = (column + 0.5 + 0.73 * (random() - 0.5)) * spacing
      const y = (row + 0.25 + 0.5 * (column % 2) + 0.71 * (random() - 0.5)) * spacing * 0.86
      if (x < width && y >= 0 && y < height && ink[4 * (Math.floor(y) * width + Math.floor(x)) + 3] > 100)
        points.push(x, y)
    }
  }
  const x = vec(),
    y = vec()
  for (let i = 0; i < count; i++) {
    const k = 2 * Math.floor(((i + random()) * points.length) / (2 * count))
    x[i] = ((points[k] ?? 0) - width * 0.5) / width
    y[i] = ((points[k + 1] ?? 0) - height * 0.5) / width
  }
  return { x, y, ratio: width / height, pitch: spacing / width }
}

function hash(i: number, j: number) {
  let v = Math.imul(i, 374761393) + Math.imul(j, 668265263)
  v = Math.imul(v ^ (v >>> 13), 1274126177)
  return ((v ^ (v >>> 16)) >>> 0) / 4294967296
}
// Differentiate the cubic interpolation of lattice noise analytically.
// The rotated gradient (dPsi/dy, -dPsi/dx) has zero divergence.
function curl(x: number, y: number) {
  const i = Math.floor(x),
    j = Math.floor(y)
  const u = x - i,
    v = y - j,
    s = u * u * (3 - 2 * u),
    t = v * v * (3 - 2 * v)
  const a = hash(i, j),
    b = hash(i + 1, j),
    c = hash(i, j + 1),
    d = hash(i + 1, j + 1)
  const cross = a + d - b - c
  return { x: 6 * v * (1 - v) * (c - a + cross * s), y: -6 * u * (1 - u) * (b - a + cross * t) }
}
export default function KineticPointcloudMorph(props: KineticPointcloudMorphProps = {}) {
  const element = useRef<HTMLCanvasElement>(null)
  const current = useRef(props)
  const wake = useRef(() => {})
  useLayoutEffect(() => {
    current.current = props
    wake.current()
  })
  useLayoutEffect(() => {
    const canvas = element.current!
    const ctx = canvas.getContext('2d')!
    let w = 0,
      h = 0,
      dpr = 1,
      request = 0,
      previous = 0,
      due = 0,
      sample = 0,
      frames = 0,
      ready = false
    const pointer = { x: -1e4, y: -1e4, inside: false }
    const input = new AbortController()
    const opts = { signal: input.signal }
    function locate(e: PointerEvent) {
      const rect = canvas.getBoundingClientRect()
      pointer.x = ((e.clientX - rect.left) * w) / Math.max(1, rect.width)
      pointer.y = ((e.clientY - rect.top) * h) / Math.max(1, rect.height)
      pointer.inside = true
    }
    function leave() {
      pointer.inside = false
    }
    canvas.addEventListener('pointermove', locate, opts)
    canvas.addEventListener('pointerdown', locate, opts)
    canvas.addEventListener('pointerleave', leave, opts)
    canvas.addEventListener('pointercancel', leave, opts)
    const x = vec(),
      y = vec(),
      vx = vec(),
      vy = vec()
    const cache = new Map<string, Glyph>()
    let words: string[] = [],
      index = 0,
      time = 0,
      age = 0,
      signature = '',
      lastAction = current.current.action ?? 0
    let glyph: Glyph,
      span = 0,
      hover = 0,
      px = 0,
      py = 0
    function draw(dt: number, p: KineticPointcloudMorphProps) {
      const {
        interval = 3.6,
        swirl = 1,
        spring = 1,
        radius = 0.094,
        size = 1,
        hue = 184,
        cycle = true,
        action = 0,
      } = p
      const dark = p.theme === 'dark'
      const source = p.data?.length ? p.data : defaults
      const stamp = JSON.stringify(source)
      const first = !glyph
      age += dt
      time += dt
      const edited = signature !== stamp
      const change = edited || lastAction !== action || (cycle && age >= interval)
      if (change) {
        if (edited) {
          signature = stamp
          index = 0
          cache.clear()
          words = source
            .filter((v) => typeof v === 'string' && v.trim().length > 0)
            .slice(0, 12)
            .map((v) => Array.from(v).slice(0, 24).join(''))
          if (words.length === 0) words = defaults
        } else index = (index + 1) % words.length
        const text = words[index]
        if (!cache.has(text)) cache.set(text, typeset(text))
        glyph = cache.get(text)!
        age = 0
        lastAction = action
      }
      // State is stored as fractions of the viewport width to preserve the
      // particle velocities during a responsive resize.
      span = Math.min(0.825, (0.47 * glyph.ratio * h) / w)
      const active = pointer.inside && (p.runState ?? 'active') === 'active'
      if (active) {
        px = pointer.x / w - 0.5
        py = (pointer.y - h * 0.5) / w
      }
      hover += ((active ? 1 : 0) - hover) * (1 - Math.exp(-17 * dt))
      const steps = Math.ceil(dt * 95),
        ds = steps ? dt / steps : 0
      const stiffness = 156 * spring,
        friction = Math.exp(-17 * Math.sqrt(spring) * ds)
      const groups = Array.from({ length: 24 }, () => ({ dots: new Path2D(), trails: new Path2D() }))
      const cx = w * 0.5,
        cy = h * 0.5
      const spacing = clamp(glyph.pitch * w * span, 0.92, 6) * size
      for (let i = 0; i < count; i++) {
        const tx = glyph.x[i] * span,
          ty = glyph.y[i] * span
        if (first) {
          x[i] = tx
          y[i] = ty
        }
        if (change && !first) {
          const a = curl(x[i] * 8 + time, y[i] * 8 + 0.38 * time)
          const b = curl(x[i] * 22 - time, y[i] * 22 + 2.76 * time)
          const radial = hash(i, 19) - 0.5
          vx[i] += swirl * (3.1 * a.x + 1.1 * b.x + 0.75 * radial + 1.95 * x[i])
          vy[i] += swirl * (3.1 * a.y + 1.1 * b.y + 0.69 * (hash(i, 31) - 0.5) + 1.95 * y[i])
        }
        let gx = tx,
          gy = ty
        if (hover > 0.001) {
          const dx = tx - px,
            dy = ty - py
          const d = Math.sqrt(dx * dx + dy * dy) + 1e-7
          if (d < radius * 1.58) {
            // Displace target coordinates radially, with a tangential slip at the rim.
            const t = 1 - d / (radius * 1.58)
            const k = (hover * radius * t * (1 + 0.52 * (1 - t))) / d
            gx += k * (dx - 0.31 * dy)
            gy += k * (dy + 0.31 * dx)
          }
        }
        const ox = x[i],
          oy = y[i]
        for (let step = 0; step < steps; step++) {
          vx[i] = (vx[i] + (gx - x[i]) * stiffness * ds) * friction
          vy[i] = (vy[i] + (gy - y[i]) * stiffness * ds) * friction
          x[i] += ds * vx[i]
          y[i] += ds * vy[i]
        }
        const u = x[i],
          v = y[i]
        const glint = Math.sin(i * 7.324 + time * 2.96)
        const side = spacing * (0.74 + 0.219 * glint + 0.15 * hash(i, 51))
        const dx = cx + u * w,
          dy = cy + v * w
        const tone =
          0.52 +
          glyph.x[i] * 0.74 +
          glyph.y[i] * glyph.ratio * 0.094 +
          0.063 * Math.sin(time * 1.25 + 15 * u) +
          0.108 * (hash(i, 89) - 0.5)
        const bucket = groups[Math.floor(clamp(tone * 24, 0, 23))]
        bucket.dots.rect(dx - side * 0.5, dy - side * 0.5, side, side)
        if (vx[i] * vx[i] + vy[i] * vy[i] > 0.004) {
          bucket.trails.moveTo(cx + ox * w, cy + oy * w)
          bucket.trails.lineTo(dx, dy)
        }
      }
      const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * 0.51)
      halo.addColorStop(0, dark ? '#3534fa4c' : '#75cbff2f')
      halo.addColorStop(1, '#8feaff00')
      ctx.fillStyle = halo
      ctx.fillRect(0, 0, w, h)
      ctx.save()
      if (dark) ctx.globalCompositeOperation = 'lighter'
      for (let j = 0; j < groups.length; j++) {
        const angle = hue + 6 * j + 7 * Math.sin(time * 0.63)
        ctx.fillStyle = ctx.strokeStyle = 'hsl(' + angle + ' 97% ' + (dark ? 65 : 40) + '%)'
        ctx.lineWidth = Math.max(0.55, spacing * 0.36)
        ctx.globalAlpha = 0.3
        ctx.stroke(groups[j].trails)
        ctx.globalAlpha = 0.91
        ctx.fill(groups[j].dots)
      }
      ctx.restore()
      // A small index and baseline show the current word and time to the next change.
      const bottom = cy + Math.min(h * 0.31, h * 0.235 + 16)
      const len = clamp(w * 0.012, 4, 14)
      ctx.strokeStyle = dark ? '#afe2ff75' : '#204e9d69'
      ctx.lineWidth = 0.8
      ctx.beginPath()
      for (const sign of [-1, 1]) {
        for (let i = -9; i <= 9; i++) {
          const x = cx + w * 0.453 * sign,
            y = cy + i * 0.027 * h
          ctx.moveTo(x, y)
          ctx.lineTo(x - sign * (i % 3 === 0 ? 6 : 3), y)
        }
      }
      ctx.stroke()
      for (let i = 0; i < words.length; i++) {
        const x = cx + (i - words.length * 0.5) * (len + 4) + 2
        ctx.fillStyle = dark ? '#829eff70' : '#3567b348'
        ctx.fillRect(x, bottom, len, 2)
        if (i === index) {
          ctx.fillStyle = dark ? '#70ffff' : '#2949b8'
          ctx.fillRect(x, bottom, len * (cycle ? clamp(age / interval, 0.15, 1) : 1), 2)
        }
      }
      if (hover > 0.006) {
        ctx.strokeStyle = dark ? '#83eaff' : '#3064ab'
        ctx.globalAlpha = hover * 0.72
        ctx.setLineDash([2, 5])
        ctx.lineDashOffset = -time * 16
        ctx.beginPath()
        ctx.arc(cx + px * w, cy + py * w, radius * w * 0.82, 0, tau)
        ctx.stroke()
      }
    }
    function paint(dt: number) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      ctx.save()
      draw(dt, current.current)
      ctx.restore()
      if (!ready) {
        ready = true
        current.current.onReady?.()
      }
    }
    function frame(now: number) {
      request = 0
      const p = current.current
      if (p.runState === 'paused') return
      request = requestAnimationFrame(frame)
      const ambient = p.runState === 'ambient'
      if (ambient && now + 0.6 < due) return
      due = ambient ? Math.max(now + 1, due + 1000 / 30) : now
      const dt = previous ? clamp((now - previous) / 1000, 0, 0.06) * clamp(p.timeScale ?? 1, 0, 3) : 0
      previous = now
      paint(dt)
      frames++
      if (now - sample >= 500) {
        p.onTelemetry?.({
          fps: Math.round((1000 * frames) / (now - sample)),
          metric: count.toLocaleString('en-US') + ' PTS',
        })
        frames = 0
        sample = now
      }
    }
    function sync() {
      const p = current.current
      const nextW = Math.max(1, canvas.clientWidth),
        nextH = Math.max(1, canvas.clientHeight)
      const cap = p.runState === 'ambient' ? 1.25 : 2
      const ratio = Math.min(window.devicePixelRatio || 1, cap, Math.max(0.5, p.maxDpr ?? cap))
      const changed = w !== nextW || h !== nextH || ratio !== dpr
      if (changed) {
        w = nextW
        h = nextH
        dpr = ratio
        canvas.width = Math.max(1, Math.round(w * dpr))
        canvas.height = Math.max(1, Math.round(h * dpr))
      }
      if (p.runState === 'paused') {
        cancelAnimationFrame(request)
        previous = request = due = 0
      } else if (!request) {
        sample = performance.now()
        frames = 0
        request = requestAnimationFrame(frame)
      }
      if (changed || p.runState === 'paused') paint(0)
    }
    wake.current = sync
    const observer = new ResizeObserver(sync)
    observer.observe(canvas)
    sync()
    return () => {
      observer.disconnect()
      input.abort()
      cancelAnimationFrame(request)
      wake.current = () => {}
    }
  }, [])
  return (
    <canvas
      ref={element}
      style={{
        display: 'block',
        width: '100%',
        height: '100%',
        touchAction: 'pan-y',
        background:
          props.theme === 'dark' ? 'var(--optic-surface, #0c1424)' : 'var(--optic-surface, #f6faff)',
      }}
    />
  )
}
`;export{t as default};
