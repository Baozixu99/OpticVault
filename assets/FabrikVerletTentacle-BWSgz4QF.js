const n=`'use client'
import { useLayoutEffect, useRef } from 'react'

export type FabrikVerletTentacleProps = {
  theme?: 'light' | 'dark'
  runState?: 'active' | 'ambient' | 'paused'
  lang?: 'zh' | 'en'
  maxDpr?: number
  timeScale?: number
  onTelemetry?: (stats: { fps: number; metric: string }) => void
  links?: number
  bendLimit?: number
  gravity?: number
  wind?: number
  tracking?: number
  showPath?: boolean
}

const tau = 2 * Math.PI
const { sin, cos, hypot, min, max, sqrt } = Math
const clamp = (x: number, lo: number, hi: number) => max(lo, min(hi, x))

type Point = { x: number; y: number }
type Knot = Point & { px: number; py: number }
type Silk = { anchor: number; length: number; nodes: Knot[]; trail: Point[]; latest: number }
const knots = 32
const tick = 1 / 120
// Taper the linear density toward the free end. Store the share of a
// distance correction taken by the distal knot using its inverse mass.
const distalWeight = Array.from({ length: knots + 1 }, (_, i) => {
  const inverseMass = (j: number) => (j > 0 ? 1 / (1 - (0.72 * j) / knots) : 0)
  return i <= 1 ? 1 : inverseMass(i) / (inverseMass(i - 1) + inverseMass(i))
})

function cruise(t: number, h: number) {
  return { x: 750 + 108 * sin(2 * t), y: h * (0.415 - 0.175 * sin(3 * t + 0.42)) }
}

// One FABRIK pass walks either tip-to-base or base-to-tip. Restrict
// angular differences on the circle, including across the ±π branch cut.
function reach(
  points: Point[],
  start: number,
  end: number,
  step: 1 | -1,
  distance: number,
  limit: number,
  anchor: Point,
) {
  points[start].x = anchor.x
  points[start].y = anchor.y
  let angle = 0
  for (let i = start; i !== end; i += step) {
    const a = points[i],
      b = points[i + step]
    let next = Math.atan2(b.y - a.y, b.x - a.x)
    if (i !== start) {
      const turn = Math.atan2(sin(next - angle), cos(next - angle))
      next = angle + clamp(turn, -limit, limit)
    }
    angle = next
    b.x = a.x + distance * cos(angle)
    b.y = a.y + distance * sin(angle)
  }
}

function solve(
  points: Point[],
  root: Point,
  target: Point,
  h: number,
  bone: number,
  limit: number,
  time: number,
) {
  const n = points.length - 1
  if (hypot(target.x - root.x, target.y - root.y) >= n * bone) {
    // The least-error solution beyond the workspace is a straight chain.
    const a = Math.atan2(target.y - root.y, target.x - root.x)
    for (let i = 0; i <= n; i++) {
      points[i].x = root.x + i * bone * cos(a)
      points[i].y = root.y + i * bone * sin(a)
    }
    return
  }
  // Bias only the redundant degrees of freedom before projection. This
  // seeds an S-shaped rest posture and avoids a singular straight arm.
  for (let i = 1; i < n; i++) {
    const p = points[i],
      u = i / n
    const restX = root.x + (target.x - root.x) * u
    const restY =
      root.y +
      (target.y - root.y) * u -
      h * (0.21 * sin(tau * u) + 0.16 * sin(1.5 * tau * u + 0.66 * cos(time)) * sin(Math.PI * u))
    p.x += (restX - p.x) * 0.045
    p.y += (restY - p.y) * 0.045
    p.y += 0.58 * (clamp(p.y, 36, h - 38) - p.y)
  }
  for (let i = 0; i < 16; i++) {
    reach(points, n, 0, -1, bone, limit, target)
    reach(points, 0, n, 1, bone, limit, root)
    const tip = points[n]
    if ((tip.x - target.x) ** 2 + (tip.y - target.y) ** 2 < 0.04) break
  }
}

function seedSilk(anchor: number, p: Point, length: number): Silk {
  const nodes = Array.from({ length: knots + 1 }, (_, i) => {
    const u = i / knots,
      x = p.x + length * knots * 0.76 * u,
      y = p.y + length * knots * (0.43 * u + 0.18 * u * u)
    return { x, y, px: x, py: y }
  })
  const trail = Array.from({ length: 15 }, () => ({ x: nodes[knots].x, y: nodes[knots].y }))
  return { anchor, length, nodes, trail, latest: 0 }
}

// Damped position Verlet, followed by alternating distance constraints.
// The first node is kinematic, so its neighbor takes the full correction.
function integrate(
  silk: Silk,
  p: Point,
  gravity: number,
  wind: number,
  time: number,
  index: number,
  h: number,
) {
  const { nodes, length } = silk
  const air = Math.min(1, Math.abs(wind) * 1.4)
  nodes[0].x = p.x
  nodes[0].y = p.y
  for (let i = 1; i <= knots; i++) {
    const node = nodes[i]
    const { x, y } = node
    const u = i / knots
    const gust = sin(time * 2.1 + y * 0.027 + index) + 0.43 * sin(time * 4.9 + x * 0.038 - 0.8 * index)
    const lift = sin(time * 3.6 - 0.033 * x + index) + 0.6 * cos(time * 6.5 - y * 0.042)
    // A return flow near the floor and the walls lifts the silk before impact.
    const backwash = clamp((y - h * 0.67) / (0.29 * h), 0, 1)
    const side = clamp((x - 824) / 160, 0, 1) - clamp((176 - x) / 160, 0, 1)
    const vx = x - node.px,
      vy = y - node.py
    const ax = 950 * wind + air * gust * (350 + 510 * u) - side ** 3 * 4900 - 470 * side ** 2 * vx
    const ay = 980 * gravity + air * lift * (520 + 860 * u) - backwash ** 3 * 4600 - 470 * backwash ** 2 * vy
    // Reduced damping at the tapered end lets its existing velocity
    // carry it past the halted gripper, with no imposed oscillation.
    const retention = 0.988 + 0.0085 * u
    node.x = x + vx * retention + tick * tick * ax
    node.y = y + vy * retention + tick * tick * ay
    node.px = x
    node.py = y
    // Softly deflect loose ends at the edges of the instrument.
    if (node.y > h - 8 || node.y < 8) {
      node.y = clamp(node.y, 8, h - 8)
      node.py = node.y + 0.24 * (node.y - y)
    }
    if (node.x > 996 || node.x < 4) {
      node.x = clamp(node.x, 4, 996)
      node.px = node.x + 0.24 * (node.x - x)
    }
  }
  for (let it = 0; it < 9; it++) {
    // Bound curvature with a compliant second-neighbor distance. The
    // final projection is always an ordinary nearest-neighbor solve.
    if (it % 2 === 0)
      for (let j = 2; j <= knots; j++) {
        const a = nodes[j - 2],
          b = nodes[j - 1],
          c = nodes[j]
        const dx = (a.x + c.x) * 0.5 - b.x,
          dy = (a.y + c.y) * 0.5 - b.y
        const err = sqrt(dx * dx + dy * dy)
        if (err > length * 0.12) {
          const k = 0.52 * (1 - (length * 0.12) / err)
          b.x += k * dx
          b.y += k * dy
          if (j > 2) {
            a.x -= 0.5 * k * dx
            a.y -= 0.5 * k * dy
          }
          c.x -= 0.5 * k * dx
          c.y -= 0.5 * k * dy
        }
      }
    for (let j = 1; j <= knots; j++) {
      const i = it % 2 ? knots + 1 - j : j
      const a = nodes[i - 1],
        b = nodes[i]
      const dx = b.x - a.x,
        dy = b.y - a.y
      const error = 1 - length / sqrt(dx * dx + dy * dy + 0.000001)
      const distal = distalWeight[i] * error
      const proximal = error - distal
      a.x += proximal * dx
      a.y += proximal * dy
      b.x -= distal * dx
      b.y -= distal * dy
    }
  }
  // Tension-only strain limiting. During a fast sweep the ninth iteration
  // may still leave excess extension near the driver. A root-to-tip pass
  // caps it without constraining compression or overwriting previous positions.
  const maxSpan = length * 1.04
  for (let i = 1; i <= knots; i++) {
    const a = nodes[i - 1],
      b = nodes[i]
    const dx = b.x - a.x,
      dy = b.y - a.y
    const d2 = dx * dx + dy * dy
    if (d2 > maxSpan * maxSpan) {
      const fraction = maxSpan / sqrt(d2)
      b.x = a.x + dx * fraction
      b.y = a.y + dy * fraction
    }
  }
  // Time history is sampled after projection, at the solver's fixed cadence.
  silk.latest = (silk.latest + 1) % silk.trail.length
  const sample = silk.trail[silk.latest]
  sample.x = nodes[knots].x
  sample.y = nodes[knots].y
}

export default function FabrikVerletTentacle(props: FabrikVerletTentacleProps = {}) {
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

    let chain: Point[] = [],
      silks: Silk[] = []
    let lastHeight = 0,
      clock = 0,
      remainder = 0
    let target: Point = { x: 0, y: 0 }

    function draw(dt: number) {
      const {
        theme = 'light',
        links = 10,
        bendLimit = 54,
        gravity = 0.73,
        wind = 0.72,
        tracking = 9,
        showPath = false,
      } = current.current
      const dark = theme === 'dark'
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx.clearRect(0, 0, width, height)
      ctx.save()
      const scale = width / 1000,
        h = height / scale
      const n = clamp(Math.round(links), 8, 12)
      const root = { x: 81, y: h * 0.68 },
        sum = hypot(799, 0.37 * h)
      const length = sum / n,
        limit = (clamp(bendLimit, 5, 170) * tau) / 360
      const init = chain.length !== n + 1 || h !== lastHeight
      if (init) {
        lastHeight = h
        target = cruise(clock, h)
        chain = Array.from({ length: n + 1 }, (_, i) => ({
          x: root.x + ((target.x - root.x) * i) / n,
          y: root.y + ((target.y - root.y) * i) / n - h * 0.29 * sin((tau * i) / n),
        }))
        solve(chain, root, target, h, length, limit, clock)
        const reach = min(h * 0.62, 285)
        silks = [0.32, 0.61, 0.82, 1, 1, 1].map((u, i) => {
          const a = Math.round(n * u)
          return seedSilk(a, chain[a], (reach * [1.12, 0.88, 1, 0.76, 1.06, 1.3][i]) / knots)
        })
        for (let i = 0; i < 32; i++) {
          silks.forEach((s, j) => integrate(s, chain[s.anchor], gravity, wind, clock - (32 - i) * tick, j, h))
        }
      }
      remainder += dt
      const manual = pointer.x >= 0 && pointer.y >= 0
      while (remainder >= tick) {
        remainder -= tick
        clock += tick
        const goal = manual ? { x: pointer.x / scale, y: pointer.y / scale } : cruise(clock, h)
        const alpha = 1 - Math.exp(-tracking * tick)
        target.x += (goal.x - target.x) * alpha
        target.y += (goal.y - target.y) * alpha
        solve(chain, root, target, h, length, limit, clock)
        silks.forEach((s, j) => integrate(s, chain[s.anchor], gravity, wind, clock, j, h))
      }
      ctx.scale(scale, scale)
      const colors = dark
        ? ['#34eed3', '#2cbafa', '#6481ff', '#bf71ff', '#fa54b4', '#ff9856']
        : ['#009e99', '#018aca', '#2556e9', '#7c3aed', '#df2485', '#f56a1b']
      const ink = dark ? '#78b1ff' : '#2654a8'
      const edge = dark ? '#131a3d' : '#18366b'
      const size = clamp(length / 82, 0.79, 1.1)
      function circle(x: number, y: number, r: number) {
        ctx.beginPath()
        ctx.arc(x, y, r, 0, tau)
      }
      function line(color: string, weight: number) {
        ctx.strokeStyle = color
        ctx.lineWidth = weight
        ctx.stroke()
      }
      function roundRect(
        x: number,
        y: number,
        w: number,
        h: number,
        r: number,
        fill: string | CanvasGradient,
      ) {
        ctx.beginPath()
        // arcTo also covers embedded browsers without Path2D.roundRect.
        const radius = min(r, w / 2, h / 2)
        ctx.moveTo(x + radius, y)
        ctx.arcTo(x + w, y, x + w, y + h, radius)
        ctx.arcTo(x + w, y + h, x, y + h, radius)
        ctx.arcTo(x, y + h, x, y, radius)
        ctx.arcTo(x, y, x + w, y, radius)
        ctx.closePath()
        ctx.fillStyle = fill
        ctx.fill()
      }
      function gradient(x: number, y: number, u: number, v: number, stops: string[]) {
        const g = ctx.createLinearGradient(x, y, u, v)
        stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c))
        return g
      }
      function colorAt(i: number) {
        return colors[Math.floor((5 * i) / n)]
      }
      // Sparse metrology field and a polar scale around the fixed joint.
      ctx.fillStyle = ink + '29'
      for (let x = 20; x < 1000; x += 30)
        for (let y = (h % 30) / 2; y < h; y += 30) ctx.fillRect(x, y, 1.7, 1.7)
      const gauge = 52 * size
      circle(root.x, root.y, gauge)
      line(ink + '64', 1.2)
      for (let i = 0; i < 48; i++) {
        const a = (tau * i) / 48
        ctx.beginPath()
        const r = gauge + (i % 4 === 0 ? 10 : 5)
        ctx.moveTo(root.x + cos(a) * gauge, root.y + sin(a) * gauge)
        ctx.lineTo(root.x + cos(a) * r, root.y + sin(a) * r)
        line(ink + '80', i % 4 === 0 ? 1.8 : 1.1)
      }
      if (showPath) {
        ctx.setLineDash([4, 6])
        ctx.beginPath()
        for (let i = 0; i <= 240; i++) {
          const path = cruise((i * tau) / 240, h)
          ctx.lineTo(path.x, path.y)
        }
        line(ink + 'ad', 1.75)
        ctx.setLineDash([])
      }
      function ribbon(s: Silk, index: number) {
        const p = s.nodes,
          tone = colors[index]
        const head = p[0],
          last = p[knots]
        const a = gradient(head.x, head.y, last.x, last.y, [tone + 'dc', tone + '96', tone + '45'])
        // Motion blur follows measured positions and collapses at rest.
        const samples = s.trail
        const prior = (age: number) => samples[(s.latest + samples.length - age) % samples.length]
        const speed = hypot(last.x - prior(1).x, last.y - prior(1).y) / tick
        const glow = clamp((speed - 120) / 820, 0, 1)
        if (glow > 0) {
          ctx.save()
          ctx.lineCap = 'round'
          for (let j = 1; j < samples.length; j++) {
            const fade = 1 - j / samples.length
            ctx.globalAlpha = fade * glow * 0.62
            ctx.beginPath()
            ctx.moveTo(prior(j - 1).x, prior(j - 1).y)
            ctx.lineTo(prior(j).x, prior(j).y)
            line(tone, 1 + 4 * fade)
          }
          ctx.restore()
        }
        const left: Point[] = [],
          right: Point[] = []
        for (let i = 0; i <= knots; i++) {
          const curr = p[i],
            prev = p[max(0, i - 1)],
            next = p[min(knots, i + 1)]
          const dx = next.x - prev.x,
            dy = next.y - prev.y
          const u = i / knots
          const w =
            (12 * (1 - 0.88 * u) * (0.62 + 0.38 * cos(2.3 * clock - 6.1 * u + index))) /
            max(0.001, hypot(dx, dy))
          left.push({ x: curr.x - dy * w, y: curr.y + dx * w })
          right.push({ x: curr.x + dy * w, y: curr.y - dx * w })
        }
        ctx.beginPath()
        for (const q of left) ctx.lineTo(q.x, q.y)
        for (let i = knots; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y)
        ctx.closePath()
        ctx.fillStyle = a
        ctx.fill()
        line(tone + 'a7', 1.15)
        ctx.beginPath()
        for (const q of p) ctx.lineTo(q.x, q.y)
        line(tone + '21', 14)
        line(dark ? tone + 'bb' : '#ffffff92', 1.35)
        for (let i = 6; i <= knots; i += 6) {
          const at = (i + Math.floor(12 * clock)) % knots
          circle(p[at].x, p[at].y, 1.5)
          ctx.fillStyle = dark ? '#ffffff' : tone
          ctx.fill()
        }
        circle(last.x, last.y, 2.7 + 1.1 * glow)
        ctx.fillStyle = tone
        ctx.fill()
        circle(last.x, last.y, 1.25 + glow)
        ctx.fillStyle = '#ffffff'
        ctx.fill()
      }
      if (dark) ctx.globalCompositeOperation = 'lighter'
      silks.forEach(ribbon)
      ctx.globalCompositeOperation = 'source-over'

      const steel = dark
        ? ['#516485', '#e4faff', '#3f5c9a', '#293769', '#0f1c44', '#769be7']
        : ['#a6bde7', '#ffffff', '#e9f3ff', '#b5c9ea', '#7593ca', '#d6edff']
      // Rounded, telescoping actuator tubes with a colored inset channel.
      function actuator(i: number) {
        const a = chain[i],
          b = chain[i + 1],
          tone = colorAt(i)
        const length = hypot(b.x - a.x, b.y - a.y)
        const r = (18 - (7 * i) / n) * size
        ctx.save()
        ctx.translate(a.x, a.y)
        ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x))
        roundRect(0, 4 - r, length, 2 * r, r, edge + '24')
        roundRect(0, -r, length, 2 * r, r, gradient(0, -r, 0, r, steel))
        line(edge, 1.2)
        roundRect(length * 0.18, -r * 0.5, length * 0.64, r, 0.48 * r, edge)
        roundRect(
          length * 0.2,
          -r * 0.39,
          length * 0.6,
          0.78 * r,
          0.39 * r,
          gradient(0, -r * 0.4, 0, r * 0.4, [tone, '#f2ffff', tone, tone]),
        )
        for (let j = -1; j <= 1; j++) roundRect(length * 0.52 + j * 5, -r * 0.43, 2, r * 0.86, 1, edge + 'ac')
        ctx.restore()
      }
      for (let i = 0; i < n; ++i) actuator(i)

      function bearing(i: number) {
        const p = chain[i],
          q = chain[i === n ? n - 1 : i + 1],
          tone = colorAt(i)
        const r = (i === 0 ? 34 : i === n ? 19 : 25 - i * 0.89) * size
        ctx.save()
        ctx.translate(p.x, p.y)
        circle(0, 4, r + 2)
        ctx.fillStyle = edge + '32'
        ctx.fill()
        circle(0, 0, r)
        ctx.fillStyle = gradient(-r, -r, r, r, steel)
        ctx.fill()
        line(edge, 1.6)
        circle(0, 0, 0.81 * r)
        ctx.fillStyle = edge
        ctx.fill()
        line('#edf9ff', 0.9)
        const start = Math.atan2(q.y - p.y, q.x - p.x)
        for (let j = 0; j < 24; j++) {
          const a = start + (j * tau) / 24
          const len = r * (j % 6 ? 0.64 : 0.55)
          ctx.beginPath()
          ctx.moveTo(cos(a) * len, sin(a) * len)
          ctx.lineTo(cos(a) * r * 0.76, sin(a) * r * 0.76)
          line(j % 6 ? '#dceaff' : tone, j % 6 ? 1 : 2.8)
        }
        // On each stator the engraved reference points along the incoming
        // link. The colored arc directly measures relative joint rotation.
        if (i < n) {
          const prev = chain[max(i - 1, 0)]
          const reference = i === 0 ? 0 : Math.atan2(p.y - prev.y, p.x - prev.x)
          const bend = Math.atan2(sin(start - reference), cos(start - reference))
          ctx.beginPath()
          ctx.arc(0, 0, 0.91 * r, reference, reference + bend, bend < 0)
          line(tone, 2.4)
          ctx.beginPath()
          ctx.moveTo(0.81 * r * cos(reference), 0.81 * r * sin(reference))
          ctx.lineTo(r * cos(reference), r * sin(reference))
          line(edge, 1.65)
          circle(0.91 * r * cos(start), 0.91 * r * sin(start), 1.85)
          ctx.fillStyle = tone
          ctx.fill()
        }
        circle(0, 0, 0.5 * r)
        const lens = ctx.createRadialGradient(-r * 0.14, -r * 0.18, 0, 0, 0, r * 0.5)
        lens.addColorStop(0, '#ffffff')
        lens.addColorStop(0.54, tone)
        lens.addColorStop(1, edge)
        ctx.fillStyle = lens
        ctx.fill()
        line(tone, 2.5)
        ctx.restore()
      }
      for (let i = 0; i <= n; i++) bearing(i)
      // Show tracking error even when the goal is unreachable.
      if (manual || showPath) {
        ctx.setLineDash([4, 4])
        ctx.beginPath()
        ctx.moveTo(chain[n].x, chain[n].y)
        ctx.lineTo(target.x, target.y)
        line(ink, 1.4)
        ctx.setLineDash([])
        circle(target.x, target.y, 29)
        line(colors[5], 1.6)
        for (let j = 0; j < 4; j++) {
          const a = (tau * j) / 4
          ctx.beginPath()
          ctx.moveTo(target.x + cos(a) * 24, target.y + sin(a) * 24)
          ctx.lineTo(target.x + cos(a) * 36, target.y + sin(a) * 36)
          line(colors[5], 2.3)
        }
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
          metric: \`\${chain.length - 1} DOF · \${silks.length * knots} pts\`,
        })
        sampled = now
        frames = 0
      }
    }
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
      if (resized || runState === 'paused') draw(0)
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
