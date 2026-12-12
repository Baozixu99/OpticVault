const n=`'use client'
import { useLayoutEffect, useRef } from 'react'

export type AerodynamicVerletClothProps = {
  theme?: 'light' | 'dark'
  lang?: 'zh' | 'en'
  runState?: 'active' | 'ambient' | 'paused'
  maxDpr?: number
  timeScale?: number
  onTelemetry?: (stats: { fps: number; metric: string }) => void
  onReady?: () => void
  wind?: number
  turbulence?: number
  damping?: number
  hue?: number
  gloss?: number
  threads?: boolean
}
const tau = 2 * Math.PI
const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(v, hi))
const cols = 45,
  rows = 22,
  nodes = cols * rows
const pitch = 0.565,
  half = (rows - 1) * pitch * 0.5
const { sin, cos, sqrt, exp } = Math

// Improved 3D Perlin noise. The seed fixes the permutation, not the wind:
// material points sample a continuously advected volume.
function windField() {
  const perm = Uint8Array.from({ length: 256 }, (_, i) => i)
  let state = 3921
  for (let i = 255; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    const j = state % (i + 1),
      temp = perm[i]
    perm[i] = perm[j]
    perm[j] = temp
  }
  const fade = (x: number) => x * x * x * (x * (x * 6 - 15) + 10)
  const mix = (a: number, b: number, t: number) => a + t * (b - a)
  function grad(hash: number, x: number, y: number, z: number) {
    const h = hash & 15,
      u = h < 8 ? x : y,
      v = h < 4 ? y : h === 12 || h === 14 ? x : z
    return (h & 1 ? -u : u) + (h & 2 ? -v : v)
  }
  return (a: number, b: number, c: number) => {
    const i = Math.floor(a),
      j = Math.floor(b),
      k = Math.floor(c)
    const x = a - i,
      y = b - j,
      z = c - k,
      u = fade(x),
      v = fade(y),
      w = fade(z)
    const A = perm[i & 255] + j,
      B = perm[(i + 1) & 255] + j
    const AA = perm[A & 255] + k,
      AB = perm[(A + 1) & 255] + k,
      BA = perm[B & 255] + k,
      BB = perm[(B + 1) & 255] + k
    return mix(
      mix(
        mix(grad(perm[AA & 255], x, y, z), grad(perm[BA & 255], x - 1, y, z), u),
        mix(grad(perm[AB & 255], x, y - 1, z), grad(perm[BB & 255], x - 1, y - 1, z), u),
        v,
      ),
      mix(
        mix(grad(perm[(AA + 1) & 255], x, y, z - 1), grad(perm[(BA + 1) & 255], x - 1, y, z - 1), u),
        mix(grad(perm[(AB + 1) & 255], x, y - 1, z - 1), grad(perm[(BB + 1) & 255], x - 1, y - 1, z - 1), u),
        v,
      ),
      w,
    )
  }
}
function loom() {
  const vec = () => new Float32Array(nodes)
  const x = vec(),
    y = vec(),
    z = vec(),
    ox = vec(),
    oy = vec(),
    oz = vec()
  const yAnchor = vec()
  const a: number[] = [],
    b: number[] = [],
    rest: number[] = [],
    hardness: number[] = []
  const link = (i: number, j: number, r: number, k: number) => {
    a.push(i)
    b.push(j)
    rest.push(r)
    hardness.push(k)
  }
  const diag = sqrt(1 + pitch * pitch)
  for (let i = 0; i < nodes; i++) {
    const u = i % cols,
      v = Math.floor(i / cols)
    x[i] = ox[i] = u * 0.935
    y[i] = oy[i] = yAnchor[i] = v * pitch - half
    const t = u * 0.369 + v * 0.11
    z[i] = 1.34 * sin(t) * Math.min(1, u * 0.12)
    oz[i] = 1.34 * sin(t + 0.096) * Math.min(1, u * 0.12)
    if (u) link(i - 1, i, 1, 1)
    if (v) link(i - cols, i, pitch, 1)
    if (u && v) {
      link(i - cols - 1, i, diag, 0.82)
      link(i - cols, i - 1, diag, 0.82)
    }
    // A weak bending resistance stops a compressed weft folding through itself.
    if (u > 1) link(i - 2, i, 2, 0.085)
    if (v > 1) link(i - 2 * cols, i, 2 * pitch, 0.085)
  }
  const noise = windField()
  const weight = Float32Array.from({ length: nodes }, (_, i) => (i % cols === 0 ? 0 : 1))
  let previousDt = 1 / 60,
    elapsed = 0
  function step(dt: number, p: AerodynamicVerletClothProps, pin: number, tx: number, ty: number) {
    const { wind = 1, turbulence = 1, damping = 1.1 } = p
    elapsed += dt
    const drag = (exp(-damping * dt) * dt) / previousDt
    previousDt = dt
    for (let i = 1; i < nodes; i++) {
      if (!weight[i]) continue
      const X = x[i],
        Y = y[i],
        Z = z[i]
      if (i === pin) {
        // Limit the release velocity independently of a slow input frame.
        x[i] = tx
        y[i] = ty
        ox[i] = tx - clamp(tx - X, -35 * dt, 35 * dt)
        oy[i] = ty - clamp(ty - Y, -35 * dt, 35 * dt)
        oz[i] = Z
        continue
      }
      const gust = noise(0.094 * (X - 15 * elapsed * wind), 0.119 * Y, elapsed * 0.72 + 0.09 * Z)
      const phase = 0.36 * X + 0.21 * Y - elapsed * (3.2 + 2.6 * wind)
      const pressure = 83 * gust * turbulence + 48 * sin(phase) + 15 * cos(1.64 * phase + 0.11 * Y)
      x[i] = X + drag * (X - ox[i]) + dt * dt * wind * (33 + 4 * gust)
      y[i] =
        Y +
        drag * (Y - oy[i]) +
        dt * dt * (0.75 + gust * 11 * turbulence + 6 * sin(phase * 0.72) - 10 * (Y - yAnchor[i]))
      z[i] = Z + drag * (Z - oz[i]) + dt * dt * (pressure * wind - 12 * Z)
      ox[i] = X
      oy[i] = Y
      oz[i] = Z
    }
    if (pin >= 0) weight[pin] = 0
    // Alternating Gauss–Seidel sweeps avoid favoring either diagonal.
    const end = a.length - 1
    for (let pass = 0; pass < 7; pass++) {
      for (let s = 0; s <= end; s++) {
        const k = pass & 1 ? end - s : s
        const i = a[k],
          j = b[k],
          wi = weight[i],
          wj = weight[j]
        if (!(wi + wj)) continue
        const dx = x[j] - x[i],
          dy = y[j] - y[i],
          dz = z[j] - z[i]
        const length = sqrt(dx * dx + dy * dy + dz * dz) + 1e-8
        const correction = ((1 - rest[k] / length) * hardness[k]) / (wi + wj)
        const d = wi * correction,
          e = wj * correction
        x[i] += dx * d
        y[i] += dy * d
        z[i] += dz * d
        x[j] -= dx * e
        y[j] -= dy * e
        z[j] -= dz * e
      }
    }
    if (pin >= 0) weight[pin] = 1
  }
  return { x, y, z, step }
}
export default function AerodynamicVerletCloth(props: AerodynamicVerletClothProps = {}) {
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
    const { x, y, z, step } = loom()
    const sx = new Float32Array(nodes),
      sy = new Float32Array(nodes)
    const depths = new Float32Array(nodes)
    const faces = Array.from({ length: nodes - cols }, (_, i) => i).filter((i) => i % cols !== cols - 1)
    let grab = -1,
      owner = -1,
      time = 0
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        if (!e.isPrimary || e.button !== 0 || current.current.runState === 'paused') return
        let best = Math.max(16, Math.min(w, h) * 0.08) ** 2
        for (let i = 1; i < nodes; i++) {
          if (i % cols === 0) continue
          const d = (sx[i] - pointer.x) ** 2 + (sy[i] - pointer.y) ** 2
          if (d < best) {
            best = d
            grab = i
          }
        }
        if (grab >= 0) {
          owner = e.pointerId
          canvas.setPointerCapture(owner)
        }
      },
      opts,
    )
    function release(e: PointerEvent) {
      if (owner === e.pointerId) grab = owner = -1
    }
    canvas.addEventListener('pointerup', release, opts)
    canvas.addEventListener('pointercancel', release, opts)
    canvas.addEventListener('lostpointercapture', release, opts)
    function draw(dt: number, p: AerodynamicVerletClothProps) {
      const dark = p.theme === 'dark',
        { hue = 188, gloss = 0.8, threads = true } = p
      const scale = Math.min(w / 50, h / 18.7),
        rise = scale * clamp(h / (scale * 21), 0.8, 1.38)
      const cx = w * 0.5,
        cy = h * 0.49,
        pole = cx - scale * 20
      if (p.runState === 'paused') grab = owner = -1
      canvas.style.cursor = grab < 0 ? 'grab' : 'grabbing'
      const steps = Math.ceil(dt / 0.021)
      const depth = grab < 0 ? 0 : z[grab]
      const tx = 20 + clamp((pointer.x - cx) / scale, -25, 25) * (1 - depth / 105)
      const ty = clamp((pointer.y - cy) / rise, -13, 13) * (1 - depth / 105) - depth * 0.36
      for (let i = 0; i < steps; i++) step(dt / steps, p, grab, tx, ty)
      time += dt
      for (let i = 0; i < nodes; i++) {
        const perspective = 105 / (105 - z[i])
        sx[i] = cx + scale * (x[i] - 20) * perspective
        sy[i] = cy + rise * (y[i] + z[i] * 0.36) * perspective
      }
      const background = ctx.createRadialGradient(cx, cy, 0, cx, cy, scale * 24)
      background.addColorStop(0, dark ? '#2868d944' : '#71daff2e')
      background.addColorStop(1, '#4596ff00')
      ctx.fillStyle = background
      ctx.fillRect(0, 0, w, h)
      ctx.lineWidth = 0.65
      ctx.strokeStyle = dark ? '#5cceff49' : '#0c7aba37'
      ctx.beginPath()
      for (let i = 0; i < 110; i++) {
        const u = (i * 18.9 + time * (p.wind ?? 1) * (11 + (i % 8))) % 50
        const v = 6.9 * sin(i * 121.94) + 0.27 * cos(time * 0.8 + i)
        ctx.moveTo(cx + scale * (u - 25), cy + rise * v)
        ctx.lineTo(cx + scale * (u - 25.6 - (i % 4) * 0.26), cy + rise * v)
      }
      ctx.stroke()
      const shaft = clamp(scale * 0.7, 4, 10)
      const steel = ctx.createLinearGradient(pole - shaft * 0.5, 0, pole + shaft * 0.5, 0)
      for (const [t, color] of [
        [0, '#182b52'],
        [0.28, '#8196ba'],
        [0.43, '#e0faff'],
        [0.58, '#7991ad'],
        [1, '#173a68'],
      ] as const)
        steel.addColorStop(t, color)
      ctx.fillStyle = steel
      ctx.fillRect(pole - shaft * 0.5, cy - rise * 7.05, shaft, rise * 14.1)
      for (const sign of [-1, 1]) {
        ctx.fillStyle = dark ? '#89dfff' : '#1d4877'
        ctx.fillRect(pole - shaft * 0.83, cy + sign * rise * 6.66 - shaft * 0.46, shaft * 1.66, shaft * 0.92)
        ctx.fillStyle = dark ? '#274798' : '#65dbff'
        ctx.fillRect(pole - shaft * 0.83, cy + sign * rise * 6.66, shaft * 1.66, shaft * 0.18)
      }
      for (let i = 0; i < 43; i++) {
        ctx.fillStyle = dark ? '#aeebff9a' : '#173d799c'
        ctx.fillRect(
          pole - shaft * 1.2 - (i % 7 === 0 ? 4 : 1),
          cy + rise * (i * pitch * 0.5 - half),
          i % 7 === 0 ? 6 : 3,
          0.8,
        )
      }
      // Each quad's warp U and weft V span its tangent plane. Evaluate an
      // anisotropic lobe in that frame with much narrower highlights along V.
      const hx = 0.24,
        hy = -0.39,
        hz = sqrt(1 - hx * hx - hy * hy)
      ctx.lineWidth = threads ? 0.46 : 0.86
      ctx.lineJoin = 'round'
      // Paint the far side of a fold before its front surface.
      for (let j = 0; j < faces.length; j++) {
        const i = faces[j]
        depths[i] = z[i] + z[i + 1] + z[i + cols] + z[i + cols + 1]
      }
      faces.sort((a, b) => depths[a] - depths[b])
      for (const i of faces) {
        const u = i % cols
        const b = i + 1,
          c = i + cols,
          d = c + 1
        const ux = x[b] - x[i] + x[d] - x[c],
          uy = y[b] - y[i] + y[d] - y[c],
          uz = z[b] - z[i] + z[d] - z[c]
        const vx = x[c] - x[i] + x[d] - x[b],
          vy = y[c] - y[i] + y[d] - y[b],
          vz = z[c] - z[i] + z[d] - z[b]
        let nx = uy * vz - uz * vy,
          ny = uz * vx - ux * vz,
          nz = ux * vy - uy * vx
        const norm = 1 / (sqrt(nx * nx + ny * ny + nz * nz) + 1e-8)
        nx *= norm
        ny *= norm
        nz *= norm
        const ndh = nx * hx + ny * hy + nz * hz
        const tdh = (ux * hx + uy * hy + uz * hz) / (sqrt(ux * ux + uy * uy + uz * uz) + 1e-8)
        const weft2 = Math.max(0, 1 - ndh * ndh - tdh * tdh)
        const spec = exp(-(4 * tdh * tdh + 37 * weft2) / (0.09 + ndh * ndh))
        const diffuse = Math.abs(0.59 * nx - 0.37 * ny + 0.72 * nz)
        const rim = (1 - Math.abs(nz)) ** 3
        const tone = hue + u * 2.48 + Math.floor(i / cols) * 1.21 + 19 * nx
        const light = clamp(
          (dark ? 29 : 19) + diffuse * 37 + gloss * spec * 52 + rim * (dark ? 34 : -11),
          15,
          96,
        )
        ctx.fillStyle = 'hsla(' + Math.round(tone) + ' 93% ' + Math.round(light) + '% / .9)'
        ctx.strokeStyle = threads ? (dark ? '#d6ffff62' : '#fcffff67') : ctx.fillStyle
        ctx.beginPath()
        ctx.moveTo(sx[i], sy[i])
        ctx.lineTo(sx[b], sy[b])
        ctx.lineTo(sx[d], sy[d])
        ctx.lineTo(sx[c], sy[c])
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
      }
      ctx.strokeStyle = dark ? '#a4faff' : '#184aafba'
      ctx.lineWidth = clamp(scale * 0.1, 0.9, 2)
      ctx.beginPath()
      ctx.moveTo(sx[0], sy[0])
      for (let j = 1; j < cols; j++) ctx.lineTo(sx[j], sy[j])
      for (let j = 2 * cols - 1; j < nodes; j += cols) ctx.lineTo(sx[j], sy[j])
      for (let j = nodes - 2; j >= nodes - cols; j--) ctx.lineTo(sx[j], sy[j])
      ctx.stroke()
      for (let i = 0; i < nodes; i += cols * 3) {
        ctx.beginPath()
        ctx.arc(pole, sy[i], shaft * 0.38, 0, tau)
        ctx.fillStyle = dark ? '#92ffff' : '#bde9ff'
        ctx.fill()
        ctx.stroke()
      }
      if (grab >= 0) {
        ctx.strokeStyle = dark ? '#ffffff' : '#091a67'
        ctx.lineWidth = 1.2
        ctx.beginPath()
        ctx.arc(sx[grab], sy[grab], 12, 0, tau)
        ctx.stroke()
        ctx.fillStyle = '#ffffff'
        ctx.beginPath()
        ctx.arc(sx[grab], sy[grab], 4, 0, tau)
        ctx.fill()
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
        p.onTelemetry?.({ fps: Math.round((1000 * frames) / (now - sample)), metric: cols + ' × ' + rows })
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
        touchAction: 'none',
        background:
          props.theme === 'dark' ? 'var(--optic-surface, #0c1424)' : 'var(--optic-surface, #f6faff)',
      }}
    />
  )
}
`;export{n as default};
