const n=`'use client'
import { useRef, useLayoutEffect } from 'react'

type Point = { x: number; y: number }
type Hazard = Point & { radius: number }
type Scene = { branches: number; guard: number; obstacles: Hazard[] }
export interface EmbodiedVlaAffordanceProps {
  theme?: 'light' | 'dark'
  lang?: 'zh' | 'en'
  runState?: 'active' | 'ambient' | 'paused'
  timeScale?: number
  maxDpr?: number
  speed?: number
  spread?: number
  drift?: number
  contours?: boolean
  dragMode?: 'auto' | 'hazard' | 'goal'
  data?: Scene[]
  action?: number
  onTelemetry?: (sample: { fps: number; metric: string }) => void
}

const initial: Scene = {
  branches: 12,
  guard: 16,
  obstacles: [
    { x: 340, y: 12, radius: 31 },
    { x: 416, y: -108, radius: 19 },
    { x: 265, y: 125, radius: 21 },
  ],
}
const { sin, cos, hypot, exp, PI, min, max, sqrt } = Math
const tau = PI * 2
const clamp = (x: number, a: number, b: number) => min(b, max(a, x))
const distance = (a: Point, b: Point) => hypot(a.x - b.x, a.y - b.y)
const mix = (a: Point, b: Point, t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })

// Solve h(a + t(b-a))=0 on the entire segment, including a thin crossing
// between samples. Conservative invalidation also covers a moved obstacle.
function firstContact(a: Point, b: Point, hazards: Hazard[], guard: number) {
  const u = b.x - a.x,
    v = b.y - a.y,
    A = u * u + v * v
  let first = Infinity
  for (const o of hazards) {
    const x = a.x - o.x,
      y = a.y - o.y
    const c = x * x + y * y - (o.radius + guard) ** 2
    if (c <= 0) return 0
    const B = u * x + v * y,
      D = B * B - A * c
    if (A > 0 && D >= 0 && B < 0) {
      const t = c / (-B + sqrt(D))
      if (t <= 1) first = min(first, t)
    }
  }
  return first
}
type Proposal = { path: Point[]; cut: boolean; cost: number }
function samplePolicy(
  from: Point,
  goal: Point,
  hazards: Hazard[],
  guard: number,
  seeds: number[],
  spread: number,
  heading: Point,
) {
  const length = max(0.001, distance(from, goal)),
    ux = (goal.x - from.x) / length,
    uy = (goal.y - from.y) / length
  const choices: Proposal[] = []
  let best: Proposal | undefined
  for (let j = 0; j < seeds.length; j++) {
    const bias = j === 0 ? 0 : ((j - 1 + seeds[j]) / (seeds.length - 1)) * 2 - 1
    const lateral = bias * min(162, length * 0.89) * spread
    const path = [from]
    let cost = 0,
      cut = false,
      prev = from
    for (let k = 1; k <= 36; k++) {
      const t = k / 36
      const s = sin(PI * t)
      const f = lateral * s * (1 + 0.38 * (seeds[j] - 0.5) * cos(PI * t))
      const p = mix(from, goal, t)
      p.x = clamp(p.x - uy * f, 150, 550)
      p.y = clamp(p.y + ux * f, -157, 157)
      const hit = firstContact(prev, p, hazards, guard)
      if (Number.isFinite(hit)) {
        path.push(mix(prev, p, hit))
        cut = true
        break
      }
      const ds = distance(prev, p)
      let margin = Infinity
      for (const h of hazards) margin = min(margin, distance(p, h) - h.radius - guard)
      cost += ds * (1 + 2 * exp(-margin / 13))
      if (k === 1 && ds > 0) cost += 17 * (1 - ((p.x - prev.x) * heading.x + (p.y - prev.y) * heading.y) / ds)
      path.push(p)
      prev = p
    }
    const candidate = { path, cut, cost }
    choices.push(candidate)
    if (!cut && (!best || cost < best.cost)) best = candidate
  }
  return { choices, best }
}

const project = (p: Point, z = 0) => ({ x: p.x - p.y * 0.27, y: 129 + 0.43 * p.y - z })
function elbow(a: Point, b: Point) {
  const r = distance(a, b),
    d = clamp(r, 12.001, 439.999),
    u = (b.x - a.x) / r,
    v = (b.y - a.y) / r
  const x = (226 ** 2 - 214 ** 2 + d * d) / (2 * d),
    y = sqrt(max(0, 226 ** 2 - x * x))
  return { x: a.x + u * x + v * y, y: a.y + v * x - u * y }
}

// March level sets of the *sum* of radial potentials; a crossing has a
// continuous interpolated position even on this coarse display lattice.
function field(ctx: CanvasRenderingContext2D, h: Hazard[], goal: Point, dark: boolean, show: boolean) {
  const w = 112,
    n = 69,
    dx = 5,
    dy = 5
  const values = new Float32Array((w + 1) * (n + 1))
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= w; i++) {
      const x = i * dx + 40,
        y = j * dy - 172
      let v = exp(-((x - goal.x) ** 2 + (y - goal.y) ** 2) / 6400)
      for (const o of h) v -= exp(-((x - o.x) ** 2 + (y - o.y) ** 2) / (4.7 * o.radius * o.radius))
      values[j * (w + 1) + i] = v
    }
  ctx.save()
  ctx.transform(1, 0, -0.27, 0.43, 0, 129)
  for (const [p, r, c] of [
    [goal, 142, dark ? '#13ffbf' : '#00aaac'],
    ...h.map((o) => [o, o.radius * 3.7, dark ? '#ff365d' : '#f35434']),
  ] as [Point, number, string][]) {
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r)
    g.addColorStop(0, c + '8c')
    g.addColorStop(0.45, c + '39')
    g.addColorStop(1, c + '00')
    ctx.fillStyle = g
    ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2)
  }
  if (show) {
    const levels = [-0.95, -0.8, -0.65, -0.5, -0.35, -0.21, -0.1, 0.08, 0.2, 0.34, 0.48, 0.62, 0.76, 0.9]
    const paths = levels.map(() => new Path2D())
    for (let j = 0; j < n; j++)
      for (let i = 0; i < w; i++) {
        const o = j * (w + 1) + i,
          a = values[o],
          b = values[o + 1],
          c = values[o + w + 2],
          d = values[o + w + 1]
        const low = min(a, b, c, d),
          high = max(a, b, c, d)
        for (let l = 0; l < levels.length; l++) {
          const v = levels[l]
          if (low > v || high < v) continue
          const x = 40 + i * dx,
            y = j * dy - 172,
            path = paths[l]
          let next = false
          const emit = (u: number, w: number) => {
            if (next) path.lineTo(u, w)
            else path.moveTo(u, w)
            next = !next
          }
          if (a < v !== b < v) emit(x + (dx * (v - a)) / (b - a), y)
          if (b < v !== c < v) emit(x + dx, y + (dy * (v - b)) / (c - b))
          if (c < v !== d < v) emit(x + (dx * (v - d)) / (c - d), y + dy)
          if (d < v !== a < v) emit(x, y + (dy * (v - a)) / (d - a))
        }
      }
    ctx.lineWidth = 1.1
    levels.forEach((v, i) => {
      ctx.strokeStyle = v < 0 ? (dark ? '#ff416e95' : '#f4572877') : dark ? '#42ebff99' : '#007ba590'
      ctx.stroke(paths[i])
    })
  }
  ctx.restore()
}

export default function EmbodiedVlaAffordance(props: EmbodiedVlaAffordanceProps = {}) {
  const ref = useRef<HTMLCanvasElement>(null),
    current = useRef(props),
    wake = useRef<() => void>(() => {})
  useLayoutEffect(() => {
    current.current = props
  })
  useLayoutEffect(() => {
    const canvas = ref.current!,
      c = canvas.getContext('2d')!
    const base = { x: 92, y: 56 },
      home = { x: 216, y: 27 }
    let goal = { x: 497, y: -24 },
      tool = { ...home },
      heading = { x: 1, y: 0 },
      returning = false,
      dwell = 0
    let t = 0,
      last = 0,
      raf = 0,
      deadline = 0,
      frames = 0,
      sample = 0,
      action = props.action
    let config: Scene | undefined,
      obs: Hazard[] = [],
      centers: Hazard[] = [],
      seeds: number[] = []
    let offset = { x: 0, y: 0 }
    let drag = -1,
      scale = 1,
      x0 = 0,
      y0 = 0,
      width = 0,
      height = 0,
      held = -1
    const reseed = () => {
      seeds = Array.from({ length: config!.branches }, () => Math.random())
    }
    const line = (a: Point, b: Point, color: string, w = 1) => {
      c.strokeStyle = color
      c.lineWidth = w
      c.beginPath()
      c.moveTo(a.x, a.y)
      c.lineTo(b.x, b.y)
      c.stroke()
    }
    const oval = (p: Point, r: number, fill: string, stroke: string, w = 1, aspect = 1) => {
      c.beginPath()
      c.ellipse(p.x, p.y, r, r * aspect, 0, 0, tau)
      if (fill) {
        c.fillStyle = fill
        c.fill()
      }
      if (stroke) {
        c.lineWidth = w
        c.strokeStyle = stroke
        c.stroke()
      }
    }
    const trace = (p: Point[], color: string, w: number) => {
      c.beginPath()
      for (const pt of p) {
        const q = project(pt, 2)
        c.lineTo(q.x, q.y)
      }
      c.lineWidth = w
      c.strokeStyle = color
      c.stroke()
    }
    const joint = (q: Point, r: number, core: string) => {
      oval(q, r + 1, '#172953', '#637fc3')
      oval(q, r - 2, '#90aed7', '#f0faff')
      oval(q, r - 4, '#152458', '#476fbe')
      for (let i = 0; i < 16; i++) {
        const a = (tau * i) / 16,
          dx = cos(a),
          dy = sin(a)
        line(
          { x: q.x + (r - 3) * dx, y: q.y + (r - 3) * dy },
          { x: q.x + (r - 1) * dx, y: q.y + (r - 1) * dy },
          '#354d81',
          0.8,
        )
      }
      oval(q, r * 0.43, core, '#bafaff', 1)
      oval({ x: q.x - 2, y: q.y - 2 }, r * 0.15, '#ffffffb5', '')
    }
    function frame(now: number) {
      const p = current.current,
        paused = p.runState === 'paused',
        ambient = p.runState === 'ambient'
      if (!paused) raf = requestAnimationFrame(frame)
      if (!width || !height || (ambient && now < deadline - 0.6)) return
      deadline = ambient ? max(now + 14, deadline + 1000 / 30) : 0
      const dt = !last || paused ? 0 : min(0.04, (now - last) / 1000) * (p.timeScale ?? 1)
      last = now
      t += dt
      const dpr = min(window.devicePixelRatio, p.maxDpr ?? (ambient ? 1.25 : 2))
      const w = max(1, Math.round(width * dpr)),
        h = max(1, Math.round(height * dpr))
      if (w !== canvas.width || h !== canvas.height) {
        canvas.width = w
        canvas.height = h
      }
      scale = min(width / 640, height / 226)
      x0 = (width - scale * 640) / 2
      y0 = (height - scale * 226) / 2
      const model = p.data?.[0] ?? initial
      if (config !== model) {
        config = model
        centers = model.obstacles.map((o) => ({ ...o }))
        obs = centers.map((o) => ({ ...o }))
        held = drag = -1
        reseed()
      }
      if (action !== p.action) {
        action = p.action
        reseed()
      }
      for (let i = 0; i < obs.length; i++) {
        const b = centers[i]
        obs[i] = {
          ...b,
          y: b.y + (held === i ? 0 : sin(t * 0.85 + i * 2.3) * (i === 0 ? 34 : 16) * (p.drift ?? 1)),
        }
      }
      const end = returning ? home : goal,
        clearance = model.guard
      const { choices, best } = samplePolicy(tool, end, obs, clearance, seeds, p.spread ?? 1, heading)
      const cut = choices.filter((v) => v.cut).length
      const gap = distance(tool, end)
      if (gap < 0.3) {
        dwell += dt
        if (dwell > 0.85) {
          returning = !returning
          dwell = 0
          reseed()
        }
      } else {
        dwell = 0
        if (best) {
          const step = min(gap, (p.speed ?? 65) * dt)
          let index = 1,
            travel = 0
          while (
            index < best.path.length - 1 &&
            travel + distance(best.path[index - 1], best.path[index]) < step
          ) {
            travel += distance(best.path[index - 1], best.path[index])
            index++
          }
          const a = best.path[index - 1],
            b = best.path[index]
          const next = mix(a, b, clamp((step - travel) / max(1e-7, distance(a, b)), 0, 1))
          if (step > 0 && firstContact(tool, next, obs, clearance) === Infinity) {
            const ds = distance(tool, next) || 1
            heading = { x: (next.x - tool.x) / ds, y: (next.y - tool.y) / ds }
            tool = next
          }
        } else if (dt > 0) {
          // If the operator places a barrier over the tool, only permit a
          // separating motion until the tool has left the envelope.
          const inside = obs.find((o) => distance(o, tool) <= o.radius + clearance)
          if (inside) {
            const r = distance(tool, inside)
            const u = r > 0 ? (tool.x - inside.x) / r : -1,
              v = r > 0 ? (tool.y - inside.y) / r : 0
            const step = min(95 * dt, inside.radius + clearance - r + 0.1)
            tool = { x: tool.x + u * step, y: tool.y + v * step }
          } else if (Math.floor(t * 3) !== Math.floor((t - dt) * 3)) reseed()
        }
      }
      c.resetTransform()
      c.clearRect(0, 0, w, h)
      c.setTransform(scale * dpr, 0, 0, scale * dpr, x0 * dpr, y0 * dpr)
      c.lineCap = 'round'
      c.lineJoin = 'round'
      const dark = p.theme === 'dark',
        en = p.lang === 'en'
      const grid = dark ? '#5780b83a' : '#3b77c832',
        blue = dark ? '#76bcff' : '#2059d8',
        green = dark ? '#39ffdc' : '#008679',
        red = dark ? '#ff526f' : '#ec442b'
      c.fillStyle = dark ? '#0a1224' : '#f3f8ff'
      c.fillRect(-x0 / scale, -y0 / scale, width / scale, height / scale)
      for (let x = 32; x < 620; x += 22) line(project({ x, y: -174 }), project({ x, y: 174 }), grid, 0.7)
      for (let y = -176; y <= 176; y += 22) line(project({ x: 30, y }), project({ x: 614, y }), grid, 0.7)
      field(c, obs, goal, dark, p.contours !== false)
      for (const o of obs) {
        const q = project(o),
          r = o.radius + clearance
        c.setLineDash([5, 3])
        oval(q, r, red + '0f', red, 1.35, 0.5)
        c.setLineDash([])
        oval(q, o.radius + 3, '#76264021', red + '66', 1, 0.5)
        const top = project(o, 17),
          g = c.createLinearGradient(q.x - o.radius, q.y, q.x + o.radius, q.y)
        g.addColorStop(0, '#9b1d42')
        g.addColorStop(0.28, '#ff8c53')
        g.addColorStop(0.66, '#f03843')
        g.addColorStop(1, '#ad1845')
        c.fillStyle = g
        c.beginPath()
        c.ellipse(q.x, q.y, o.radius, 0.5 * o.radius, 0, 0, PI)
        c.lineTo(q.x - o.radius, top.y)
        c.lineTo(q.x + o.radius, top.y)
        c.fill()
        oval(top, o.radius, dark ? '#7e183b' : '#ff776b', red, 1.1, 0.5)
        oval(top, o.radius - 4, '', '#fff6efbb', 1, 0.5)
        for (let k = -1; k <= 1; k++)
          line({ x: q.x + k * 5 - 2, y: top.y + 3 }, { x: q.x + k * 5 + 2, y: top.y - 3 }, '#fff9ed', 2)
      }
      const tg = project(goal)
      for (let i = 0; i < 3; i++) oval(tg, 21 + ((t * 18 + i * 9) % 27), '', green + '96', 1, 0.5)
      const lift = !returning && dwell > 0 ? sin((PI * dwell) / 0.85) * 15 : 0
      const block = project(goal, 17 + lift)
      for (let i = 0; i < 6; i++) {
        const a = (PI * i) / 3
        line(
          { x: block.x + cos(a) * 18, y: block.y + sin(a) * 9 },
          { x: block.x + cos(a) * 18, y: block.y + sin(a) * 9 + 14 },
          green,
          1,
        )
      }
      for (let h = 14; h >= 0; h -= 2) {
        c.beginPath()
        for (let j = 0; j < 6; j++) {
          const a = (j * PI) / 3
          c.lineTo(block.x + cos(a) * 18, block.y + h + sin(a) * 9)
        }
        c.closePath()
        c.fillStyle = h ? '#00828d' : dark ? '#38ffbd' : '#18d7ac'
        c.fill()
        c.strokeStyle = h ? green : '#c5fff6'
        c.stroke()
      }
      oval(block, 4, '#eaffff', '', 1, 0.48)
      for (const choice of choices) {
        if (choice === best) continue
        const col = choice.cut ? (dark ? '#ff995aa6' : '#de570f96') : dark ? '#72adffbd' : '#2c6aee99'
        trace(choice.path, col, 1.15)
        if (choice.cut) {
          const tip = project(choice.path[choice.path.length - 1], 2)
          oval(tip, 3.5, '#ffac2c', '#fff1c6', 1.1)
          line({ x: tip.x - 2, y: tip.y }, { x: tip.x + 2, y: tip.y }, '#8a2916', 1)
        }
      }
      if (best) {
        trace(best.path, green + '44', 10)
        trace(best.path, green, 3.3)
        c.setLineDash([7, 15])
        c.lineDashOffset = -t * 70
        trace(best.path, '#ddffff', 1.8)
        c.setLineDash([])
        c.lineDashOffset = 0
      }
      const wrist = { x: tool.x - 18, y: tool.y },
        el = elbow(base, wrist)
      const a = project(base, 28),
        b = project(el, 19),
        d = project(wrist, 22 + lift)
      oval(project(base), 35, '#2c4c8130', '#647eb6', 1, 0.5)
      for (let i = 0; i < 14; i += 2) oval(project(base, i), 29, '#203964', '#6496e4', 1, 0.5)
      for (const pair of [
        [a, b],
        [b, d],
      ]) {
        const [u, v] = pair
        line({ x: u.x + 4, y: u.y + 21 }, { x: v.x + 4, y: v.y + 20 }, '#12356725', 20)
        line(u, v, '#10295e', 18)
        line(u, v, dark ? '#2773eb' : '#628eef', 15)
        line({ x: u.x, y: u.y - 2 }, { x: v.x, y: v.y - 2 }, dark ? '#91defb' : '#f0f6ff', 8)
        line(mix(u, v, 0.22), mix(u, v, 0.78), blue, 3.5)
        line(mix(u, v, 0.26), mix(u, v, 0.42), '#69ffdf', 2)
      }
      joint(a, 23, blue)
      joint(b, 17, blue)
      joint(d, 11, green)
      const opening = 14 - min(1, dwell * 6) * 7
      for (const sign of [-1, 1]) {
        const u = { x: d.x + 12, y: d.y + sign * opening },
          v = { x: u.x + 15, y: u.y - sign * 1.5 }
        line(d, u, '#1b345b', 5)
        line(u, v, '#1b345b', 5)
        line(u, v, green, 2)
      }
      const tip = project(tool, 2)
      line({ x: tip.x, y: d.y }, tip, green, 1.1)
      oval(tip, 3, green, '#efffff')
      const size = scale < 0.68 ? 15 : 11.5
      c.font = '600 ' + size + 'px ui-monospace,Consolas,monospace'
      const tag = (x: number, y: number, label: string, color: string) => {
        const w = c.measureText(label).width + 18
        c.fillStyle = dark ? '#101a32ec' : '#ffffffeb'
        c.beginPath()
        c.roundRect(x, y, w, size + 10, 6)
        c.fill()
        c.fillStyle = color
        c.fillText(label, x + 9, y + size + 2)
      }
      tag(
        14,
        194,
        (en ? 'ROLLOUTS ' : '候选 ') + choices.length + '  /  ' + (en ? 'CLIPPED ' : '截断 ') + cut,
        blue,
      )
      tag(
        484,
        7,
        !best ? (en ? 'HOLD' : '避障等待') : returning ? (en ? 'RETURN' : '回程') : en ? 'GRASP' : '抓取',
        best ? green : red,
      )
      const phase = returning ? 'return' : 'grasp'
      if (canvas.dataset.clipped !== String(cut)) canvas.dataset.clipped = String(cut)
      if (canvas.dataset.rollouts !== String(choices.length)) canvas.dataset.rollouts = String(choices.length)
      if (canvas.dataset.feasible !== String(!!best)) canvas.dataset.feasible = String(!!best)
      if (canvas.dataset.phase !== phase) canvas.dataset.phase = phase
      if (drag !== -1) canvas.dataset.drag = drag === -2 ? 'goal' : 'obstacle'
      if (!paused) {
        if (!sample) sample = now
        frames++
        if (now - sample >= 500) {
          p.onTelemetry?.({
            fps: Math.round((frames * 1000) / (now - sample)),
            metric: choices.length + ' PATH · ' + cut + ' CUT',
          })
          frames = 0
          sample = now
        }
      }
    }
    const cursor = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect(),
        y = ((e.clientY - box.top - y0) / scale - 129) / 0.43
      return { x: (e.clientX - box.left - x0) / scale + y * 0.27, y }
    }
    const move = (e: PointerEvent) => {
      if (drag === -1) return
      const pt = cursor(e)
      pt.x += offset.x
      pt.y += offset.y
      if (drag === -2) {
        goal = { x: clamp(pt.x, 230, 513), y: clamp(pt.y, -100, 137) }
        const dst = distance(goal, base)
        if (dst > 449) goal = mix(base, goal, 449 / dst)
        returning = false
      } else {
        centers[drag] = { x: clamp(pt.x, 170, 535), y: clamp(pt.y, -140, 140), radius: centers[drag].radius }
        held = drag
      }
      if (current.current.runState === 'paused') wake.current()
    }
    const down = (e: PointerEvent) => {
      if (!obs.length) return
      const prefs = current.current,
        pt = cursor(e)
      let near = Infinity
      obs.forEach((o, i) => {
        const r = distance(o, pt)
        if (r < near) {
          near = r
          drag = i
        }
      })
      if (prefs.dragMode === 'goal' || (prefs.dragMode !== 'hazard' && distance(pt, goal) < near)) drag = -2
      const grab = drag === -2 ? goal : obs[drag]
      offset = distance(pt, grab) < 65 ? { x: grab.x - pt.x, y: grab.y - pt.y } : { x: 0, y: 0 }
      canvas.setPointerCapture(e.pointerId)
      move(e)
    }
    const up = () => {
      drag = -1
    }
    wake.current = () => {
      cancelAnimationFrame(raf)
      last = deadline = sample = frames = 0
      if (current.current.runState === 'paused') frame(performance.now())
      else raf = requestAnimationFrame(frame)
    }
    const observer = new ResizeObserver(([entry]) => {
      width = entry.contentRect.width
      height = entry.contentRect.height
      wake.current()
    })
    observer.observe(canvas)
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('lostpointercapture', up)
    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
      wake.current = () => {}
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('lostpointercapture', up)
    }
  }, [])
  useLayoutEffect(() => wake.current(), [props.runState, props.theme, props.maxDpr])
  useLayoutEffect(() => {
    if (current.current.runState === 'paused') wake.current()
  }, [props.data, props.lang, props.contours, props.spread, props.drift, props.action])
  return (
    <canvas
      ref={ref}
      lang={props.lang === 'en' ? 'en' : 'zh-CN'}
      style={{ display: 'block', width: '100%', height: '100%', touchAction: 'none', cursor: 'grab' }}
    />
  )
}
`;export{n as default};
