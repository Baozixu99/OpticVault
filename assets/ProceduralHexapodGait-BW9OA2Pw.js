const n=`'use client'
import { useLayoutEffect, useRef } from 'react'

export interface ProceduralHexapodGaitProps {
  theme?: 'light' | 'dark'
  lang?: 'zh' | 'en'
  runState?: 'active' | 'ambient' | 'paused'
  timeScale?: number
  maxDpr?: number
  cadence?: number
  lift?: number
  stride?: number
  duty?: number
  terrain?: number
  diagnostics?: boolean
  onTelemetry?: (stats: { fps: number; metric: string }) => void
}

type V = { x: number; y: number; z: number }
const { max, min, hypot, sin, cos, PI, sqrt, atan2, floor, exp } = Math
const tau = 2 * PI,
  clamp = (x: number, lo: number, hi: number) => max(lo, min(x, hi))
const sum = (a: V, b: V): V => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z })
const diff = (a: V, b: V): V => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z })
const times = (a: V, t: number): V => ({ x: a.x * t, y: a.y * t, z: a.z * t })
const norm = (a: V) => hypot(a.x, a.y, a.z)
const unit = (a: V) => times(a, 1 / max(1e-9, norm(a)))
const dot = (a: V, b: V) => a.x * b.x + a.y * b.y + a.z * b.z
const cross = (a: V, b: V): V => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
})

// Skew to the triangular simplex lattice and blend three compact kernels.
function simplex(x: number, y: number) {
  const F = (sqrt(3) - 1) / 2,
    G = (3 - sqrt(3)) / 6
  const s = (x + y) * F,
    i = floor(x + s),
    j = floor(y + s)
  const a = x - i + (i + j) * G,
    b = y - j + (i + j) * G
  const u = a > b ? 1 : 0,
    v = 1 - u
  function kernel(i: number, j: number, x: number, y: number) {
    const r = 0.5 - x * x - y * y
    if (r < 0) return 0
    let hash = Math.imul(i, 0x1f123bb5) ^ Math.imul(j, 0x5f356495)
    hash = Math.imul(hash ^ (hash >>> 15), 0x7feb352d)
    const angle = (((hash ^ (hash >>> 13)) & 7) * PI) / 4
    return r * r * r * r * (cos(angle) * x + sin(angle) * y)
  }
  return (
    88 *
    (kernel(i, j, a, b) +
      kernel(i + u, j + v, a - u + G, b - v + G) +
      kernel(i + 1, j + 1, a - 1 + 2 * G, b - 1 + 2 * G))
  )
}
function ground(x: number, y: number, h: number) {
  return h * (simplex(x / 172 + 4.12, y / 172 - 1.3) + 0.23 * simplex(x / 67 - 0.3, y / 67 + 1.8))
}

// Least squares z = ax + by + c, centred at the actual support centroid.
function fitPlane(contacts: V[]) {
  const mean = times(contacts.reduce(sum, { x: 0, y: 0, z: 0 }), 1 / contacts.length)
  let xx = 0,
    xy = 0,
    yy = 0,
    xz = 0,
    yz = 0
  for (const p of contacts) {
    const { x, y, z } = diff(p, mean)
    xx += x * x
    xy += x * y
    yy += y * y
    xz += x * z
    yz += y * z
  }
  const det = max(1e-6, xx * yy - xy * xy),
    a = (xz * yy - yz * xy) / det,
    b = (yz * xx - xz * xy) / det
  return { a, b, c: mean.z - a * mean.x - b * mean.y }
}
const femur = 55,
  tibia = 66,
  coxa = 17
function legIK(root: V, foot: V, up: V) {
  const delta = diff(foot, root)
  const yaw = unit(diff(delta, times(up, dot(delta, up))))
  const hip = sum(root, times(yaw, coxa)),
    r = diff(foot, hip),
    axis = unit(r)
  const bend = unit(diff(up, times(axis, dot(axis, up))))
  const d = clamp(norm(r), tibia - femur + 1e-6, femur + tibia - 1e-6)
  const angle = Math.acos(clamp((femur * femur + d * d - tibia * tibia) / (2 * femur * d), -1, 1))
  const knee = sum(hip, sum(times(axis, femur * cos(angle)), times(bend, femur * sin(angle))))
  const torque = hypot(foot.x - knee.x, foot.y - knee.y) / tibia
  return { root, hip, knee, foot, torque }
}

type Step = { planted: boolean; anchor: V; start: V; end: V; foot: V; phase: number; age: number; at: number }
function walker() {
  let x = 0,
    y = 0,
    z = 50,
    theta = 0,
    a = 0,
    b = 0,
    cycle = 0,
    relief = -1
  const legs: Step[] = []
  const origin = () => ({ x, y, z })
  function target(i: number, advance: number, h: number) {
    const f = 1 - (i % 3),
      l = i < 3 ? -1 : 1
    const dx = f * 82 + advance,
      dy = l * (f === 0 ? 91 : 72)
    const X = x + dx * cos(theta) - dy * sin(theta),
      Y = y + dy * cos(theta) + dx * sin(theta)
    return { x: X, y: Y, z: ground(X, Y, h) }
  }
  function advance(dt: number, p: ProceduralHexapodGaitProps, desired: number) {
    const duty = p.duty ?? 0.62,
      freq = p.cadence ?? 1.15,
      stride = p.stride ?? 44,
      h = p.terrain ?? 19
    const speed = stride * freq
    // Limit the turn per stride, including very slow gaits. Planted legs
    // must not be twisted past their reach before they can take another step.
    const yawRate = min(0.7, 0.43 * freq)
    theta += clamp(desired - theta, -yawRate, yawRate) * dt
    x += cos(theta) * dt * speed
    y += sin(theta) * dt * speed
    cycle += dt * freq
    for (let i = 0; i < 6; i++) {
      const phase = (cycle + (i % 2) * 0.5) % 1
      if (!legs[i] || relief !== h) {
        const point = target(i, stride * (duty * 0.5 - phase), h)
        legs[i] = {
          planted: true,
          anchor: point,
          start: point,
          end: point,
          foot: point,
          phase,
          age: 2,
          at: duty,
        }
      }
      const leg = legs[i]
      leg.age += dt
      if (phase < duty) {
        if (!leg.planted) {
          leg.anchor = leg.end
          leg.age = 0
        }
        // World-space anchor stays immutable until takeoff. Moving the camera
        // or tilting the body never changes a contact point.
        leg.foot = leg.anchor
        leg.planted = true
      } else {
        if (leg.planted) {
          leg.start = leg.anchor
          leg.end = target(i, stride * (1 - phase + duty * 0.5), h)
          leg.at = phase
        }
        leg.planted = false
        const s = clamp((phase - leg.at) / (1 - leg.at), 0, 1)
        const r = s * s * (3 - 2 * s)
        const foot = sum(leg.start, times(diff(leg.end, leg.start), r))
        foot.z = max(foot.z, ground(foot.x, foot.y, h)) + 4 * s * (1 - s) * (p.lift ?? 23)
        leg.foot = foot
      }
      leg.phase = phase
    }
    const supports = legs.filter((l) => l.planted).map((l) => l.anchor)
    const plane = fitPlane(supports)
    const damping = relief !== h ? 1 : 1 - exp(-dt * 13)
    a += (plane.a - a) * damping
    b += (plane.b - b) * damping
    z += (plane.c + plane.a * x + plane.b * y + 51 - z) * damping
    relief = h
    const up = unit({ x: -a, y: -b, z: 1 })
    const forward = unit({ x: cos(theta), y: sin(theta), z: a * cos(theta) + b * sin(theta) })
    const side = cross(up, forward)
    function mount(dx: number, dy: number, dz: number) {
      return sum(origin(), sum(times(forward, dx), sum(times(side, dy), times(up, dz))))
    }
    // Project the chassis, never a contact, into the intersection of the
    // six reach volumes. Translation does not disturb the support-plane fit.
    const shift = { x: 0, y: 0, z: 0 }
    const sites = legs.map((_, i) => mount((1 - (i % 3)) * 36, (i < 3 ? -1 : 1) * 17, 0))
    for (let k = 0; k < 16; k++) {
      let error = 0
      for (let i = 0; i < 6; i++) {
        const aim = diff(legs[i].foot, sum(sites[i], shift))
        const horizontal = unit(diff(aim, times(up, dot(aim, up))))
        const delta = diff(aim, times(horizontal, coxa))
        const d = norm(delta),
          excess = d - clamp(d, tibia - femur + 0.001, femur + tibia - 0.001)
        if (Math.abs(excess) < 1e-8) continue
        const move = times(unit(delta), excess)
        shift.x += move.x
        shift.y += move.y
        shift.z += move.z
        error = max(error, Math.abs(excess))
      }
      if (error < 1e-8) break
    }
    const chains = legs.map((leg, i) => legIK(sum(sites[i], shift), leg.foot, up))
    return {
      origin: origin(),
      theta,
      chains,
      legs,
      mount: (dx: number, dy: number, dz: number) => sum(mount(dx, dy, dz), shift),
      phase: cycle % 1,
      pitch: atan2(forward.z, hypot(forward.x, forward.y)),
      roll: atan2(side.z, hypot(side.x, side.y)),
    }
  }
  return { advance }
}

type Q = { x: number; y: number; s: number }
export default function ProceduralHexapodGait(props: ProceduralHexapodGaitProps = {}) {
  const ref = useRef<HTMLCanvasElement>(null),
    input = useRef(props),
    wake = useRef<() => void>(() => {})
  useLayoutEffect(() => {
    input.current = props
  })
  useLayoutEffect(() => {
    const canvas = ref.current!,
      c = canvas.getContext('2d')!,
      model = walker()
    let last = 0,
      deadline = 0,
      raf = 0,
      width = 0,
      height = 0,
      frames = 0,
      sample = 0,
      clock = 0,
      desired = 0
    let pointer: { x: number; y: number } | null = null
    let scale = 1,
      ox = 0,
      oy = 0
    const move = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect()
      pointer = { x: (e.clientX - r.left - ox) / scale, y: (e.clientY - r.top - oy) / scale }
    }
    const leave = () => {
      pointer = null
    }
    const line = (a: Q, b: Q, col: string | CanvasGradient, w: number) => {
      c.strokeStyle = col
      c.lineWidth = w
      c.beginPath()
      c.moveTo(a.x, a.y)
      c.lineTo(b.x, b.y)
      c.stroke()
    }
    const circle = (q: Q, r: number, fill: string, stroke = '', w = 1) => {
      c.beginPath()
      c.arc(q.x, q.y, r * q.s, 0, tau)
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
    const polygon = (points: Q[], fill: string, stroke = '', w = 1) => {
      c.beginPath()
      for (const q of points) c.lineTo(q.x, q.y)
      c.closePath()
      c.fillStyle = fill
      c.fill()
      if (stroke) {
        c.strokeStyle = stroke
        c.lineWidth = w
        c.stroke()
      }
    }
    function frame(now: number) {
      const p = input.current,
        paused = p.runState === 'paused',
        ambient = p.runState === 'ambient'
      if (!paused) raf = requestAnimationFrame(frame)
      if (!width || !height || (ambient && now < deadline - 0.4)) return
      deadline = ambient ? max(now + 14, deadline + 1000 / 30) : 0
      const dt = !last || paused ? 0 : min(0.05, (now - last) / 1000) * (p.timeScale ?? 1)
      last = now
      clock += dt
      const dpr = min(devicePixelRatio, p.maxDpr ?? (ambient ? 1.25 : 2)),
        w = Math.round(width * dpr),
        h = Math.round(height * dpr)
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      scale = min(width / 522, height / 225)
      ox = (width - 640 * scale) * 0.5
      oy = (height - 225 * scale) * 0.5
      if (pointer && !ambient) desired = clamp(atan2(pointer.y - 122, (pointer.x - 320) * 0.49), -1.22, 1.22)
      else desired = 0.28 * sin(clock * 0.51)
      const n = max(1, Math.ceil(dt * 120))
      let state = model.advance(dt / n, p, desired)
      for (let i = 1; i < n; i++) state = model.advance(dt / n, p, desired)
      const { origin, legs, mount, chains } = state
      const relief = p.terrain ?? 19,
        dark = p.theme === 'dark',
        en = p.lang === 'en'
      const project = (pt: V): Q => {
        const x = pt.x - origin.x,
          y = pt.y - origin.y,
          z = pt.z - origin.z + 51
        const u = x * 0.972 - y * 0.235,
          v = y * 0.972 + x * 0.235
        const s = (1.15 * 770) / max(350, 770 - v * 0.88 - z * 0.43)
        return { x: 320 + u * s, y: 138 + (0.39 * v - 0.878 * z) * s, s }
      }
      const at = (x: number, y: number, z: number) => project(mount(x, y, z))
      c.resetTransform()
      const bg = c.createLinearGradient(0, 0, 0, h)
      bg.addColorStop(0, dark ? '#071020' : '#fcfeff')
      bg.addColorStop(1, dark ? '#0b1d37' : '#e5f0ff')
      c.fillStyle = bg
      c.fillRect(0, 0, w, h)
      c.setTransform(dpr * scale, 0, 0, dpr * scale, ox * dpr, oy * dpr)
      c.lineCap = 'round'
      c.lineJoin = 'round'
      const cyan = dark ? '#1dffdb' : '#00a397',
        blue = dark ? '#6cbbff' : '#245fe0',
        orange = dark ? '#ff9952' : '#ed5520'
      const grid = dark ? '#38cfff' : '#4980e6'
      const mesh = 20
      const lattice: Q[][] = []
      for (let j = -19; j <= 11; j++) {
        const row: Q[] = [],
          y = (floor(origin.y / mesh) + j) * mesh
        for (let i = -22; i <= 22; i++) {
          const x = (floor(origin.x / mesh) + i) * mesh
          const z = ground(x, y, relief)
          row.push(project({ x, y, z }))
        }
        lattice.push(row)
      }
      let prev: Q[] | undefined
      for (const row of lattice) {
        for (let i = 0; i < row.length; i++) {
          const q = row[i]
          if (
            q.x < ox / -scale - 65 ||
            q.x > 640 + ox / scale + 65 ||
            q.y < -55 - oy / scale ||
            q.y > 290 + oy / scale
          )
            continue
          if (prev && i) {
            const tilt = (q.y - row[i - 1].y) / max(0.1, q.x - row[i - 1].x)
            const color = tilt > 0.1 ? (dark ? '#148cef' : '#3170f2') : dark ? '#14ffd2' : '#00bdab'
            c.globalAlpha = clamp(0.085 - tilt * 0.13, 0.025, 0.19)
            polygon([prev[i - 1], prev[i], q, row[i - 1]], color)
          }
          c.globalAlpha = clamp(0.26 + q.y / 1400, 0.08, 0.45)
          if (prev) line(prev[i], q, grid, 0.75)
          if (i) line(row[i - 1], q, grid, 0.75)
          if (!(i % 2)) circle(q, 0.95, grid)
        }
        prev = row
      }
      c.globalAlpha = 1
      c.save()
      c.translate(320, 139)
      c.scale(1, 0.37)
      const shadow = c.createRadialGradient(0, 0, 0, 0, 0, 123)
      shadow.addColorStop(0, dark ? '#020512de' : '#19397669')
      shadow.addColorStop(1, '#22396400')
      c.fillStyle = shadow
      c.fillRect(-130, -130, 260, 260)
      c.restore()
      const ordered = [0, 1, 2, 3, 4, 5].sort((i, j) => project(legs[i].foot).s - project(legs[j].foot).s)
      for (const leg of legs) {
        if (leg.age > 0.63) continue
        c.globalAlpha = 1 - leg.age / 0.63
        for (let k = 0; k < 2; k++) {
          const r = leg.age * (k ? 34 : 59) + 3
          c.beginPath()
          for (let i = 0; i <= 32; i++) {
            const a = (i * PI) / 16,
              x = leg.anchor.x + r * cos(a),
              y = leg.anchor.y + r * sin(a)
            const q = project({ x, y, z: ground(x, y, relief) + 0.3 })
            c.lineTo(q.x, q.y)
          }
          c.strokeStyle = cyan
          c.lineWidth = 1.4
          c.stroke()
        }
      }
      c.globalAlpha = 1
      const bearing = (q: Q, r: number, col: string) => {
        circle(q, r, '#0a234d', dark ? '#67d2ff' : '#4477ce', 1.2)
        circle(q, r * 0.76, '#435e8b', '#d5eeff', 0.9)
        circle(q, r * 0.49, col, '#0e3166', 1)
        circle({ ...q, x: q.x - 0.9, y: q.y - 1 }, r * 0.2, '#dcffff')
      }
      function strut(a: Q, b: Q, w: number, col: string) {
        const dx = b.x - a.x,
          dy = b.y - a.y,
          len = hypot(dx, dy) || 1
        const nx = -dy / len,
          ny = dx / len
        const q = (t: number, d: number): Q => ({
          x: a.x + dx * t + nx * d,
          y: a.y + dy * t + ny * d,
          s: a.s,
        })
        line(a, b, '#12274f', w + 1)
        line(q(0.08, 0), q(0.87, 0), col, w - 1)
        line(q(0.09, -w * 0.19), q(0.75, -w * 0.19), '#dcf5ff', w * 0.25)
        line(q(0.24, w * 0.16), q(0.62, w * 0.16), '#08285b', 1.8)
        for (let i = 0; i < 3; i++)
          line(q(0.71 + i * 0.06, w * 0.38), q(0.71 + i * 0.06, -w * 0.38), '#31588d', 1)
      }
      const drawLeg = (i: number) => {
        const chain = chains[i],
          l = legs[i]
        const r = project(chain.root),
          a = project(chain.hip),
          b = project(chain.knee),
          f = project(chain.foot)
        const col = l.planted ? cyan : orange
        strut(r, a, 10, blue)
        strut(a, b, 10, blue)
        strut(b, f, 7, col)
        bearing(a, 5, col)
        bearing(b, 6.4, col)
        circle(f, 3.6, '#113169', col, 1.3)
        if (l.planted) circle(f, 5.5, '', cyan, 0.8)
        if (p.diagnostics) {
          c.beginPath()
          c.arc(b.x, b.y, 12, PI, PI + chain.torque * PI)
          c.strokeStyle = orange
          c.lineWidth = 2.25
          c.stroke()
        }
      }
      ordered.slice(0, 3).forEach(drawLeg)
      const plate = (z: number, s: number) =>
        [
          [-49, -12],
          [-33, -24],
          [29, -24],
          [48, -15],
          [54, 0],
          [48, 15],
          [29, 24],
          [-33, 24],
          [-49, 12],
        ].map(([x, y]) => at(x * s, y * s, z))
      polygon(plate(-9, 1.04), '#10203e', '#2667d9', 1.2)
      polygon(plate(-4, 1.01), blue, cyan, 1.5)
      polygon(plate(0, 1), '#16284c', '#739ede', 1)
      polygon(plate(7, 1), dark ? '#3052ac' : '#9cc1ff', '#e1f6ff', 1.6)
      polygon(plate(10, 0.89), dark ? '#21366d' : '#e8f6ff', blue, 1.3)
      for (let j = -2; j <= 2; j++) line(at(-26 + j * 5, -12, 12), at(-26 + j * 5, 12, 12), '#173063', 2.7)
      for (const s of [-1, 1]) {
        line(at(-19, 18 * s, 11), at(22, 18 * s, 11), cyan, 2.2)
        line(at(9, 9 * s, 12), at(19, 0, 12), blue, 3)
        line(at(-1, 9 * s, 12), at(9, 0, 12), blue, 3)
      }
      const head = at(39, 0, 15)
      polygon([at(27, -16, 8), at(48, -12, 8), at(49, 13, 8), at(27, 16, 8)], '#0f2456', '#5d87e6')
      line(at(41, -10, 13), at(41, 10, 13), '#31f3db', 3)
      bearing(head, 6, cyan)
      ordered.slice(3).forEach(drawLeg)
      if (pointer && !ambient) {
        const target = { ...pointer, s: 1 }
        c.setLineDash([3, 5])
        line(head, target, orange, 1.2)
        c.setLineDash([])
        circle(target, 10, '', orange, 1)
        circle(target, 3, orange)
      }
      const opacity = scale < 0.7 ? 1.25 : 1
      c.font = '600 ' + 11 * opacity + 'px ui-monospace,Consolas,monospace'
      const left = max(12, -ox / scale + 8)
      const label = (x: number, y: number, txt: string) => {
        const w = c.measureText(txt).width + 14
        c.fillStyle = dark ? '#111c32ee' : '#ffffffdf'
        c.beginPath()
        c.roundRect(x, y, w, 20, 5)
        c.fill()
        c.fillStyle = dark ? '#c6e2ff' : '#234677'
        c.fillText(txt, x + 7, y + 14)
      }
      for (let i = 0; i < 2; i++) {
        label(left, 10 + i * 22, i ? 'R1 L2 R3' : 'L1 R2 L3')
        const barX = left + 76 * opacity
        line(
          { x: barX, y: 20 + i * 22, s: 1 },
          { x: barX + 46, y: 20 + i * 22, s: 1 },
          dark ? '#284469' : '#c8d7ec',
          5,
        )
        line(
          { x: barX, y: 20 + i * 22, s: 1 },
          { x: barX + 46 * legs[i].phase, y: 20 + i * 22, s: 1 },
          legs[i].planted ? cyan : orange,
          5,
        )
      }
      if (p.diagnostics) {
        // Place torque readouts in rails, clear of the moving chassis. Sort
        // each set by elevation to keep the leader lines from crossing.
        const tips = chains
          .map(({ knee, torque }, i) => ({ pos: project(knee), torque, i }))
          .sort((a, b) => a.pos.x - b.pos.x)
        for (const offset of [0, 3]) {
          tips
            .slice(offset, offset + 3)
            .sort((a, b) => a.pos.y - b.pos.y)
            .forEach(({ pos, torque, i }, row) => {
              const text = (i < 3 ? 'L' : 'R') + ((i % 3) + 1) + ' · ' + Math.round(100 * torque) + '%'
              const size = c.measureText(text).width + 14
              const x = offset === 0 ? left : 640 - left - size,
                y = 68 + row * 38
              const pin = { x: offset === 0 ? x + size : x, y: y + 10, s: 1 }
              const col = legs[i].planted ? cyan : orange
              line(pin, pos, col + '90', 0.8)
              label(x, y, text)
              circle(pin, 2.6, col)
            })
        }
        label(
          left,
          197,
          (en ? 'Pitch ' : '俯仰 ') +
            ((state.pitch * 180) / PI).toFixed(1) +
            '°  ' +
            (en ? 'Roll ' : '横滚 ') +
            ((state.roll * 180) / PI).toFixed(1) +
            '°',
        )
      }
      const support = legs.map((l) => (l.planted ? '1' : '0')).join('')
      if (canvas.dataset.support !== support) canvas.dataset.support = support
      if (p.diagnostics) {
        canvas.dataset.feet = JSON.stringify(legs.map((l) => l.foot))
        canvas.dataset.heading = state.theta.toFixed(4)
      }
      if (!paused) {
        if (!sample) sample = now
        frames++
        if (now - sample >= 500) {
          p.onTelemetry?.({
            fps: Math.round((frames * 1000) / (now - sample)),
            metric: '6 IK · ' + legs.filter((l) => l.planted).length + ' ST',
          })
          frames = 0
          sample = now
        }
      }
    }
    wake.current = () => {
      cancelAnimationFrame(raf)
      last = deadline = sample = frames = 0
      if (input.current.runState === 'paused') frame(performance.now())
      else raf = requestAnimationFrame(frame)
    }
    const ro = new ResizeObserver(([e]) => {
      width = e.contentRect.width
      height = e.contentRect.height
      wake.current()
    })
    ro.observe(canvas)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerdown', move)
    canvas.addEventListener('pointerleave', leave)
    canvas.addEventListener('pointercancel', leave)
    return () => {
      ro.disconnect()
      cancelAnimationFrame(raf)
      wake.current = () => {}
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerdown', move)
      canvas.removeEventListener('pointerleave', leave)
      canvas.removeEventListener('pointercancel', leave)
    }
  }, [])
  useLayoutEffect(() => wake.current(), [props.runState, props.maxDpr, props.theme])
  useLayoutEffect(() => {
    if (input.current.runState === 'paused') wake.current()
  }, [props.terrain, props.lang, props.diagnostics, props.duty])
  return (
    <canvas
      ref={ref}
      lang={props.lang === 'en' ? 'en' : 'zh-CN'}
      style={{ display: 'block', height: '100%', width: '100%', touchAction: 'pan-y', cursor: 'crosshair' }}
    />
  )
}
`;export{n as default};
