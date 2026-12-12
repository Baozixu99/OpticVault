'use client'
import { useLayoutEffect, useRef } from 'react'

export interface TwoStageMmuWalkerProps {
  theme?: 'light' | 'dark'
  lang?: 'zh' | 'en'
  runState?: 'active' | 'ambient' | 'paused'
  maxDpr?: number
  timeScale?: number
  tlbCapacity?: number
  workingSet?: number
  locality?: number
  flushInterval?: number
  action?: number
  onTelemetry?: (stats: { fps: number; metric: string }) => void
}

const { min, max, round, floor, PI } = Math
const clamp = (v: number, a: number, b: number) => max(a, min(v, b))
const hex = (n: number) => n.toString(16).toUpperCase().padStart(5, '0')
const digits = (n: number) => [n >> 4, (n >> 2) & 3, n & 3]

// A 6-bit virtual page number indexes three radix-4 tables. Each stage
// permutes all 64 frames. The lower 12 address bits are never translated.
const table = (map: (page: number) => number) =>
  Array.from({ length: 4 }, (_, a) =>
    Array.from({ length: 4 }, (_, b) => Array.from({ length: 4 }, (_, c) => map(16 * a + 4 * b + c))),
  )
const stage1 = table((page) => (page * 29 + 13) & 63),
  stage2 = table((page) => ((page ^ 21) * 11 + 7) & 63)
function walk(root: number[][][], page: number) {
  const [a, b, c] = digits(page)
  return root[a][b][c]
}
type State = 'M' | 'E' | 'S' | 'I'
type Access = {
  vpn: number
  gpn: number
  hpn: number
  offset: number
  hit: boolean
  core: number
  write: boolean
  start: number
  duration: number
  epoch: number
}
class Memory {
  time = 0
  next = 0
  interval = 0
  lastFlush = -Infinity
  flushes = 0
  hits = 0
  walks = 0
  capacity = 8
  pages = 48
  mode: 'local' | 'random' | 'mixed' = 'mixed'
  until = 0
  seed = 0xa7c
  tlb = new Map<number, { gpn: number; hpn: number }>()
  pipeline: Access[] = []
  samples: number[] = []
  // Track one frequently referenced cache line per frame in each core.
  lines = Array.from({ length: 64 }, () => Array<State>(4).fill('I'))
  last!: Access
  changed = [0, 0, 0, 0]
  lastFill = -Infinity
  random() {
    this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0
    return this.seed / 4294967296
  }
  get hitRate() {
    return round((100 * this.samples.reduce((x, y) => x + y, 0)) / max(1, this.samples.length))
  }
  flush() {
    this.tlb.clear()
    this.flushes++
    this.lastFlush = this.time
    this.interval = 0
  }
  trim() {
    while (this.tlb.size > this.capacity) this.tlb.delete(this.tlb.keys().next().value!)
  }
  issue(locality: number) {
    const hot = this.mode === 'local' || (this.mode === 'mixed' && this.random() < locality / 100)
    const vpn = hot ? floor(this.random() * 2) : floor(this.random() * this.pages)
    const cached = this.tlb.get(vpn),
      hit = cached !== undefined
    // Hits carry the composed translation, without traversing either tree.
    const gpn = cached?.gpn ?? walk(stage1, vpn),
      hpn = cached?.hpn ?? walk(stage2, gpn)
    if (hit) {
      this.hits++
      this.tlb.delete(vpn)
      this.tlb.set(vpn, cached)
    } else this.walks++
    this.samples.push(+hit)
    if (this.samples.length > 64) this.samples.shift()
    const offset = ((vpn * 7 + 17) & 63) * 64 + floor(this.random() * 64)
    this.pipeline.push({
      vpn,
      gpn,
      hpn,
      hit,
      offset,
      core: floor(this.random() * 4),
      write: this.random() < 0.27,
      epoch: this.flushes,
      start: this.time,
      duration: hit ? 0.22 : 0.62,
    })
  }

  complete(access: Access) {
    const { core, write, hpn, vpn, epoch, hit } = access
    // An older in-flight walk cannot repopulate a just-invalidated TLB.
    if (!hit && epoch === this.flushes) {
      this.tlb.delete(vpn)
      this.tlb.set(vpn, { gpn: access.gpn, hpn })
      this.trim()
      this.lastFill = this.time
    }
    const line = this.lines[hpn]
    const before = line.slice()
    if (write) {
      line.fill('I')
      line[core] = 'M'
    } else if (line[core] === 'I') {
      const shared = line.some((state) => state !== 'I')
      if (shared) for (let i = 0; i < 4; i++) if (line[i] !== 'I') line[i] = 'S'
      line[core] = shared ? 'S' : 'E'
    }
    for (let i = 0; i < 4; i++) if (before[i] !== line[i]) this.changed[i] = this.time
    this.last = access
  }
  advance(seconds: number, p: TwoStageMmuWalkerProps) {
    this.capacity = round(clamp(p.tlbCapacity ?? 8, 2, 32))
    this.pages = round(clamp(p.workingSet ?? 48, 8, 64))
    this.trim()
    const interval = clamp(p.flushInterval ?? 0, 0, 12)
    // Advance fixed-size substeps so refills occur between lookup events
    // at the same simulated times across display refresh rates.
    const target = this.time + seconds
    while (this.time < target) {
      const dt = min(1 / 120, target - this.time)
      this.time += dt
      if (this.time >= this.until) this.mode = 'mixed'
      this.interval = interval ? this.interval + dt : 0
      if (interval && this.interval >= interval) this.flush()
      for (let i = 0; i < this.pipeline.length;) {
        const access = this.pipeline[i]
        if (this.time - access.start >= access.duration) {
          this.complete(access)
          this.pipeline.splice(i, 1)
        } else i++
      }
      if (this.next <= this.time) {
        this.issue(clamp(p.locality ?? 75, 0, 100))
        this.next += 1 / 24
      }
    }
  }
}

type Point = [number, number]
function render(c: CanvasRenderingContext2D, w: number, h: number, dark: boolean, m: Memory) {
  const ink = dark ? '#e3f5ff' : '#162c52',
    muted = dark ? '#95afc9' : '#48647d',
    paper = dark ? '#091429' : '#f7fbff'
  const blue = dark ? '#59b5ff' : '#105aca',
    purple = dark ? '#c08bff' : '#7834ca'
  const mint = dark ? '#42eeca' : '#008672',
    amber = dark ? '#ffb35c' : '#c7550b'
  const height = min(w * 0.88, h),
    width = min(height * 2.55, w)
  const scale = min(width / 1.46, height),
    font = clamp(scale * 0.049, 9, 21)
  const ox = (w - width) / 2,
    oy = (h - height) / 2,
    compact = width / font < 39
  const x = (n: number) => ox + n * width,
    y = (n: number) => oy + n * height
  const yMid = y(0.478),
    bus = y(0.146),
    out = y(0.9)
  const text = (
    label: string,
    u: number,
    v: number,
    color: string,
    align: CanvasTextAlign = 'center',
    size = font,
  ) => {
    c.font = 'bold ' + size + 'px Consolas, monospace'
    c.textBaseline = 'middle'
    c.textAlign = align
    c.fillStyle = color
    c.fillText(label, u, v)
  }
  function stroke(color: string, size: number) {
    c.strokeStyle = color
    c.lineWidth = size
    c.stroke()
  }
  function path(points: Point[], color: string, size: number) {
    c.beginPath()
    for (const [u, v] of points) c.lineTo(u, v)
    stroke(color, size)
  }
  function halo(u: number, v: number, r: number, color: string) {
    const glow = c.createRadialGradient(u, v, 0, u, v, r)
    glow.addColorStop(0, color + (dark ? '8a' : '55'))
    glow.addColorStop(1, color + '00')
    c.fillStyle = glow
    c.fillRect(u - r, v - r, r * 2, r * 2)
  }
  function beam(points: Point[], color: string, size: number) {
    path(points, color + '16', size * 5)
    path(points, color + '3c', size * 2.5)
    path(points, color, size)
  }
  function pulse(u: number, v: number, r: number, color: string, a: number) {
    if (a < 0 || a > 1) return
    c.beginPath()
    c.ellipse(u, v, r * a, r * 0.55 * a, 0, 0, PI * 2)
    stroke(
      color +
        round((1 - a) * 200)
          .toString(16)
          .padStart(2, '0'),
      1.35,
    )
  }
  function prism(u: number, v: number, r: number, color: string, alpha = 1) {
    c.globalAlpha = alpha
    const dx = r * 0.83
    c.beginPath()
    c.moveTo(u, v - r)
    c.lineTo(u + dx, v)
    c.lineTo(u, v + r)
    c.lineTo(u - dx, v)
    c.closePath()
    c.fillStyle = color
    c.fill()
    c.beginPath()
    c.moveTo(u, v - r)
    c.lineTo(u, v + r * 0.21)
    c.lineTo(u - dx, v)
    c.closePath()
    c.fillStyle = '#ffffff83'
    c.fill()
    c.beginPath()
    c.moveTo(u, v + r * 0.21)
    c.lineTo(u + dx, v)
    c.lineTo(u, v + r)
    c.closePath()
    c.fillStyle = '#0f21655e'
    c.fill()
    c.globalAlpha = 1
  }
  c.fillStyle = paper
  c.fillRect(0, 0, w, h)
  c.lineJoin = 'round'
  const bg = c.createLinearGradient(0, y(0.155), 0, y(0.818))
  bg.addColorStop(0, blue + '00')
  bg.addColorStop(0.48, blue + '15')
  bg.addColorStop(1, blue + '00')
  c.fillStyle = bg
  c.fillRect(0, 0, w, h)
  // Each column subdivides the preceding page prefix into four. Dense
  // terminal entries are etched as ticks, individually addressed by a ray.
  const node = (stage: number, level: number, id: number): Point => {
    const count = 4 ** level
    const position = [0.05, 0.17, 0.31, 0.398, 0.5][level]
    const v = level === 0 || level === 4 ? yMid : yMid + ((id + 0.5) / count - 0.5) * height * 0.42
    return [x(position + stage * 0.45), v]
  }
  for (let j = 0; j < 2; j++) {
    const hue = j ? purple : blue
    const gradient = c.createLinearGradient(x(0.05 + j * 0.45), 0, x(0.5 + j * 0.45), 0)
    gradient.addColorStop(0, hue + '00')
    gradient.addColorStop(0.58, hue + '14')
    gradient.addColorStop(1, hue + '00')
    c.fillStyle = gradient
    c.fillRect(x(0.05 + j * 0.45), y(0.262), width * 0.45, height * 0.432)
    for (let depth = 1; depth <= 3; depth++) {
      for (let i = 0; i < 4 ** depth; i++) {
        const parent = node(j, depth - 1, i >> 2),
          child = node(j, depth, i)
        path([parent, child], hue + (depth === 3 ? '49' : '73'), max(0.65, font * 0.076))
        if (depth === 3) {
          c.fillStyle = hue + '97'
          c.fillRect(child[0] - font * 0.13, child[1], font * 0.28, max(0.6, height * 0.0025))
          if (i % 4 === 2) path([child, node(j, 4, 0)], hue + '32', 0.82)
        }
      }
    }
    for (let i = 0; i < 4; i++) {
      const [a, b] = node(j, 1, i)
      halo(a, b, scale * 0.07, hue)
      prism(a, b, scale * 0.039, hue, 0.92)
    }
    for (let i = 0; i < 16; i++) prism(...node(j, 2, i), height * 0.012, hue, 0.95)
    text((compact ? 'S' : 'STAGE ') + (j + 1), x(0.272 + j * 0.45), y(0.226), hue)
  }
  const fast: Point[] = [
    [x(0.05), yMid],
    [x(0.05), bus + font],
    [x(0.05) + font, bus],
    [x(0.95) - font, bus],
    [x(0.95), bus + font],
    [x(0.95), yMid],
  ]
  beam(fast, mint, max(0.9, font * 0.076))
  const age = m.time - m.lastFlush,
    refill = m.time - m.lastFill
  const logged = m.tlb.size,
    slot = (width * 0.44) / m.capacity
  if (age < 0.5) pulse(x(0.5), bus, height * 0.32, amber, age * 2)
  if (refill < 0.3) pulse(x(0.28) + slot * (logged - 0.5), bus, scale * 0.11, mint, refill / 0.3)
  for (let i = 0; i < m.capacity; i++) {
    const u = x(0.28) + i * slot
    c.fillStyle = i < logged ? mint : muted + '4b'
    c.fillRect(u + slot * 0.11, bus - font * 0.48, slot * 0.78, font * 0.96)
    c.fillStyle = '#ffffff66'
    c.fillRect(u + slot * 0.11, bus - font * 0.42, slot * 0.78, font * 0.2)
  }
  text(
    m.mode === 'local' ? 'LOCAL' : m.mode === 'random' ? 'RANDOM' : 'MIX',
    x(0.04),
    y(0.06),
    m.mode === 'mixed' ? muted : blue,
    'left',
  )
  text('TLB  ' + m.hitRate + '%', x(0.5), y(0.06), mint, 'center', font * 1.22)
  text(
    age < 0.48 ? 'FLUSH' : logged + '/' + m.capacity,
    x(0.96),
    y(0.06),
    age < 0.48 ? amber : muted,
    'right',
  )
  // A miss illuminates a prefix only after the walk reaches that node.
  for (const a of m.pipeline) {
    const progress = (m.time - a.start) / a.duration
    const points = a.hit ? fast : [node(0, 0, 0)]
    if (!a.hit) {
      for (let j = 0; j < 2; j++) {
        const n = j ? a.gpn : a.vpn
        points.push(node(j, 1, n >> 4), node(j, 2, n >> 2), node(j, 3, n), node(j, 4, 0))
      }
    }
    const f = clamp(progress * (points.length - 1), 0, points.length - 1 - 0.000001)
    const k = floor(f),
      p = points[k],
      q = points[k + 1]
    const u = p[0] + (q[0] - p[0]) * (f - k),
      v = p[1] + (q[1] - p[1]) * (f - k)
    const hue = a.hit ? mint : k < 4 ? blue : purple
    const tail: Point[] = points.slice(max(0, k - 2), k + 1)
    tail.push([u, v])
    beam(tail, hue, max(1.1, font * 0.115))
    halo(u, v, font * 0.94, hue)
    prism(u, v, font * 0.355, hue)
    c.fillStyle = '#ffffff'
    c.fillRect(u - font * 0.11, v - font * 0.11, font * 0.22, font * 0.22)
  }
  const last = m.last
  const pages = [last.vpn, last.gpn, last.hpn]
  for (let j = 0; j < 3; j++) {
    const u = x([0.05, 0.5, 0.95][j]),
      hue = [blue, purple, mint][j]
    halo(u, yMid, scale * 0.1, hue)
    prism(u, yMid, scale * 0.053, hue)
    prism(u, yMid, scale * 0.022, '#ffffff')
    const align = j === 0 ? 'left' : j === 1 ? 'center' : 'right'
    const label = hex((pages[j] << 12) | last.offset)
    text(['GVA', 'GPA', 'HPA'][j] + ' ' + label, u, y(0.756), hue, align)
  }
  path(
    [
      [x(0.04), y(0.814)],
      [x(0.96), y(0.814)],
    ],
    muted + '42',
    1,
  )
  // All four states below refer to the same physical cache line.
  text('MESI', x(0.04), out, ink, 'left', font * 1.05)
  const states = m.lines[last.hpn]
  const hues = { M: amber, E: blue, S: mint, I: muted }
  for (let i = 0; i < 4; i++) {
    const u = x(0.289 + i * 0.174),
      state = states[i],
      hue = hues[state]
    const age = m.time - m.changed[i]
    const r = font * 0.94
    c.fillStyle = hue + (state === 'I' ? '0e' : '1c')
    c.beginPath()
    c.roundRect(u - r, out - r, r * 2, r * 2, r * 0.38)
    c.fill()
    stroke(hue + '89', 1)
    if (age < 0.28) halo(u, out, r * 1.58, hue)
    text(state, u, out, hue, 'center', font * 1.31)
    text('C' + i, u - r * 1.27, out, muted, 'right', font * 0.86)
    if (i === last.core)
      path(
        [
          [u - r * 0.58, out + r * 1.34],
          [u + r * 0.58, out + r * 1.34],
        ],
        hue,
        font * 0.14,
      )
  }
  text(last.write ? 'WR' : 'RD', x(0.963), out, last.write ? amber : mint, 'right')
}

export default function TwoStageMmuWalker(props: TwoStageMmuWalkerProps) {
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
    const memory = new Memory()
    memory.advance(3.8, { ...current.current, flushInterval: 0 })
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
        memory.flush()
      }
      memory.advance(dt, p)
      render(c!, width, height, p.theme === 'dark', memory)
      const data = canvas.dataset,
        lastAccess = memory.last
      data.mode = memory.mode
      data.hits = String(memory.hits)
      data.walks = String(memory.walks)
      data.hitRate = String(memory.hitRate)
      data.flushes = String(memory.flushes)
      data.tlbCapacity = String(memory.capacity)
      data.workingSet = String(memory.pages)
      data.entries = String(memory.tlb.size)
      data.mesi = memory.lines[lastAccess.hpn].join('')
      data.gva = hex((lastAccess.vpn << 12) | lastAccess.offset)
      data.gpa = hex((lastAccess.gpn << 12) | lastAccess.offset)
      data.hpa = hex((lastAccess.hpn << 12) | lastAccess.offset)
      if (paused) return
      if (!sample) sample = now
      frames++
      if (now - sample >= 500) {
        p.onTelemetry?.({
          fps: round((frames * 1000) / (now - sample)),
          metric: 'TLB ' + memory.hitRate + '% · ' + memory.walks + (p.lang === 'en' ? ' walks' : ' 次遍历'),
        })
        sample = now
        frames = 0
      }
    }
    const inject = (e: PointerEvent) => {
      if (current.current.runState === 'paused') return
      const box = canvas.getBoundingClientRect()
      const x = (e.clientX - box.left) / box.width
      memory.mode = x < 0.5 ? 'local' : 'random'
      memory.until = memory.time + 3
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
  }, [props.runState, props.action, props.tlbCapacity, props.workingSet, props.locality, props.flushInterval])
  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={
        props.lang === 'en'
          ? 'GVA to HPA translation through a TLB or two radix trees, with MESI states'
          : '两级基数树和 TLB 地址翻译与 MESI 缓存状态'
      }
      lang={props.lang === 'en' ? 'en' : 'zh-CN'}
      style={{ display: 'block', width: '100%', height: '100%', cursor: 'crosshair' }}
    />
  )
}
