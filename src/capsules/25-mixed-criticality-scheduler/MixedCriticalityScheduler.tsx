'use client'
import { useLayoutEffect, useRef } from 'react'

export interface MixedCriticalitySchedulerProps {
  theme?: 'light' | 'dark'
  lang?: 'zh' | 'en'
  runState?: 'active' | 'ambient' | 'paused'
  maxDpr?: number
  timeScale?: number
  period?: number
  burstLoad?: number
  reserve?: number
  action?: number
  onTelemetry?: (stats: { fps: number; metric: string }) => void
}

const { min, max, sin, cos, PI, round } = Math
const tau = PI * 2,
  deadline = 8,
  clockRate = 54
const clamp = (v: number, a: number, b: number) => max(a, min(v, b))

// FIFO entries are release timestamps. One simulation tick serves a packet in 1 µs.
function scheduler() {
  const queues: number[][] = [[], [], [], []],
    capacities = [3, 30, 30, 30]
  const credit = [0, 0, 0, 0],
    weights = [0, 0, 0, 0],
    levels = [0, 0, 0, 0]
  const history: number[][] = [],
    departures: number[] = [],
    lc: number[] = []
  const served = [-100, -100, -100, -100]
  let seed = 25741
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  let tick = 0,
    nextBatch = 0,
    until = 0,
    surges = 0,
    misses = 0,
    hcLatency = 0,
    maxHcLatency = 0
  let selected = 0,
    phase = 0
  function push(i: number, count: number) {
    for (let j = 0; j < count && queues[i].length < capacities[i]; j++) queues[i].push(tick)
  }
  function surge(lane: number) {
    surges++
    until = tick + 3 * clockRate
    for (let i = 1; i <= 3; i++) push(i, i === lane ? 30 : 16)
  }
  function step(p: MixedCriticalitySchedulerProps) {
    if (tick >= nextBatch) {
      push(0, random() < 0.47 ? 3 : 2)
      nextBatch = tick + round(clamp(p.period ?? 12, 8, 20))
    }
    const flood = tick < until
    const load = clamp(p.burstLoad ?? 55, 10, 100) / 100
    for (let i = 1; i <= 3; i++) {
      if (random() < (flood ? 0.19 : load * 0.11) * (1.15 - i * 0.08)) push(i, 2 + Math.floor(random() * 7))
    }
    const pressure = (queues[1].length + queues[2].length + queues[3].length) / 90
    weights[0] = round(clamp(p.reserve ?? 5, 3, 8)) + round(pressure * 5) + (flood ? 9 : 0)
    for (let i = 1; i <= 3; i++) {
      const weight = (i === 1 ? 3 : 2) + round(queues[i].length / 8)
      weights[i] = flood ? round(weight * 0.5) : weight
    }
    // Smooth WRR. Only backlogged flows accrue credit. Once HC has waited four
    // slots it drains first, bounding completion at 4+3 < 8 even at saturation.
    let winner = -1,
      total = 0
    for (let i = 0; i < 4; i++) {
      if (!queues[i].length) {
        credit[i] = 0
        continue
      }
      credit[i] += weights[i]
      total += weights[i]
      if (winner < 0 || credit[i] > credit[winner]) winner = i
    }
    if (queues[0].length && tick - queues[0][0] >= 4) winner = 0
    if (winner >= 0) {
      selected = winner
      served[winner] = tick
      credit[winner] -= total
      const latency = tick + 1 - queues[winner].shift()!
      if (winner === 0) {
        if (latency > deadline) misses++
        maxHcLatency = max(maxHcLatency, latency)
        if (!queues[0].length) hcLatency = latency
      } else {
        lc.push(latency)
        if (lc.length > 12) lc.shift()
      }
      departures.push(tick)
      phase += 0.033
    }
    while (departures[0] <= tick - 96) departures.shift()
    for (let i = 0; i < 4; i++)
      levels[i] += (queues[i].length / capacities[i] - levels[i]) * (i === 0 ? 0.16 : 0.11)
    if (tick % 3 === 0) {
      history.push([hcLatency, lc.reduce((s, x) => s + x, 0) / max(1, lc.length)])
      if (history.length > 88) history.shift()
    }
    tick++
  }
  return {
    step,
    surge,
    read: () => ({
      history,
      levels,
      weights,
      selected,
      served,
      tick,
      phase,
      hcLatency,
      maxHcLatency,
      misses,
      surges,
      surge: tick < until,
      throughput: (departures.length / 96).toFixed(2),
    }),
  }
}

function render(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  dark: boolean,
  s: ReturnType<ReturnType<typeof scheduler>['read']>,
  sub: number,
) {
  const ink = dark ? '#e1f5ff' : '#182f54',
    muted = dark ? '#93adce' : '#49627c'
  const colors = dark
    ? ['#43e9d4', '#67a8ff', '#b38aff', '#ffb35e']
    : ['#008575', '#1260ce', '#7943ca', '#c35a06']
  const [hc, blue, , lc] = colors,
    red = dark ? '#ff627e' : '#d9254a',
    paper = dark ? '#09162c' : '#f7fbff'
  const tiny = w < 500,
    compact = w < 615,
    unit = min(w / 2.55, h),
    size = clamp(unit * 0.054, 9, min(20, w * 0.025))
  const top = (h - min(h * 0.91, w * 0.55)) / 2,
    bottom = h - top,
    cy = h / 2,
    tall = bottom - top
  const cx = w * 0.435,
    r = min(w * 0.126, tall * 0.337),
    t = (s.tick + sub) / clockRate
  function text(
    str: string,
    x: number,
    y: number,
    color: string,
    align: CanvasTextAlign = 'left',
    font = size,
  ) {
    c.font = 'bold ' + font + 'px Consolas, monospace'
    c.fillStyle = color
    c.textAlign = align
    c.textBaseline = 'middle'
    c.fillText(str, x, y)
  }
  function stroke(color: string, width: number) {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
  function line(x: number, y: number, u: number, v: number, color: string, width = 1) {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(u, v)
    stroke(color, width)
  }
  function arc(rad: number, color: string, width: number, a = 0, b = tau) {
    c.beginPath()
    c.arc(cx, cy, rad, a, b)
    stroke(color, width)
  }
  function disk(x: number, y: number, radius: number, color: string) {
    c.beginPath()
    c.arc(x, y, radius, 0, tau)
    c.fillStyle = color
    c.fill()
  }
  function glow(x: number, y: number, radius: number, color: string) {
    const g = c.createRadialGradient(x, y, 0, x, y, radius)
    g.addColorStop(0, color + (dark ? '65' : '2b'))
    g.addColorStop(1, color + '00')
    c.fillStyle = g
    c.fillRect(x - radius, y - radius, 2 * radius, 2 * radius)
  }
  c.fillStyle = paper
  c.fillRect(0, 0, w, h)
  glow(cx, cy, r * 1.68, blue)
  const spacing = max(12, unit * 0.068)
  c.fillStyle = muted + '30'
  for (let y = cy; y < h + spacing; y += spacing)
    for (let x = 0; x < w; x += spacing) {
      c.fillRect(x, y, 1, 1)
      c.fillRect(x, h - y, 1, 1)
    }

  // Four independent fluid gauges feed the rotor along curved optical fibres.
  const x0 = w * 0.033,
    x1 = w * 0.237,
    span = x1 - x0,
    pitch = tall * 0.247
  for (let i = 0; i < 4; i++) {
    const hue = colors[i],
      y = cy + (i - 1.5) * pitch,
      height = min(pitch * 0.43, w * 0.045),
      splash = s.surge && i > 0
    const theta = (i - 1.5) * 0.42,
      end = cx - cos(theta) * r * 1.02,
      target = cy + sin(theta) * r * 1.02
    const start = x1 + span * 0.04,
      gap = end - start
    c.beginPath()
    c.moveTo(start, y)
    c.bezierCurveTo(start + gap * 0.52, y, end - gap * 0.4, target, end, target)
    stroke(hue + '1f', max(4, height * 0.32))
    stroke(hue + 'a0', max(1, height * 0.063))
    const recent = s.tick + sub - s.served[i]
    if (recent < 9) {
      disk(end, target, 3, hue)
      glow(end, target, height * 0.62, hue)
    }
    for (let j = 0; j < 3; j++) {
      const f = (t * (splash ? 1.45 : 0.7) + i * 0.26 + j / 3) % 1,
        g = 1 - f
      const x = start + gap * (3 * f * g * g * 0.52 + 3 * f * f * g * 0.6 + f * f * f),
        yy = y + (target - y) * f * f * (3 - 2 * f)
      disk(x, yy, height * 0.13, hue)
      disk(x, yy, height * 0.06, '#ffffff')
    }
    const label = tiny ? (i ? 'LC' + i : 'HC') : i ? 'LC-Burst ' + i : 'HC-Flow'
    text(label, x0, y - height * 0.5 - size * 0.76, hue)
    text(round(100 * s.levels[i]) + '%', x1, y - height * 0.5 - size * 0.76, ink, 'right')
    c.save()
    c.beginPath()
    c.roundRect(x0, y - height * 0.5, span, height, height * 0.28)
    c.fillStyle = hue + '15'
    c.fill()
    stroke(hue + '67', 1)
    c.clip()
    const fluid = c.createLinearGradient(0, y - height * 0.5, 0, y + height * 0.5)
    fluid.addColorStop(0, hue + '77')
    fluid.addColorStop(0.48, hue + 'e5')
    fluid.addColorStop(1, hue + 'a0')
    c.beginPath()
    c.moveTo(x0, y - height * 0.5)
    for (let k = 0; k <= 14; k++) {
      const f = k / 14
      c.lineTo(x0 + span * s.levels[i] + height * 0.1 * sin(f * 6 + t * 6 + i), y + (f - 0.5) * height)
    }
    c.lineTo(x0, y + height * 0.5)
    c.fillStyle = fluid
    c.fill()
    for (let j = 1; j < 16; j++)
      line(
        x0 + (span * j) / 16,
        y + height * (j % 4 ? 0.25 : -0.4),
        x0 + (span * j) / 16,
        y + height * 0.5,
        muted + '69',
      )
    line(x0, y - height * 0.34, x1, y - height * 0.34, '#ffffff85', 1.2)
    c.restore()
  }

  // Sector angle is the current share of the full set of WRR weights.
  const total = s.weights.reduce((a, b) => a + b, 0)
  text('FG-WRR', cx, cy - r - size * 1.36, ink, 'center', size * 1.1)
  text(
    s.surge ? 'SURGE' : s.throughput + (tiny ? ' M/s' : ' Mpps'),
    cx,
    cy + r + size * 1.42,
    s.surge ? lc : muted,
    'center',
  )
  line(cx + r, cy, w * 0.606, cy, blue + '78', 1.4)
  disk(cx, cy, r, paper)
  arc(r, blue + '6b', 1.2)
  for (let i = 0; i < 72; i++) {
    const a = (tau * i) / 72,
      dx = r * cos(a),
      dy = r * sin(a),
      len = i % 6 ? 0.926 : 0.875
    line(
      cx + dx * 0.986,
      cy + dy * 0.986,
      cx + dx * len,
      cy + dy * len,
      i % 6 ? muted + '85' : ink,
      i % 6 ? 0.8 : 1.6,
    )
  }
  let a = s.phase + sub * 0.033 - PI / 2
  for (let i = 0; i < 4; i++) {
    const b = a + (tau * s.weights[i]) / total,
      hue = colors[i]
    arc(r * 0.729, hue + '31', r * 0.285, a + 0.035, b - 0.035)
    arc(r * 0.77, hue, r * 0.17, a + 0.036, b - 0.036)
    arc(r * 0.61, hue + 'bf', r * 0.04, a + 0.036, b - 0.036)
    for (let j = 1; j < s.weights[i]; j++) {
      const theta = a + ((b - a) * j) / s.weights[i]
      arc(r * 0.771, paper + 'a0', r * 0.16, theta - 0.009, theta + 0.009)
    }
    if (i === s.selected) {
      const ang = (a + b) * 0.5,
        x = cx + r * 0.77 * cos(ang),
        y = cy + r * 0.77 * sin(ang)
      glow(x, y, r * 0.32, hue)
      disk(x, y, r * 0.046, '#ffffff')
    }
    a = b
  }
  const pulse = 0.512 + 0.018 * cos(t * 9)
  disk(cx, cy, r * pulse, hc + '12')
  arc(r * pulse, hc + '92', 1.2)
  text('HC', cx, cy - r * 0.17, hc, 'center', r * 0.225)
  text(round((100 * s.weights[0]) / total) + '%', cx, cy + r * 0.135, ink, 'center', r * 0.31)

  // Log axis keeps an overloaded LC trace and the protected stream comparable.
  const left = w * 0.61,
    right = w * 0.951,
    y0 = cy - tall * 0.345,
    y1 = cy + tall * 0.345
  const map = (v: number) => y1 - ((y1 - y0) * Math.log1p(v)) / Math.log(193)
  const last = s.history[s.history.length - 1]
  text('HC ' + s.hcLatency + 'µs', left, y0 - size * 1.38, hc)
  text('LC ' + round(last[1]) + 'µs', right, y0 - size * 1.38, lc, 'right')
  c.fillStyle = blue + '08'
  c.fillRect(left, y0, right - left, y1 - y0)
  for (let i = 0; i <= 12; i++)
    line(
      left + ((right - left) * i) / 12,
      y0,
      left + ((right - left) * i) / 12,
      y1,
      muted + (i % 3 ? '1b' : '33'),
    )
  for (const v of [0, 1, 2, 4, 8, 16, 32, 64, 128]) {
    line(left, map(v), right, map(v), muted + '33')
    if (!tiny && (v === 1 || v === 64))
      text(String(v), right + size * 0.42, map(v), muted, 'left', size * 0.87)
  }
  const guard = map(deadline)
  c.setLineDash([size * 0.35, size * 0.24])
  line(left, guard, right, guard, red, 1.6)
  c.setLineDash([])
  for (const j of [1, 0]) {
    const hue = j === 1 ? lc : hc
    c.beginPath()
    s.history.forEach((sample, i) =>
      c.lineTo(left + ((right - left) * i) / (s.history.length - 1), map(sample[j])),
    )
    c.lineJoin = 'round'
    stroke(hue + '30', size * 0.43)
    stroke(hue, max(1.6, size * 0.155))
    const area = c.createLinearGradient(0, map(j ? 30 : 4), 0, y1)
    area.addColorStop(0, hue + '2e')
    area.addColorStop(1, hue + '02')
    c.lineTo(right, y1)
    c.lineTo(left, y1)
    c.closePath()
    c.fillStyle = area
    c.fill()
    glow(right, map(last[j]), size, hue)
    disk(right, map(last[j]), size * 0.32, hue)
    disk(right, map(last[j]), size * 0.13, paper)
  }
  c.fillStyle = paper + 'ed'
  c.fillRect(left, guard - size * 1.35, size * 5.62, size * 1.23)
  text('WCRT 8µs', left + size * 0.17, guard - size * 0.68, red)
  text(s.misses + (compact ? ' MISS' : ' Deadline Miss'), left, y1 + size * 1.34, s.misses ? red : hc)
  text('Δ261µs', right, y1 + size * 1.34, muted, 'right')
}

export default function MixedCriticalityScheduler(props: MixedCriticalitySchedulerProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  const current = useRef(props)
  const wake = useRef(() => {})
  useLayoutEffect(() => {
    current.current = props
  })
  useLayoutEffect(() => {
    const canvas = ref.current!
    const c = canvas.getContext('2d', { alpha: false })
    if (!c) return
    let raf = 0,
      last = 0,
      next = 0,
      frames = 0,
      sample = 0
    let width = canvas.clientWidth,
      height = canvas.clientHeight
    let action = current.current.action ?? 0
    const model = scheduler()
    let sub = 0,
      lastHover = -Infinity
    for (let i = 0; i < 320; i++) model.step(current.current)
    function frame(now: number) {
      const p = current.current,
        paused = p.runState === 'paused',
        ambient = p.runState === 'ambient'
      if (!paused) raf = requestAnimationFrame(frame)
      if (ambient && now + 1 < next) return
      next = ambient ? max(next + 1000 / 30, now + 1000 / 30 - 3) : 0
      if (!width || !height) return
      const scale = min(window.devicePixelRatio || 1, max(0.25, p.maxDpr ?? 2), ambient ? 1.25 : 2)
      const w = max(1, round(width * scale)),
        h = max(1, round(height * scale))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      c!.setTransform(w / width, 0, 0, h / height, 0, 0)
      const dt = paused || !last ? 0 : clamp((now - last) / 1000, 0, 0.1) * clamp(p.timeScale ?? 1, 0, 8)
      last = now
      if ((p.action ?? 0) !== action) {
        action = p.action ?? 0
        model.surge(3)
      }
      sub += dt * clockRate
      while (sub >= 1) {
        model.step(p)
        sub--
      }
      const s = model.read()
      render(c!, width, height, p.theme === 'dark', s, sub)
      const data = canvas.dataset
      if (data.tick !== String(s.tick)) {
        data.tick = String(s.tick)
        data.deadline = String(deadline)
        data.surge = String(s.surge)
        data.surges = String(s.surges)
        data.hcLatency = String(s.hcLatency)
        data.maxHcLatency = String(s.maxHcLatency)
        data.hcWeight = String(s.weights[0])
        data.throughput = s.throughput
        data.misses = String(s.misses)
      }
      if (paused) return
      if (!sample) sample = now
      frames++
      if (now - sample >= 500) {
        p.onTelemetry?.({
          fps: round((frames * 1000) / (now - sample)),
          metric: s.throughput + ' Mpps · ' + s.misses + (p.lang === 'en' ? ' Deadline Miss' : ' 次超期'),
        })
        sample = now
        frames = 0
      }
    }
    const inject = (e: PointerEvent) => {
      if (current.current.runState === 'paused') return
      const box = canvas.getBoundingClientRect()
      const x = (e.clientX - box.left) / box.width
      const extent = min(box.height * 0.91, box.width * 0.55)
      const y = (e.clientY - box.top - box.height / 2) / extent
      if (x < 0.01 || x > 0.31 || y < -0.25 || y > 0.53) return
      if (e.type === 'pointermove' && e.timeStamp - lastHover < 350) return
      lastHover = e.timeStamp
      model.surge(clamp(round(y / 0.247 + 1.5), 1, 3))
    }
    canvas.addEventListener('pointerdown', inject)
    canvas.addEventListener('pointermove', inject)
    wake.current = () => {
      cancelAnimationFrame(raf)
      last = next = frames = sample = 0
      if (current.current.runState === 'paused') frame(performance.now())
      else raf = requestAnimationFrame(frame)
    }
    const resize = new ResizeObserver(([entry]) => {
      width = entry.contentRect.width
      height = entry.contentRect.height
      wake.current()
    })
    resize.observe(canvas)
    return () => {
      resize.disconnect()
      cancelAnimationFrame(raf)
      canvas.removeEventListener('pointerdown', inject)
      canvas.removeEventListener('pointermove', inject)
      wake.current = () => {}
    }
  }, [])
  useLayoutEffect(() => wake.current(), [props.theme, props.runState, props.maxDpr])
  useLayoutEffect(() => {
    if (props.runState === 'paused') wake.current()
  }, [props.runState, props.action, props.period, props.burstLoad, props.reserve])
  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={
        props.lang === 'en'
          ? 'Adaptive weighted round robin with four queues and latency traces'
          : '四队列加权轮转与响应时延示波器'
      }
      lang={props.lang === 'en' ? 'en' : 'zh-CN'}
      style={{ display: 'block', width: '100%', height: '100%', cursor: 'crosshair' }}
    />
  )
}
