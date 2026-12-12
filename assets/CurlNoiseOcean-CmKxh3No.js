const n=`'use client'
import { useLayoutEffect, useRef } from 'react'

export type CurlNoiseOceanProps = {
  theme?: 'light' | 'dark'
  runState?: 'active' | 'ambient' | 'paused'
  timeScale?: number
  maxDpr?: number
  lang?: 'zh' | 'en'
  onTelemetry?: (stats: { fps: number; metric: string }) => void
  turbulence?: number
  drift?: number
  trail?: number
  polarity?: 'clockwise' | 'reverse' | 'dipole'
  vectorGrid?: boolean
}

const count = 4800
const cells = 32

function makeNoise() {
  const gx = new Float32Array(256),
    gy = new Float32Array(256)
  let seed = 97
  for (let i = 0; i < 256; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    gx[i] = Math.cos(seed)
    gy[i] = Math.sin(seed)
  }
  const dot = (i: number, x: number, y: number) => gx[i & 255] * x + gy[i & 255] * y
  const fade = (u: number) => u * u * u * (u * (u * 6 - 15) + 10)
  return (x: number, y: number) => {
    const i = Math.floor(x),
      j = Math.floor(y)
    const a = x - i,
      b = y - j,
      u = fade(a),
      v = fade(b)
    const k = i * 17 + j * 67
    return (
      (1 - v) * ((1 - u) * dot(k, a, b) + u * dot(k + 17, a - 1, b)) +
      v * ((1 - u) * dot(k + 67, a, b - 1) + u * dot(k + 84, a - 1, b - 1))
    )
  }
}

// A cubic Hermite curve with central differences at the knots.
function spline(a: number, b: number, c: number, d: number, t: number) {
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
}
function derivative(a: number, b: number, c: number, d: number, t: number) {
  return 0.5 * (c - a + 2 * t * (2 * a - 5 * b + 4 * c - d) + 3 * t * t * (3 * (b - c) + d - a))
}

function makeField(aspect: number) {
  const noise = makeNoise()
  const stride = Math.ceil(aspect * cells) + 6
  const grid = new Float32Array(stride * (cells + 6))
  const value = (i: number, t: number) => spline(grid[i], grid[i + 1], grid[i + 2], grid[i + 3], t)
  const slope = (i: number, t: number) => derivative(grid[i], grid[i + 1], grid[i + 2], grid[i + 3], t)
  const pointer = { x: 0, y: 0, strength: 0 }
  const velocity = { x: 0, y: 0 }
  function step(t: number, props: CurlNoiseOceanProps) {
    const { drift = 0.21, turbulence = 1, polarity = 'clockwise' } = props
    const a = aspect * 0.3 + 0.17 * Math.sin(t * 0.24),
      b = 0.51 + 0.1 * Math.cos(t * 0.38)
    const c = aspect * 0.71 + 0.1 * Math.cos(t * 0.38),
      d = 0.47 + 0.17 * Math.sin(t * 0.44)
    for (let i = 0; i < grid.length; i++) {
      const x = ((i % stride) - 2) / cells,
        y = (Math.floor(i / stride) - 2) / cells
      const n =
        0.116 * noise(1.7 * x - t * 0.14, 1.7 * y + t * 0.09) +
        0.035 * noise(3.9 * x + 3 + t * 0.19, 3.9 * y + 8) +
        0.009 * noise(8.2 * x - t * 0.29, 8.2 * y - 3 + t * 0.17)
      const gyres =
        0.216 * Math.exp(-10 * ((x - a) ** 2 + (y - b) ** 2)) -
        0.168 * Math.exp(-14 * ((x - c) ** 2 + (y - d) ** 2))
      const u = x - pointer.x,
        v = y - pointer.y
      const force = polarity === 'dipole' ? 9 * u : polarity === 'reverse' ? -1 : 1
      const cursor = 0.255 * force * pointer.strength * Math.exp(-22 * (u * u + v * v))
      grid[i] = drift * y + turbulence * (n + gyres) + cursor
    }
  }
  // Differentiate the same bicubic stream function in both directions, rather
  // than interpolating velocity samples independently. Mixed derivatives cancel.
  function sample(x: number, y: number) {
    const xx = Math.min(aspect, Math.max(0, x)) * cells,
      yy = Math.min(1, Math.max(0, y)) * cells
    const i = Math.floor(xx),
      j = Math.floor(yy)
    const s = xx - i,
      t = yy - j
    const p = i + 1 + (j + 1) * stride,
      q = p + stride,
      r = q + stride,
      k = r + stride
    velocity.x = cells * derivative(value(p, s), value(q, s), value(r, s), value(k, s), t)
    velocity.y = -cells * spline(slope(p, s), slope(q, s), slope(r, s), slope(k, s), t)
    return velocity
  }
  return { step, sample, pointer }
}

function palette(dark: boolean) {
  const absorption = [
    [3.5, 0.51, 0.31],
    [3.3, 0.79, 0.13],
    [2.3, 1.25, 0.02],
    [2.1, 1.65, 0.03],
    [1.65, 2, 0.02],
    [0.98, 2.22, 0.05],
    [0.74, 2.76, 0.26],
    [0.23, 1.81, 0.52],
  ]
  const neon = ['#27e8b3', '#51e4ff', '#259eff', '#347aff', '#766fff', '#996aff', '#dc67ff', '#ff58b8']
  return absorption.map((coeff, i) => {
    const color = dark ? neon[i] : 'rgb(' + coeff.map((n) => Math.round(255 * Math.exp(-n))).join(',') + ')'
    const sprite = document.createElement('canvas')
    sprite.width = sprite.height = 24
    const pen = sprite.getContext('2d')!
    const glow = pen.createRadialGradient(12, 12, 0, 12, 12, 12)
    glow.addColorStop(0, dark ? 'white' : color)
    glow.addColorStop(0.26, color)
    glow.addColorStop(1, 'transparent')
    pen.fillStyle = glow
    pen.fillRect(0, 0, 24, 24)
    return { color, sprite }
  })
}

type Particle = { x: number; y: number; age: number; life: number; hue: number; size: number }
type Previous = { layer: HTMLCanvasElement; dots: Particle[]; dark: boolean; aspect: number }
function createOcean(canvas: HTMLCanvasElement, dark: boolean, previous?: Previous) {
  const ctx = canvas.getContext('2d')!
  const layer = document.createElement('canvas')
  layer.width = canvas.width
  layer.height = canvas.height
  const lines = layer.getContext('2d')!
  const w = canvas.width,
    h = canvas.height,
    aspect = w / h
  const field = makeField(aspect)
  const colors = palette(dark)
  const background = dark ? '#0c1424' : '#f6faff'
  const unit = Math.max(1, h / 390)
  lines.fillStyle = background
  lines.fillRect(0, 0, w, h)
  let seed = 815
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296
  function spawn(first: boolean) {
    let y = random()
    let x = random() * aspect
    if (!first && random() < 0.39) {
      // Seed incoming boundary flux without concentrating particles at a fixed inlet.
      for (let attempt = 0; attempt < 4; attempt++) {
        const a = random(),
          b = random()
        const u = a < 0.43 ? 0 : a < 0.52 ? aspect : b * aspect
        const v = a < 0.52 ? b : a < 0.76 ? 0 : 1
        const velocity = field.sample(u, v)
        const flux = a < 0.43 ? velocity.x : a < 0.52 ? -velocity.x : a < 0.76 ? velocity.y : -velocity.y
        if (flux > random() * 0.82) {
          x = u
          y = v
          break
        }
      }
    }
    const life = 2.8 + random() * 5
    const hue = Math.min(7, Math.floor(6.8 * y + random() * 1.35))
    return {
      x,
      y,
      age: first ? random() * life : 0,
      life,
      hue,
      size: random() > 0.8 ? 1.25 : 0.74,
    }
  }
  const dots = previous?.dots ?? Array.from({ length: count }, () => spawn(true))
  if (previous) {
    // Preserve normalized positions and the trail buffer across DPR changes.
    for (const dot of dots) dot.x *= aspect / previous.aspect
    if (previous.dark === dark) lines.drawImage(previous.layer, 0, 0, w, h)
  }
  const paths = Array.from({ length: 32 }, () => new Path2D())
  const drawArrows = () => {
    const spacing = h / (h < 275 ? 7 : 10)
    ctx.save()
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.beginPath()
    for (let y = spacing * 0.5; y < h; y += spacing) {
      for (let x = spacing * 0.5; x < w; x += spacing) {
        const v = field.sample(x / h, y / h)
        const speed = Math.hypot(v.x, v.y)
        const scale = (spacing * 0.85) / (0.45 + speed)
        const dx = v.x * scale,
          dy = v.y * scale
        const a = x + 0.5 * dx,
          b = y + 0.5 * dy
        ctx.moveTo(x - 0.5 * dx, y - 0.5 * dy)
        ctx.lineTo(a, b)
        ctx.moveTo(a - 0.27 * dx + 0.18 * dy, b - 0.27 * dy - 0.18 * dx)
        ctx.lineTo(a, b)
        ctx.lineTo(a - 0.27 * dx - 0.18 * dy, b - 0.27 * dy + 0.18 * dx)
      }
    }
    // Draw an isolated casing so arrows stay legible over high-energy paths.
    ctx.lineWidth = 3.35 * unit
    ctx.globalAlpha = 0.72
    ctx.strokeStyle = dark ? '#071429' : '#f8fcff'
    ctx.stroke()
    ctx.lineWidth = 1.24 * unit
    ctx.globalAlpha = 0.95
    ctx.strokeStyle = dark ? '#c6faff' : '#122b68'
    ctx.stroke()
    ctx.restore()
  }
  function paint(options: CurlNoiseOceanProps, dt: number) {
    lines.globalCompositeOperation = 'source-over'
    lines.globalAlpha = 1 - Math.exp(-dt / Math.max(0.04, options.trail ?? 0.54))
    lines.fillStyle = background
    lines.fillRect(0, 0, w, h)
    if (dark) lines.globalCompositeOperation = 'lighter'
    for (let i = 0; i < paths.length; i++) paths[i] = new Path2D()
    for (let i = 0; i < count; i++) {
      const dot = dots[i]
      dot.age += dt
      const x = dot.x,
        y = dot.y
      const initial = field.sample(x, y)
      const mid = field.sample(x + initial.x * dt * 0.5, y + initial.y * dt * 0.5)
      dot.x += mid.x * dt
      dot.y += mid.y * dt
      if (dot.age >= dot.life || dot.y < 0 || dot.y > 1 || dot.x > aspect || dot.x < 0) {
        dots[i] = spawn(false)
        continue
      }
      const opacity = Math.min(1, dot.age * 1.75, (dot.life - dot.age) * 1.75)
      const bucket = Math.min(3, Math.floor(4 * opacity * dot.size))
      const path = paths[dot.hue + bucket * 8]
      path.moveTo(x * h, y * h)
      path.lineTo(dot.x * h, dot.y * h)
    }
    lines.lineWidth = unit * 0.79
    lines.lineCap = 'round'
    for (let i = 0; i < paths.length; i++) {
      lines.strokeStyle = colors[i % 8].color
      lines.globalAlpha = (((dark ? 0.26 : 0.38) * dt) / (dt + 0.009)) * (0.13 + 0.29 * Math.floor(i / 8))
      lines.stroke(paths[i])
    }
  }
  function display(options: CurlNoiseOceanProps) {
    ctx.drawImage(layer, 0, 0)
    if (dark) ctx.globalCompositeOperation = 'lighter'
    for (const dot of dots) {
      const opacity = Math.min(1, dot.age * 1.75, (dot.life - dot.age) * 1.75)
      ctx.globalAlpha = opacity * 0.68
      const size = unit * dot.size * (dark ? 4.8 : 3.25)
      ctx.drawImage(colors[dot.hue].sprite, dot.x * h - size * 0.5, dot.y * h - size * 0.5, size, size)
    }
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
    if (options.vectorGrid) drawArrows()
  }
  return { field, paint, display, layer, dots, dark, aspect }
}

export default function CurlNoiseOcean(props: CurlNoiseOceanProps = {}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const current = useRef(props)
  const wake = useRef<() => void>(() => {})
  useLayoutEffect(() => {
    current.current = props
  })
  useLayoutEffect(() => {
    const canvas = canvasRef.current!
    let ocean: ReturnType<typeof createOcean> | undefined
    let dark = false,
      hover = false,
      px = 0,
      py = 0
    let width = 0,
      height = 0,
      raf = 0,
      last = 0,
      deadline = 0,
      sample = 0,
      frames = 0,
      t = 0
    function move(event: PointerEvent) {
      const box = canvas.getBoundingClientRect()
      px = (event.clientX - box.left) / box.height
      py = (event.clientY - box.top) / box.height
      hover = true
    }
    const leave = () => {
      hover = false
    }
    function frame(now: number) {
      if (!width || !height) return
      const options = current.current
      const paused = options.runState === 'paused',
        ambient = options.runState === 'ambient'
      if (!paused) raf = requestAnimationFrame(frame)
      if (ambient && now + 0.5 < deadline) return
      deadline = ambient ? Math.max(now + 16, deadline + 1000 / 30) : 0
      const dpr = Math.min(window.devicePixelRatio, options.maxDpr ?? (ambient ? 1.25 : 2))
      const w = Math.max(1, Math.round(width * dpr)),
        h = Math.max(1, Math.round(height * dpr))
      if (canvas.width !== w || canvas.height !== h || dark !== (options.theme === 'dark') || !ocean) {
        canvas.width = w
        canvas.height = h
        dark = options.theme === 'dark'
        const initial = !ocean
        const cursor = ocean?.field.pointer.strength ?? 0
        ocean = createOcean(canvas, dark, ocean)
        ocean.field.pointer.strength = cursor
        ocean.field.step(t, options)
        // Only warm-start a new field. Resizing or toggling controls never advances it.
        if (initial) for (let i = 0; i < 6; i++) ocean.paint(options, 1 / 32)
      }
      const dt = paused || !last ? 0 : Math.min(0.05, (now - last) * 0.001) * (options.timeScale ?? 1)
      last = now
      const pointer = ocean.field.pointer
      pointer.x = px
      pointer.y = py
      pointer.strength += ((hover && !ambient ? 1 : 0) - pointer.strength) * (1 - Math.exp(-8 * dt))
      // Bound the angle swept in a step near the pointer vortex. Evaluate
      // the stream function at substep midpoints as well as the particle positions.
      const steps = Math.ceil(dt * (25 + pointer.strength * 45))
      const step = dt / Math.max(steps, 1)
      for (let i = 0; i < steps; i++) {
        ocean.field.step(t + step * 0.5, options)
        ocean.paint(options, step)
        t += step
      }
      if (!steps || options.vectorGrid) ocean.field.step(t, options)
      ocean.display(options)
      if (!sample) sample = now
      if (!paused) {
        frames++
        if (now - sample >= 500) {
          options.onTelemetry?.({ fps: Math.round((frames * 1000) / (now - sample)), metric: '4,800 pts' })
          sample = now
          frames = 0
        }
      }
    }
    wake.current = () => {
      cancelAnimationFrame(raf)
      last = deadline = 0
      if (current.current.runState === 'paused') {
        sample = frames = 0
        frame(performance.now())
      } else raf = requestAnimationFrame(frame)
    }
    const resize = new ResizeObserver(([{ contentRect: r }]) => {
      width = r.width
      height = r.height
      wake.current()
    })
    resize.observe(canvas)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerdown', move)
    canvas.addEventListener('pointerleave', leave)
    canvas.addEventListener('pointercancel', leave)
    return () => {
      resize.disconnect()
      cancelAnimationFrame(raf)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerdown', move)
      canvas.removeEventListener('pointerleave', leave)
      canvas.removeEventListener('pointercancel', leave)
      wake.current = () => {}
    }
  }, [])
  useLayoutEffect(() => wake.current(), [props.runState, props.maxDpr, props.theme])
  // Live frames already read the latest props. Resetting their clock on
  // every slider event would freeze the current while dragging a control.
  useLayoutEffect(() => {
    if (current.current.runState === 'paused') wake.current()
  }, [props.vectorGrid, props.turbulence, props.polarity, props.drift])
  return (
    <canvas
      ref={canvasRef}
      style={{ width: '100%', height: '100%', display: 'block', touchAction: 'pan-y', cursor: 'crosshair' }}
    />
  )
}
`;export{n as default};
