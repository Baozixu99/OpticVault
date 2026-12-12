const n=`'use client'
import { useLayoutEffect, useRef } from 'react'

export type SpatialBoidsSwarmProps = {
  theme?: 'light' | 'dark'
  lang?: 'zh' | 'en'
  runState?: 'active' | 'ambient' | 'paused'
  maxDpr?: number
  timeScale?: number
  onTelemetry?: (stats: { fps: number; metric: string }) => void
  onReady?: () => void
  alignment?: number
  cohesion?: number
  separation?: number
  predator?: number
  speed?: number
  trails?: boolean
}
const tau = 2 * Math.PI
const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(v, hi))
const count = 1344
const cell = 0.123,
  side = 36,
  plane = side * side
const offsets = Array.from(
  { length: 27 },
  (_, i) => (i % 3) - 1 + ((Math.floor(i / 3) % 3) - 1) * side + (Math.floor(i / 9) - 1) * plane,
)
const cellAt = (v: number) => clamp(Math.floor(v / cell) + side / 2, 1, side - 2)
const keyAt = (x: number, y: number, z: number) => cellAt(x) + side * cellAt(y) + plane * cellAt(z)
const { sin, cos, sqrt } = Math

// Bounded spatial hash. Each bucket holds a linked list of indices in the
// current time slice. Velocities are committed only after all local solves.
function swarm() {
  const vec = () => new Float32Array(count)
  const x = vec(),
    y = vec(),
    z = vec(),
    u = vec(),
    v = vec(),
    s = vec(),
    ax = vec(),
    ay = vec(),
    az = vec()
  const head = new Int16Array(side ** 3),
    next = new Int16Array(count)
  const history = Array.from({ length: 6 }, () => ({ x: vec(), y: vec(), z: vec() }))
  let seed = 20539,
    time = 0,
    age = 0,
    old = 0
  const noise = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296 - 0.5
  for (let i = 0; i < count; i++) {
    const a = (tau * i) / count,
      band = (i % 3) - 1
    const phase = 2 * a + band * 0.84
    x[i] = 1.13 * cos(a) + noise() * 0.3
    y[i] = 0.233 * sin(phase) + noise() * 0.19
    z[i] = 0.41 * sin(a) + noise() * 0.27 + band * 0.1
    u[i] = -0.53 * sin(a) + noise() * 0.093
    v[i] = 0.21 * cos(phase) + noise() * 0.09
    s[i] = 0.37 * cos(a) + noise() * 0.13
    for (let j = 0; j < history.length; j++) {
      const h = history[j]
      h.x[i] = x[i] - (u[i] * j) / 36
      h.y[i] = y[i] - (v[i] * j) / 36
      h.z[i] = z[i] - (s[i] * j) / 36
    }
  }
  function step(dt: number, p: SpatialBoidsSwarmProps, px: number, py: number, threat: number) {
    const { alignment = 1, cohesion = 0.94, separation = 1.12, predator = 0.53 } = p
    time += dt
    age += dt
    if (age >= 1 / 36) {
      age -= 1 / 36
      old = (old + history.length - 1) % history.length
      history[old].x.set(x)
      history[old].y.set(y)
      history[old].z.set(z)
    }
    head.fill(-1)
    for (let i = 0; i < count; i++) {
      const key = keyAt(x[i], y[i], z[i])
      next[i] = head[key]
      head[key] = i
    }
    const R = 0.068,
      R2 = R * R
    for (let i = 0; i < count; i++) {
      const a = x[i],
        b = y[i],
        c = z[i],
        key = keyAt(a, b, c)
      let sepX = 0,
        sepY = 0,
        sepZ = 0,
        comX = 0,
        comY = 0,
        comZ = 0,
        flowX = 0,
        flowY = 0,
        flowZ = 0,
        n = 0
      for (let k = 0; k < 27; k++) {
        for (let j = head[key + offsets[k]]; j !== -1; j = next[j]) {
          if (i === j) continue
          const dx = x[j] - a,
            dy = y[j] - b,
            dz = z[j] - c
          const d2 = dx * dx + dy * dy + dz * dz
          if (d2 >= cell * cell) continue
          const weight = 1 - d2 / (cell * cell)
          n += weight
          comX += dx * weight
          comY += dy * weight
          comZ += dz * weight
          flowX += u[j] * weight
          flowY += v[j] * weight
          flowZ += s[j] * weight
          if (d2 < R2) {
            const gain = (1 - d2 / R2) / (sqrt(d2) + 0.00001)
            sepX -= dx * gain
            sepY -= dy * gain
            sepZ -= dz * gain
          }
        }
      }
      // At high local density, turn down attraction without weakening
      // collision avoidance. This prevents the collection of compact knots.
      const A = (5.1 * alignment) / (n + 0.2),
        C = (19 * cohesion) / ((n + 0.2) * (1 + 0.14 * n)),
        S = 1.95 * separation
      // A circulating current around an elliptical tube. The restoring
      // force is radial only, so no bird is tied to a prescribed phase.
      const nx = a / 1.09,
        nz = c / 0.42
      const rho = sqrt(nx * nx + nz * nz + 1e-4)
      const radial = 1 - rho
      const currentX = (-0.58 * nz) / rho
      const currentZ = (0.223 * nx) / rho
      const wave = 3.12 * a + 2.6 * c + time * 0.87
      const swell = 1.62 * a - 2 * c - time * 0.72
      const elevation = 0.208 * sin(wave) + 0.077 * sin(swell)
      const lift =
        0.208 * cos(wave) * (3.12 * u[i] + 2.6 * s[i] + 0.87) +
        0.077 * cos(swell) * (1.62 * u[i] - 2 * s[i] - 0.72)
      const edge = (d: number, r: number) => Math.sign(d) * Math.max(0, Math.abs(d) - r) ** 2
      let fx =
        S * sepX +
        C * comX +
        A * (flowX - n * u[i]) +
        4.7 * (currentX - u[i]) +
        (3.1 * radial * nx) / rho -
        0.29 * a -
        52 * edge(a, 1.11)
      let fy =
        S * sepY +
        C * comY +
        A * (flowY - n * v[i]) +
        4.7 * (lift - v[i]) +
        14 * (elevation - b) -
        110 * edge(b, 0.32)
      let fz =
        S * sepZ +
        C * comZ +
        A * (flowZ - n * s[i]) +
        4.7 * (currentZ - s[i]) +
        (3.2 * radial * nz) / rho -
        0.29 * c -
        65 * edge(c, 0.52)
      if (threat > 0) {
        // Intersect the cursor ray with the central z plane. Add a tangential
        // escape impulse to the radial response to split and reunite the school.
        const dx = a - px,
          dy = b - py,
          dz = c
        const d = sqrt(dx * dx + dy * dy + dz * dz) + 0.0001
        const impulse = (threat * 21 * Math.max(0, 1 - (d / predator) ** 2) ** 2) / d
        fx += impulse * (dx - 0.4 * dy)
        fy += impulse * (1.2 * dy + 0.4 * dx)
        fz += impulse * dz
      }
      ax[i] = fx
      ay[i] = fy
      az[i] = fz
    }
    for (let i = 0; i < count; i++) {
      const dx = u[i] + dt * ax[i],
        dy = v[i] + dt * ay[i],
        dz = s[i] + dt * az[i]
      const speed = sqrt(dx * dx + dy * dy + dz * dz) + 1e-6
      const cruise = 0.42 + 0.09 * sin(i * 11.42 + time * 0.7)
      const k = clamp(speed + (cruise - speed) * Math.min(1, 1.1 * dt), 0.2, 0.77 + threat * 0.23) / speed
      u[i] = dx * k
      v[i] = dy * k
      s[i] = dz * k
      x[i] += dt * u[i]
      y[i] += dt * v[i]
      z[i] += dt * s[i]
    }
  }
  return { x, y, z, u, v, s, step, history, trail: (j: number) => history[(old + j) % history.length] }
}
export default function SpatialBoidsSwarm(props: SpatialBoidsSwarmProps = {}) {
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
    const flock = swarm()
    const { x, y, z, u, v, s } = flock
    let threat = 0,
      px = 0,
      py = 0
    const swatches = [
      ['#0b71da', '#4d42df', '#9a27d6', '#0a9896', '#dc3475', '#1952c6'],
      ['#5cdeff', '#8c9aff', '#e49fff', '#2bffcd', '#ff6596', '#498dff'],
    ]
    function draw(dt: number, p: SpatialBoidsSwarmProps) {
      const dark = p.theme === 'dark',
        colors = swatches[dark ? 1 : 0]
      const scale = Math.min(w / 3.06, h / 1.09),
        cx = w / 2,
        cy = h / 2
      const active = pointer.inside && (p.runState ?? 'active') === 'active'
      if (active) {
        px = (pointer.x - cx) / scale
        py = (pointer.y - cy) / scale
      }
      threat += ((active ? 1 : 0) - threat) * (1 - Math.exp(-13 * dt))
      const duration = dt * (p.speed ?? 1),
        n = Math.ceil(duration * 36)
      for (let k = 0; k < n; k++) flock.step(duration / n, p, px, py, threat)
      const broad = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * 0.48)
      broad.addColorStop(0, dark ? '#124ec539' : '#72d9ff28')
      broad.addColorStop(1, '#529aff00')
      ctx.fillStyle = broad
      ctx.fillRect(0, 0, w, h)
      // Keep the depth-sorted wings on source-over in both themes. Even dense
      // groups retain their individual colors on a dark background.
      // Batch by quantized depth, hue and wing face. Projecting the derivative
      // of x/(f-z) preserves velocity direction as birds approach the camera.
      const f = 3.1
      const groups = Array.from({ length: 30 }, () => ({
        quills: new Path2D(),
        wing: new Path2D(),
        tip: new Path2D(),
      }))
      const pathA = flock.trail(2),
        pathB = flock.trail(5)
      for (let i = 0; i < count; i++) {
        const k = (scale * f) / (f - z[i]),
          sx = cx + x[i] * k,
          sy = cy + y[i] * k
        const depth = Math.floor(clamp((z[i] + 0.63) * 3.95, 0, 4))
        const hue = i % 12 < 9 ? i % 3 : 3 + (i % 3)
        const g = groups[depth * 6 + hue]
        const dx = u[i] + (x[i] * s[i]) / (f - z[i]),
          dy = v[i] + (y[i] * s[i]) / (f - z[i])
        const length = sqrt(dx * dx + dy * dy) + 1e-5
        const size = clamp(scale * 0.021, 2.3, 9) * (k / scale) ** 1.6 * (0.64 + 0.76 * length)
        const rx = (size * dx) / length,
          ry = (size * dy) / length
        g.wing.moveTo(sx + rx, sy + ry)
        g.wing.lineTo(sx - rx * 0.7 + ry * 0.62, sy - ry * 0.7 - rx * 0.62)
        g.wing.lineTo(sx - rx * 0.22, sy - ry * 0.22)
        g.wing.closePath()
        g.tip.moveTo(sx + rx, sy + ry)
        g.tip.lineTo(sx - rx * 0.22, sy - ry * 0.22)
        g.tip.lineTo(sx - rx * 0.7 - ry * 0.62, sy - ry * 0.7 + rx * 0.62)
        g.tip.closePath()
        if (p.trails ?? true) {
          const a = (scale * f) / (f - pathA.z[i]),
            b = (scale * f) / (f - pathB.z[i])
          g.quills.moveTo(sx, sy)
          g.quills.quadraticCurveTo(
            cx + pathA.x[i] * a,
            cy + pathA.y[i] * a,
            cx + pathB.x[i] * b,
            cy + pathB.y[i] * b,
          )
        }
      }
      ctx.lineWidth = clamp(scale * 0.0027, 0.55, 1.4)
      for (let i = 0; i < groups.length; i++) {
        const g = groups[i],
          a = 0.26 + Math.floor(i / 6) * 0.17
        ctx.fillStyle = ctx.strokeStyle = colors[i % 6]
        ctx.globalAlpha = a * 0.43
        ctx.stroke(g.quills)
        ctx.globalAlpha = a
        ctx.fill(g.wing)
        ctx.globalAlpha = a * 0.69
        ctx.fillStyle = colors[(i + (i % 6 === 2 ? 2 : 1)) % 6]
        ctx.fill(g.tip)
      }
      if (threat > 0.01) {
        const r = (p.predator ?? 0.53) * scale
        ctx.translate(cx + px * scale, cy + py * scale)
        ctx.globalAlpha = threat * 0.68
        ctx.strokeStyle = dark ? '#fa835c' : '#e64f24'
        ctx.lineWidth = 1
        ctx.setLineDash([3, 5])
        ctx.beginPath()
        ctx.arc(0, 0, r, 0, tau)
        ctx.stroke()
        ctx.setLineDash([])
        ctx.beginPath()
        ctx.ellipse(0, 0, r, 0.33 * r, 0.3, 0, tau)
        ctx.moveTo(5, 0)
        ctx.arc(0, 0, 5, 0, tau)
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
          metric: count.toLocaleString('en-US') + ' BIRDS',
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
`;export{n as default};
