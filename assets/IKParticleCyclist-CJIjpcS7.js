const n=`'use client'
import { useLayoutEffect, useRef } from 'react'

export type IKParticleCyclistProps = {
  theme?: 'light' | 'dark'
  runState?: 'active' | 'ambient' | 'paused'
  lang?: 'zh' | 'en'
  maxDpr?: number
  timeScale?: number
  onTelemetry?: (stats: { fps: number; metric: string }) => void
  cadence?: number
  repulsion?: number
  recovery?: number
  skeleton?: boolean
  accent?: string
}

const tau = 2 * Math.PI
const { sin, cos, hypot, min, max, sqrt } = Math
const clamp = (x: number, lo: number, hi: number) => max(lo, min(hi, x))

type Point = [number, number]
const rim = 58
const back: Point = [-103, 205],
  front: Point = [104, 205],
  crank: Point = [-7, 212]
function polar(c: Point, a: number, r: number): Point {
  return [c[0] + cos(a) * r, c[1] + sin(a) * r]
}

// The foot is rigidly attached to a horizontal pedal. Solve for the
// forward-facing knee from the hip and the known ankle, without a phase lag.
function leg(hip: Point, angle: number) {
  const pin = polar(crank, angle, 28)
  const ankle: Point = [pin[0] - 7, pin[1] - 7]
  const dx = ankle[0] - hip[0],
    dy = ankle[1] - hip[1]
  const length = hypot(dx, dy)
  const knee = polar(
    hip,
    Math.atan2(dy, dx) - Math.acos(clamp((61 ** 2 + length ** 2 - 59 ** 2) / (2 * 61 * length), -1, 1)),
    61,
  )
  return { knee, ankle, pin }
}

// Tangents of unequal sprockets. The two runs have equal pitch speed
// because the radii are inversely proportional to the angular velocities.
const drive = 1.72
const gear = 18
const rear = gear / drive
const gearDistance = hypot(crank[1] - back[1], crank[0] - back[0])
const gearAxis = Math.atan2(crank[1] - back[1], crank[0] - back[0])
const wrap = Math.acos((rear - gear) / gearDistance)
const chainRuns = [-1, 1].map((side) => {
  const angle = gearAxis + side * wrap
  const a = polar(back, angle, rear),
    b = polar(crank, angle, gear)
  const dx = b[0] - a[0],
    dy = b[1] - a[1]
  return { a, dx, dy, dir: -side, length: hypot(dx, dy) }
})

function bake(colors: string[], dark: boolean) {
  const tile = document.createElement('canvas')
  tile.width = 32 * colors.length
  tile.height = 32
  const ctx = tile.getContext('2d')!
  for (const color of colors) {
    const glow = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
    glow.addColorStop(0, dark && color !== '#1d1c65' ? '#f9ffff' : color)
    glow.addColorStop(0.19, color)
    glow.addColorStop(0.3, color)
    glow.addColorStop(0.37, color + (dark ? '72' : '38'))
    glow.addColorStop(1, color + '00')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, 32, 32)
    ctx.translate(32, 0)
  }
  return tile
}

export default function IKParticleCyclist(props: IKParticleCyclistProps = {}) {
  const surface = useRef<HTMLCanvasElement>(null)
  const current = useRef(props)
  const refresh = useRef<() => void>(() => {})
  useLayoutEffect(() => {
    current.current = props
    refresh.current()
  })

  useLayoutEffect(() => {
    const canvas = surface.current!
    const ctx = canvas.getContext('2d')!
    let width = 0,
      height = 0,
      ratio = 0
    let request = 0,
      previous = 0,
      elapsed = 0,
      sampled = 0,
      frames = 0
    const pointer = { x: -1e5, y: -1e5 }
    function move(e: PointerEvent) {
      if (current.current.runState && current.current.runState !== 'active') return
      const b = canvas.getBoundingClientRect()
      pointer.x = e.clientX - b.left
      pointer.y = e.clientY - b.top
    }
    function leave() {
      pointer.x = pointer.y = -1e5
    }
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerleave', leave)
    canvas.addEventListener('pointercancel', leave)

    // Stable identities keep the same mote on the same bone as the rig moves.
    const n = 8192
    const vec = () => new Float32Array(n)
    const jx = vec(),
      jy = vec(),
      sparkle = vec(),
      phase = vec()
    const x = vec(),
      y = vec(),
      vx = vec(),
      vy = vec()
    let seed = 1729
    const random = () => ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
    for (let i = 0; i < n; ++i) {
      jx[i] = random() + random() - 1
      jy[i] = random() + random() - 1
      sparkle[i] = random()
      phase[i] = random() * tau
    }
    let count = 0,
      pedalAngle = 1.3,
      head = 0,
      headV = 0
    let sprites: HTMLCanvasElement,
      palette = ''

    function draw(dt: number) {
      const {
        theme = 'light',
        cadence = 62,
        repulsion = 1,
        recovery = 15,
        skeleton = false,
        accent = '#f06524',
      } = current.current
      const dark = theme === 'dark'
      elapsed += dt
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx.clearRect(0, 0, width, height)
      ctx.save()
      const scale = min(width / 382, height / 291)
      const ox = width * 0.53,
        oy = (height - 285 * scale) * 0.5
      const px = (pointer.x - ox) / scale,
        py = (pointer.y - oy) / scale
      ctx.translate(ox, oy)
      ctx.scale(scale, scale)
      ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over'
      if (palette !== theme + accent) {
        palette = theme + accent
        const colors = dark
          ? ['#47adff', '#30edde', '#8664ff', '#ed66f1', '#a3a2ff', accent, '#ffce54', '#1075ff', '#1d1c65']
          : ['#1554ea', '#009db4', '#7438e8', '#cf2c98', '#152e75', accent, '#ffa620', '#3983ff', '#132e66']
        // A single atlas keeps the thousands of draws on the same image.
        sprites = bake(colors, dark)
      }
      const stepCount = Math.ceil(dt * 120)
      const step = stepCount ? dt / stepCount : 0
      for (let k = 0; k < stepCount; k++) {
        pedalAngle += (step * tau * cadence) / 60
        headV += ((4 * sin(2 * pedalAngle) - head) * 270 - 20 * headV) * step
        head += headV * step
      }
      const wheelAngle = pedalAngle * drive
      const travel = wheelAngle * rim
      count = 0

      // Integrate offsets in each attractor's moving frame. Exact feed-forward
      // cancels velocity lag at spoke tips, ankles, crank pins and ground.
      // Natural frequencies vary by material. k = w² and c = 2*zeta*w
      // per unit mass keep the frame taut, but allow shed vortices to oscillate.
      let omega = recovery,
        damping = 1.2,
        jitter = 0
      function dot(tx: number, ty: number, color: number, size: number, fuzz = 0, opacity = 1, stretch = 1) {
        const i = count++
        const variation = sparkle[i]
        const t = phase[i]
        tx += fuzz * jx[i] + jitter * cos(t + elapsed * 3)
        ty += fuzz * jy[i] + jitter * sin(t + elapsed * 2)
        if (x[i] || y[i] || vx[i] || vy[i] || (Math.abs(px - tx) < 53 && Math.abs(py - ty) < 53)) {
          const stiffness = omega * omega
          const drag = damping * omega
          for (let k = 0; k < stepCount; k++) {
            const dx = tx + x[i] - px,
              dy = ty + y[i] - py
            const dist = sqrt(dx * dx + dy * dy) + 0.01
            const force = (max(0, 1 - dist / 53) ** 2 * 15500 * repulsion) / dist
            vx[i] += (force * (dx - dy * 0.82) - stiffness * x[i] - drag * vx[i]) * step
            vy[i] += (force * (dy + dx * 0.82) - stiffness * y[i] - drag * vy[i]) * step
            x[i] += vx[i] * step
            y[i] += vy[i] * step
          }
          if (Math.abs(x[i]) + Math.abs(y[i]) + Math.abs(vx[i]) + Math.abs(vy[i]) < 0.01)
            x[i] = y[i] = vx[i] = vy[i] = 0
          tx += x[i]
          ty += y[i]
        }
        const r = (size + 0.07 / scale) * (0.5 + variation * 0.9)
        ctx.globalAlpha = (dark ? 0.74 : 0.99) * opacity * (0.87 + 0.13 * sin(t + elapsed * 5))
        ctx.drawImage(sprites, color * 32, 0, 32, 32, tx - r * stretch, ty - r, 2 * r * stretch, 2 * r)
      }

      function line(a: Point, b: Point, n: number, color: number, size = 3.3, fuzz = 1) {
        for (let i = 0; i < n; i++) {
          const u = i / n
          dot(a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1]), color, size, fuzz)
        }
      }
      function curve(
        a: Point,
        b: Point,
        c: Point,
        d: Point,
        n: number,
        color: number,
        size = 3.3,
        fuzz = 1,
        opacity = 1,
      ) {
        for (let i = 0; i < n; i++) {
          const u = i / n,
            v = 1 - u
          dot(
            v ** 3 * a[0] + 3 * u * v * v * b[0] + 3 * u * u * v * c[0] + u ** 3 * d[0],
            v ** 3 * a[1] + 3 * u * v * v * b[1] + 3 * u * u * v * c[1] + u ** 3 * d[1],
            color,
            size,
            fuzz,
            opacity,
          )
        }
      }
      function ring(a: Point, r: number, n: number, color: number, size = 3, fuzz = 0.8, angle = 0) {
        for (let i = 0; i < n; i++) {
          const theta = angle + (tau * i) / n
          dot(a[0] + r * cos(theta), a[1] + r * sin(theta), color, size, fuzz)
        }
      }
      // Road coordinates advance by the exact angular displacement times R.
      const span = width / scale + 60
      for (let i = 0; i < 530; i++) {
        const u = phase[count] / tau + i / 530 - travel / span
        const dx = (u - Math.floor(u)) * span - 0.53 * span
        const dy = i % 4 === 0 ? 263 + 2 * jy[count] : 263 + 22 * sparkle[count] ** 3 + jy[count] * 3
        dot(dx, dy, i % 3 === 0 ? 1 : 7, 1.85, 0, 0.7 - 0.45 * Math.abs(dx / span), 1 + (i % 6))
      }
      const lift = sin(pedalAngle * 2) * 2
      const hip: Point = [-43, 132 + lift]
      const tail: Point = [-141, 69 + lift + 3 * cos(pedalAngle * 2)]
      // Vortex sheets shed from the wing and the rear contact patch.
      omega = recovery * 0.6
      damping = 0.92
      jitter = 0.55
      for (let i = 0; i < 580; i++) {
        const upper = i % 2 === 0
        const u = (phase[count] / tau + elapsed * (upper ? 0.56 : 0.86)) % 1
        const source: Point = upper ? tail : [-118, 252]
        const theta = u * 13 + 4 * jx[count] + (upper ? 0 : 1.7)
        const a = 12 * u + 2
        const mx = source[0] - u * (0.55 * span - 60) + a * cos(theta)
        const my = source[1] - u * (upper ? 12 : 42) + 15 * sin(u * 6.2) + a * sin(theta)
        dot(mx, my, upper ? (i % 6 ? 2 : 3) : i % 5 ? 0 : 1, 2.8, 4 + 33 * u, 1 - u * 0.94, 1 + u * 3)
      }
      for (let i = 0; i < 154; i++) {
        const u = (phase[count] / tau + elapsed * 0.4) % 1
        dot(
          (0.5 - u) * span,
          129 + jy[count] * 133,
          i % 5 === 0 ? 3 : 7,
          1.9,
          1,
          0.34,
          1 + 5 * sparkle[count],
        )
      }

      omega = recovery * 1.55
      damping = 1.46
      jitter = 0.09
      const far = leg(hip, pedalAngle + Math.PI),
        near = leg(hip, pedalAngle)
      function foot({ knee, ankle, pin }: ReturnType<typeof leg>, front: boolean) {
        const color = front ? 5 : 3
        line(hip, knee, 66, color, 3.5, 1.25)
        line(knee, ankle, 64, color, 3.3, 1.15)
        ring(knee, 3, 10, color, 3.4)
        line(ankle, [pin[0] + 11, pin[1] - 1], 21, color, 3.7)
        line(ankle, [pin[0] - 8, pin[1]], 8, color, 3.5)
        line([pin[0] - 10, pin[1]], [pin[0] + 11, pin[1]], 16, 4, 3)
        line(crank, pin, 29, front ? 2 : 4, 3.25)
        ring(pin, 2, 10, 6, 3)
      }
      foot(far, false)
      for (const wheel of [back, front]) {
        const tint = wheel === back ? 2 : 0
        ring(wheel, rim, 348, tint, 3.13, 1.12, wheelAngle)
        ring(wheel, rim - 4, 210, 7, 2.54, 0.63, wheelAngle)
        ring(wheel, rim - 8, 74, 1, 2.5, 0.4, wheelAngle)
        for (let i = 0; i < 12; i++) {
          const a = wheelAngle + (tau * i) / 12
          line(polar(wheel, a + 0.54, 5), polar(wheel, a, rim - 5), 15, i % 3 === 0 ? tint : 7, 2.1, 0.5)
          dot(wheel[0] + cos(a) * (rim - 4), wheel[1] + sin(a) * (rim - 4), i % 3 === 0 ? 5 : 1, 4.1)
        }
        ring(wheel, 6, 20, tint)
        ring(wheel, 2, 10, 1, 3.8)
      }
      const seat: Point = [-33, 151],
        stem: Point = [70, 143]
      line(back, seat, 82, 2, 3.05)
      line(back, crank, 83, 0, 3.2)
      line([-37, 138], crank, 86, 2, 4.05, 1.35)
      line(seat, stem, 108, 0, 4.05, 1.55)
      line([75, 154], crank, 107, 0, 4.1, 1.62)
      line(front, [60, 122], 93, 2, 3.9, 1.56)
      line([60, 122], [85, 116], 22, 4)
      curve([85, 116], [104, 114], [103, 132], [86, 132], 28, 4, 4)
      line([-57, 140], [-20, 140], 26, 4, 4)
      ring(back, rear, 38, 4, 2.45, 0.17, wheelAngle)
      for (const run of chainRuns) {
        for (let j = 0; j < 41; j++) {
          const u = j / 41 + (run.dir * gear * pedalAngle) / run.length
          const fraction = u - Math.floor(u)
          dot(run.a[0] + run.dx * fraction, run.a[1] + run.dy * fraction, j % 4 === 0 ? 4 : 1, 2.25, 0.25)
        }
      }
      ring(crank, gear, 61, 4, 2.9, 0.2, pedalAngle)
      ring(crank, 14, 32, 1, 2.5, 0.2, pedalAngle)
      foot(near, true)

      // Pelican contour, scalloped flight feathers and an independently
      // damped S-shaped neck carrying the bill and oscillating throat pouch.
      const h = (x: number, y: number): Point => [x + head * 0.44, y + head]
      const k = (x: number, y: number): Point => [x, y + lift]
      const chest = k(2, 90)
      omega = recovery * 1.22
      damping = 1.18
      jitter = 0.24
      curve(tail, k(-98, 96), k(-40, 54), chest, 156, 0, 3.55, 1.82)
      curve(tail, k(-107, 105), k(-87, 145), k(-38, 136), 141, 0, 3.85, 1.75)
      curve(k(-38, 136), k(35, 131), k(0, 75), h(33, 47), 117, 7, 3.65, 1.76)
      curve(k(-32, 77), k(7, 77), h(-34, 13), h(34, 16), 117, 0, 3.67, 1.72)
      curve(k(-15, 82), k(12, 65), h(-16, 31), h(6, 34), 51, 1, 3.2, 3)
      curve(chest, k(27, 62), h(3, 53), h(27, 38), 51, 1, 3.1, 4)
      curve(h(5, 25), h(25, 6), h(45, 14), h(48, 35), 76, 0, 3.78, 1.6)
      curve(h(11, 29), h(-3, 31), h(-7, 32), h(-18, 39), 20, 7, 2.5)
      curve(h(28, 16), h(13, 12), h(0, 17), h(-9, 26), 25, 1, 2.7)
      ring(h(31, 28), 5.5, 22, 6, 3.1)
      ring(h(31, 28), 2.8, 12, 4, 3.4)
      if (dark) ctx.globalCompositeOperation = 'source-over'
      dot(...h(31, 28), 8, 7.4)
      if (dark) ctx.globalCompositeOperation = 'lighter'
      const tip = h(141, 49)
      curve(h(39, 29), h(70, 26), h(136, 39), tip, 115, 5, 3.85, 1.5)
      curve(h(39, 35), h(66, 40), h(107, 46), tip, 72, 5, 3.5)
      curve(h(33, 39), h(69, 93 + sin(elapsed * 9) * 3), h(105, 55), tip, 133, 5, 3.78, 1.76)
      curve(h(44, 41), h(76, 64), h(94, 59), tip, 67, 6, 3.8, 7, 0.77)
      curve(h(48, 34), h(74, 31), h(104, 42), tip, 68, 6, 3.7, 4)
      curve(tip, h(147, 53), h(140, 55), h(138, 56), 10, 5, 3.4)
      // The long primary feathers flex most, especially near the wing tip.
      damping = 0.98
      jitter = 0.45
      for (let i = 0; i < 7; i++) {
        omega = recovery * (0.7 + 0.04 * i)
        const start: Point = [tail[0] - 8 + 8 * i, tail[1] + i * 6]
        curve(
          start,
          k(-87, 93 + 8 * i),
          k(-53, 51 + 13 * i),
          k(-15 - i * 4, 94 + i * 4),
          75,
          [7, 0, 2, 1, 7, 2, 0][i],
          3.1,
          2 + i * 0.4,
        )
      }
      omega = recovery * 0.94
      curve(k(-24, 112), k(-14, 93), k(-49, 70), k(-85, 85), 62, 1, 3.7, 4)
      curve(k(-23, 104), k(-36, 142), k(-96, 106), k(-120, 91), 83, 2, 3.8, 2)
      curve(k(-115, 84), k(-80, 101), k(-60, 78), k(-19, 96), 77, 1, 3.5, 5)
      curve(k(-44, 128), k(-16, 130), k(0, 105), k(3, 87), 69, 7, 3.8, 6)

      if (skeleton) {
        ctx.globalAlpha = 1
        ctx.globalCompositeOperation = 'source-over'
        ctx.strokeStyle = dark ? '#bcfaff' : '#152a56'
        ctx.fillStyle = dark ? '#041936' : 'white'
        ctx.lineWidth = 1.4 / scale
        for (const { knee, ankle, pin } of [far, near]) {
          const path = [hip, knee, ankle, pin, crank]
          ctx.beginPath()
          for (const p of path) ctx.lineTo(...p)
          ctx.stroke()
          for (const p of path) {
            ctx.beginPath()
            ctx.arc(...p, 3.2, 0, tau)
            ctx.fill()
            ctx.stroke()
          }
        }
        ctx.setLineDash([4, 4])
        ctx.beginPath()
        ctx.arc(...crank, 28, 0, tau)
        ctx.moveTo(...hip)
        ctx.lineTo(...chest)
        ctx.lineTo(...h(31, 28))
        ctx.stroke()
      }
      ctx.restore()
    }

    let due = 0
    function frame(now: number) {
      const { runState = 'active', timeScale = 1, onTelemetry } = current.current
      request = 0
      if (runState === 'paused') return
      request = requestAnimationFrame(frame)
      if (runState === 'ambient' && now + 0.6 < due) return
      due = runState === 'ambient' ? max(due + 1000 / 30, now + 1) : now
      const dt = previous ? clamp((now - previous) / 1000, 0, 1 / 15) * clamp(timeScale, 0, 4) : 0
      previous = now
      draw(dt)
      ++frames
      if (now - sampled >= 500) {
        onTelemetry?.({
          fps: Math.round((1000 * frames) / (now - sampled)),
          metric: \`\${count.toLocaleString('en-US')} pts\`,
        })
        sampled = now
        frames = 0
      }
    }
    let painted: IKParticleCyclistProps | undefined
    function update() {
      const { runState = 'active', maxDpr = runState === 'ambient' ? 1.25 : 2 } = current.current
      const dpr = min(window.devicePixelRatio, max(0.5, maxDpr))
      const w = Math.max(1, canvas.clientWidth),
        h = Math.max(1, canvas.clientHeight)
      const resized = width !== w || height !== h || ratio !== dpr
      if (resized) {
        width = w
        height = h
        ratio = dpr
        canvas.width = Math.round(width * ratio)
        canvas.height = Math.round(height * ratio)
      }
      if (runState !== 'active') leave()
      if (runState === 'paused') {
        cancelAnimationFrame(request)
        request = previous = due = 0
      } else if (!request) {
        request = requestAnimationFrame(frame)
        sampled = performance.now()
        frames = 0
      }
      // Keep an unchanged bitmap during a pause. Repainting 6,338 sprite
      // quads here would block the browser's first scroll composite.
      const p = current.current
      if (
        resized ||
        !painted ||
        (runState === 'paused' &&
          (painted.theme !== p.theme || painted.skeleton !== p.skeleton || painted.accent !== p.accent))
      )
        draw(0)
      painted = p
    }
    const observer = new ResizeObserver(update)
    refresh.current = update
    update()
    observer.observe(canvas)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(request)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerleave', leave)
      canvas.removeEventListener('pointercancel', leave)
    }
  }, [])
  return (
    <canvas
      ref={surface}
      style={{
        background:
          props.theme === 'dark' ? 'var(--optic-surface, #0c1424)' : 'var(--optic-surface, #f6faff)',
        display: 'block',
        width: '100%',
        height: '100%',
        touchAction: 'pan-y',
      }}
    />
  )
}
`;export{n as default};
