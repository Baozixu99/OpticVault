'use client'
import { useLayoutEffect, useRef } from 'react'

export type VoronoiCrystalShatterProps = {
  theme?: 'light' | 'dark'
  lang?: 'zh' | 'en'
  runState?: 'active' | 'ambient' | 'paused'
  maxDpr?: number
  timeScale?: number
  onTelemetry?: (stats: { fps: number; metric: string }) => void
  onReady?: () => void
  pieces?: number
  energy?: number
  returnForce?: number
  hue?: number
  cycle?: number
  automatic?: boolean
}
const tau = 2 * Math.PI
const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(v, hi))
type Point = { x: number; y: number }
const { cos, sin, sqrt } = Math
const polar = (radius: number, a: number): Point => ({ x: radius * cos(a), y: radius * sin(a) })
const segments = 12
const corner = (i: number) => polar(1, (tau * (i + 0.5)) / segments)
const girdle = Array.from({ length: segments }, (_, i) => corner(i))
function polygon(vertices: Point[]) {
  const path = new Path2D()
  for (const v of vertices) path.lineTo(v.x, v.y)
  path.closePath()
  return path
}

// A Voronoi cell is the intersection of the gem and every nearer half-plane.
// Interpolate on crossings to keep shared edges coincident.
function cell(site: Point, sites: Point[]) {
  let poly = girdle
  for (const b of sites) {
    if (b === site) continue
    const nx = b.x - site.x,
      ny = b.y - site.y
    const mid = 0.5 * (nx * (b.x + site.x) + ny * (b.y + site.y))
    const clipped: Point[] = []
    let p = poly[poly.length - 1]
    let a = p.x * nx + p.y * ny - mid
    for (const q of poly) {
      const d = q.x * nx + q.y * ny - mid
      if (a < 0 !== d < 0) {
        const t = a / (a - d)
        clipped.push({ x: p.x + t * (q.x - p.x), y: p.y + t * (q.y - p.y) })
      }
      if (d <= 0) clipped.push(q)
      a = d
      p = q
    }
    poly = clipped
  }
  return poly
}

function fracture(impact: Point, n: number, energy: number) {
  const length = Math.hypot(impact.x, impact.y)
  const m = Math.min(1, 0.83 / Math.max(0.0001, length))
  const rnd = Math.random
  // Fine grains near the contact and wider cells near the opposite edge.
  const sites = Array.from({ length: n }, (_, i) => {
    const v = polar(0.956 * sqrt(rnd()), i * 2.39996323 + 0.51 * rnd())
    const k = i % 3 === 0 ? 1 : 0.06 + 0.94 * rnd()
    return { x: v.x * k + impact.x * m * (1 - k), y: v.y * k + impact.y * m * (1 - k) }
  })
  return sites.map((site) => {
    const vertices = cell(site, sites)
    let a = 0,
      x = 0,
      y = 0,
      nx = 0,
      ny = 0,
      longest = 0
    let last = vertices[vertices.length - 1]
    for (const v of vertices) {
      const cross = last.x * v.y - last.y * v.x
      a += cross
      x += (last.x + v.x) * cross
      y += (last.y + v.y) * cross
      const dx = v.x - last.x,
        dy = v.y - last.y,
        d = Math.hypot(dx, dy)
      if (d > longest) {
        longest = d
        nx = dy / d
        ny = -dx / d
      }
      last = v
    }
    x /= 3 * a
    y /= 3 * a
    const angle = Math.atan2(y - impact.y, x - impact.x) + 0.33 * (rnd() - 0.5)
    const speed = (energy * (1.5 + 2.1 * rnd())) / (1 + 0.75 * sqrt(a))
    return {
      x,
      y,
      nx,
      ny,
      shape: polygon(vertices),
      dx: 0,
      dy: 0,
      angle: 0,
      vx: speed * cos(angle),
      vy: speed * sin(angle),
      spin: (rnd() - 0.5) * 13 * energy,
    }
  })
}
type Shard = ReturnType<typeof fracture>[number]
function advance(s: Shard, dt: number, reversing: boolean, gain: number) {
  if (reversing) {
    // A damped Duffing oscillator catches distant fragments more strongly.
    const k = gain * (38 + 26 * (s.dx * s.dx + s.dy * s.dy))
    s.vx -= dt * k * s.dx
    s.vy -= dt * k * s.dy
    s.spin -= dt * gain * (43 + 5 * s.angle * s.angle) * s.angle
  }
  const drag = Math.exp(-(reversing ? 11.6 * sqrt(gain) : 3.48) * dt)
  s.vx *= drag
  s.vy *= drag
  s.spin *= drag
  s.dx += s.vx * dt
  s.dy += s.vy * dt
  s.angle += s.spin * dt
}
function brilliant(c: CanvasRenderingContext2D, dark: boolean, hue: number, outline: Path2D) {
  const spectral = (a: number, l: number) =>
    'hsl(' + (hue + a) + ' 97% ' + clamp(l + (dark ? 5 : 0), 16, 99) + '%)'
  const cut = (a: Point, b: Point, d: Point, l: number, shift: number) => {
    const path = polygon([a, b, d])
    const g = c.createLinearGradient(a.x, a.y, b.x, b.y)
    g.addColorStop(0, spectral(shift, l))
    g.addColorStop(0.73, spectral(shift - 32, 90 - l * 0.6))
    g.addColorStop(1, spectral(shift + 7, 0.53 * l + 43))
    c.fillStyle = g
    c.fill(path)
    c.lineWidth = 0.004
    c.strokeStyle = '#ffffff83'
    c.stroke(path)
  }
  c.fillStyle = spectral(0, 18)
  c.fill(outline)
  const center = { x: -0.045, y: -0.022 }
  for (let i = 0; i < segments; i++) {
    const a = (tau * i) / segments,
      b = (tau * (i + 1)) / segments
    const x = corner(i),
      y = corner(i + 1)
    const r = polar(0.744, a),
      s = polar(0.744, b)
    const p = polar(0.455, a),
      q = polar(0.455, b)
    const star = polar(0.315, (a + b) / 2)
    const shift = 36 * sin(2 * a + 0.6) + 15 * cos(a)
    const brightness = 49 + 21 * sin(3 * a + 1) + 23 * cos(5 * a)
    cut(s, x, y, brightness, shift)
    cut(x, s, r, 86 - brightness * 0.74, shift - 5)
    cut(q, r, s, brightness + 1, shift + 13)
    cut(r, q, p, 95 - brightness * 0.89, shift - 12)
    cut(star, p, q, brightness * 0.86, shift)
    cut(p, star, center, 107 - brightness, shift + 4)
    cut(center, star, q, brightness, shift - 16)
  }
  c.save()
  c.clip(outline)
  const glare = c.createLinearGradient(-0.8, -1, 0.15, 0.33)
  for (const [x, a] of [
    [0, 0.02],
    [0.33, 0.05],
    [0.38, 0.52],
    [0.39, 0.02],
    [0.51, 0.36],
    [0.52, 0.035],
    [1, 0],
  ]) {
    glare.addColorStop(x, 'rgba(245,255,255,' + a + ')')
  }
  c.fillStyle = glare
  c.fillRect(-1, -1, 2, 2)
  c.restore()
  c.lineWidth = 0.014
  c.strokeStyle = dark ? '#86eeff' : spectral(7, 30)
  c.stroke(outline)
  c.strokeStyle = '#ecffffd2'
  c.lineWidth = 0.005
  c.stroke(outline)
}
export default function VoronoiCrystalShatter(props: VoronoiCrystalShatterProps = {}) {
  const element = useRef<HTMLCanvasElement>(null)
  const current = useRef(props)
  const wake = useRef(() => {})
  useLayoutEffect(() => {
    current.current = props
    wake.current()
  })
  useLayoutEffect(() => {
    // Path2D is only available after the browser has mounted the canvas.
    const outline = polygon(girdle)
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
    const texture = document.createElement('canvas')
    let cached = '',
      shards: Shard[] = [],
      time = 0,
      age = Infinity,
      idle = 1.4
    let source = { x: 0, y: 0 },
      dust: { x: number; y: number; speed: number }[] = []
    const radius = () => Math.min(w * 0.345, h * 0.31)
    function strike(x: number, y: number, p: VoronoiCrystalShatterProps) {
      source = { x, y }
      age = 0
      idle = 0
      shards = fracture(source, Math.round(clamp(p.pieces ?? 62, 10, 128)), p.energy ?? 1)
      dust = Array.from({ length: 176 }, () => {
        const angle = Math.random() * tau
        return { x: cos(angle), y: sin(angle), speed: (p.energy ?? 1) * (0.9 + Math.random() * 4.2) }
      })
    }
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        if (!e.isPrimary || e.button !== 0 || current.current.runState === 'paused') return
        strike((pointer.x - w * 0.5) / radius(), (pointer.y - h * 0.5) / radius(), current.current)
      },
      opts,
    )
    function draw(dt: number, p: VoronoiCrystalShatterProps) {
      const dark = p.theme === 'dark',
        r = radius()
      const { hue = 224, returnForce = 1, cycle = 4.8, automatic = true } = p
      const px = Math.ceil(Math.max(64, 2.08 * r * dpr))
      const key = [hue, dark, px].join()
      if (key !== cached) {
        texture.width = texture.height = px
        const c = texture.getContext('2d')!
        c.translate(px / 2, px / 2)
        c.scale(px / 2.08, px / 2.08)
        brilliant(c, dark, hue, outline)
        cached = key
      }
      time += dt
      idle += dt
      if (automatic && idle > cycle && dt > 0) strike(0.27 * cos(time * 3), 0.31 * sin(time * 2), p)
      const delay = 0.84
      if (shards.length) {
        const steps = Math.ceil(dt * 120)
        for (let k = 0; k < steps; k++) {
          age += dt / steps
          for (const s of shards) advance(s, dt / steps, age >= delay, returnForce)
        }
        if (age > delay + 1.55 / sqrt(returnForce)) shards = []
      }
      const scatter = shards.length ? clamp(age * 10) * clamp(1 - (age - delay) * sqrt(returnForce)) : 0
      ctx.translate(w / 2, h / 2)
      ctx.scale(r, r)
      const bloom = ctx.createRadialGradient(0, 0, 0.55, 0, 0, 1.83)
      bloom.addColorStop(0, 'hsla(' + hue + ' 99% 68% / ' + (dark ? 0.42 : 0.25) + ')')
      bloom.addColorStop(1, 'hsla(' + hue + ' 96% 56% / 0)')
      ctx.fillStyle = bloom
      ctx.fillRect(-2, -2, 4, 4)
      ctx.lineWidth = 0.75 / r
      ctx.strokeStyle = dark ? '#93d7ff6a' : '#2b5db350'
      ctx.beginPath()
      for (let i = 0; i < 96; i++) {
        const a = (i * tau) / 96,
          dx = cos(a),
          dy = sin(a),
          l = i % 12 === 0 ? 1.19 : i % 4 === 0 ? 1.14 : 1.1
        ctx.moveTo(1.072 * dx, 1.072 * dy)
        ctx.lineTo(l * dx, l * dy)
      }
      ctx.stroke()
      const lx = cos(time * 1.87),
        ly = sin(time * 1.87)
      if (!shards.length) {
        ctx.drawImage(texture, -1.04, -1.04, 2.08, 2.08)
      } else {
        for (const s of shards) {
          ctx.save()
          ctx.translate(s.x + s.dx, s.y + s.dy)
          ctx.rotate(s.angle)
          ctx.translate(-s.x, -s.y)
          ctx.clip(s.shape)
          ctx.drawImage(texture, -1.04, -1.04, 2.08, 2.08)
          const ca = cos(s.angle),
            sa = sin(s.angle)
          const dot = (ca * s.nx - sa * s.ny) * lx + (sa * s.nx + ca * s.ny) * ly
          ctx.fillStyle = dot > 0 ? '#feffff' : '#151052'
          ctx.globalAlpha = scatter * (dot > 0 ? 0.03 + 0.83 * dot ** 16 : 0.46 * dot * dot)
          ctx.fill(s.shape)
          ctx.globalAlpha = scatter * 0.9
          ctx.strokeStyle = dark ? '#c3ffff' : '#f2ffff'
          ctx.lineWidth = 1.7 / r
          ctx.stroke(s.shape)
          ctx.restore()
        }
      }
      // Two moving star glints and a narrow reflected strip over the polished table.
      if (scatter < 1) {
        ctx.save()
        ctx.globalAlpha = 1 - scatter
        ctx.save()
        ctx.clip(outline)
        ctx.rotate(-0.66)
        const u = 1.27 * sin(time * 1.6)
        const shine = ctx.createLinearGradient(0, u - 0.19, 0, u + 0.19)
        shine.addColorStop(0, '#ffffff00')
        shine.addColorStop(0.6, '#ffffff7e')
        shine.addColorStop(0.67, '#ffffffb5')
        shine.addColorStop(1, '#ffffff00')
        ctx.fillStyle = shine
        ctx.fillRect(-1.1, -1.1, 2.2, 2.2)
        ctx.restore()
        for (let i = 0; i < 2; i++) {
          const a = corner(i === 0 ? 7 : 1)
          ctx.save()
          ctx.translate(a.x, a.y)
          ctx.rotate(time * 0.2)
          ctx.scale(0.83 + 0.27 * cos(time * 3 + i * 3), 1)
          const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.26)
          glow.addColorStop(0, '#ffffff')
          glow.addColorStop(1, '#95ffff00')
          ctx.fillStyle = glow
          ctx.fillRect(-0.28, -0.28, 0.56, 0.56)
          ctx.fillStyle = '#ffffff'
          ctx.fill(polygon(Array.from({ length: 8 }, (_, k) => polar(k % 2 ? 0.031 : 0.26, (k * tau) / 8))))
          ctx.restore()
        }
        ctx.restore()
      }
      if (age < 1.5) {
        if (dark) ctx.globalCompositeOperation = 'lighter'
        ctx.translate(source.x, source.y)
        ctx.globalAlpha = clamp(1 - 2.4 * age)
        ctx.lineWidth = 0.017
        ctx.strokeStyle = dark ? '#96feff' : '#3d5df3'
        ctx.beginPath()
        ctx.arc(0, 0, age * 4, 0, tau)
        ctx.stroke()
        ctx.globalAlpha = 0.94 * clamp(1 - age / 1.5)
        ctx.fillStyle = dark ? '#9cffff' : '#4230cc'
        for (const v of dust) {
          const dist = v.speed * (1 - Math.exp(-age * 2.8)) * 0.5
          const size = 0.003 + 0.0026 * v.speed
          ctx.fillRect(v.x * dist, v.y * dist + 0.17 * age * age, size, size)
        }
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
          metric: shards.length ? shards.length + ' CELLS' : segments * 7 + ' FACETS',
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
