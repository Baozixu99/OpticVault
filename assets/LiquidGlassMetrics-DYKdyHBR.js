const e=`'use client'
import { useRef, useLayoutEffect, useId } from 'react'

export type Metric = { label: string; value: number; change: number; color: string; history?: number[] }
export type LiquidGlassMetricsProps = {
  theme?: 'light' | 'dark'
  lang?: 'zh' | 'en'
  runState?: 'active' | 'ambient' | 'paused'
  timeScale?: number
  maxDpr?: number
  onTelemetry?: (stats: { fps: number; metric: string }) => void
  data?: Metric[]
  action?: number
  frequency?: number
  stiffness?: number
  glow?: number
  bars?: number
}
const sample: Metric[] = [
  {
    label: 'GPU',
    value: 84,
    change: 8.2,
    color: '#2563eb',
    history: [36, 50, 62, 51, 38, 46, 71, 66, 48, 31, 42, 78, 89, 73, 47, 56, 62, 76, 90, 83, 66, 49, 65, 80],
  },
  {
    label: 'NPU',
    value: 68,
    change: 4.7,
    color: '#8545f6',
    history: [61, 78, 88, 72, 54, 64, 57, 48, 40, 48, 62, 80, 74, 59, 52, 71, 84, 78, 64, 40, 27, 36, 49, 63],
  },
  {
    label: 'RAM',
    value: 57,
    change: -2.4,
    color: '#06a39d',
    history: [39, 56, 78, 84, 63, 55, 28, 24, 35, 52, 71, 49, 34, 53, 62, 48, 35, 40, 72, 82, 68, 55, 45, 51],
  },
]
const shapes = [
  'M4 4h16v16H4z M9 9h6v6H9z M8 1v3m8-3v3M8 20v3m8-3v3M1 8h3m-3 8h3m16-8h3m-3 8h3',
  'M12 2 3 7v10l9 5 9-5V7z M3 7l9 5 9-5m-9 5v10 M7.5 4.5l9 5',
  'M3 6q9-7 18 0v12q-9 7-18 0z M3 6q9 7 18 0 M3 12q9 7 18 0',
  'M1 12h5l4-9 4 18 4-9h5',
]
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))

// The demo traces end at each displayed value. For live input, only consume
// readings supplied by the caller. A scalar record starts with a flat trace.
function initialTrace(row: Metric) {
  const series = row.history
  return series?.length ? [...series.slice(-51), row.value] : [row.value, row.value]
}
export default function LiquidGlassMetrics(props: LiquidGlassMetricsProps = {}) {
  const { data = sample, theme = 'light', glow = 0.65, runState = 'active' } = props
  const valid = data.length > 0 && data.length <= 4
  const dark = theme === 'dark'
  const id = useId().replace(/:/g, '')
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const pointer = useRef(-1)
  const latest = useRef(props)
  const invalidate = useRef(() => {})
  useLayoutEffect(() => {
    latest.current = props
    invalidate.current()
  })
  useLayoutEffect(() => {
    if (!valid) return
    const host = root.current!,
      chart = canvas.current!,
      ctx = chart.getContext('2d')!
    let frame = 0,
      stamp = 0,
      elapsed = 0,
      sampleTime = 0,
      frames = 0,
      count = 0
    let prevData = latest.current.data ?? sample,
      action = latest.current.action
    const rows = Array.from(host.querySelectorAll<HTMLElement>('[data-line]')).map((node, i) => ({
      node,
      bar: node.querySelector<HTMLElement>('[data-tube]')!,
      number: node.querySelector('strong')!,
      badge: node.querySelector('small')!,
      history: initialTrace(prevData[i]),
      target: prevData[i].value,
      value: prevData[i].value,
      velocity: 0,
      delta: prevData[i].change,
      hover: 0,
      speed: 0,
    }))
    let colors: string[] = []
    let paint: CanvasGradient[] = []
    function draw(now: number, force = false) {
      const p = latest.current,
        data = p.data ?? sample,
        dark = p.theme === 'dark',
        active = p.runState !== 'ambient'
      const paused = p.runState === 'paused'
      if (!force && !active && now - stamp < 32) {
        frame = requestAnimationFrame(tick)
        return
      }
      const dt = paused || !stamp ? 0 : clamp((now - stamp) / 1000, 0, 0.05) * (p.timeScale ?? 1)
      elapsed += dt * (p.frequency ?? 1)
      stamp = now
      const w = chart.clientWidth,
        h = chart.clientHeight
      const dpr = Math.min(devicePixelRatio, p.maxDpr ?? 2, active ? 2 : 1.25)
      const n = Math.round(clamp(p.bars ?? 26, 12, 52))
      if (
        chart.width !== Math.round(w * dpr) ||
        chart.height !== Math.round(h * dpr) ||
        count !== n ||
        data !== prevData ||
        force
      ) {
        chart.width = Math.round(w * dpr)
        chart.height = Math.round(h * dpr)
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        host.style.fontSize = clamp(Math.min(host.clientWidth / 23, host.clientHeight / 16), 10, 21) + 'px'
        count = n
        // A moving specular lobe over a cylindrical cross-section.
        colors = Array.from(
          { length: n },
          (_, i) => data[Math.min(data.length - 1, Math.floor((i * data.length) / n))].color,
        )
        paint = colors.map((c, i) => {
          const g = ctx.createLinearGradient(((i + 0.12) * w) / n, 0, ((i + 0.88) * w) / n, 0)
          g.addColorStop(0, c + '99')
          g.addColorStop(0.14, c)
          g.addColorStop(0.34, dark ? '#d7faff' : '#ffffffaf')
          g.addColorStop(0.52, c + 'ad')
          g.addColorStop(0.86, c)
          g.addColorStop(1, c + '88')
          return g
        })
      }
      const randomize = p.action !== action
      rows.forEach((r, i) => {
        if (prevData !== data) {
          const incoming = data[i]
          const prior = prevData[i]
          if (
            prior.label !== incoming.label ||
            JSON.stringify(prior.history) !== JSON.stringify(incoming.history)
          ) {
            r.history = initialTrace(incoming)
          } else if (prior.value !== incoming.value) {
            r.history.push(incoming.value)
            if (r.history.length > 52) r.history.shift()
          }
          r.target = incoming.value
          r.delta = data[i].change
        }
        if (randomize) {
          const goal = 25 + Math.random() * 73
          r.delta = goal - r.target
          r.target = goal
          r.history.push(goal)
          if (r.history.length > 52) r.history.shift()
        }
        const steps = Math.max(1, Math.ceil(dt * 120)),
          step = dt / steps
        const k = p.stiffness ?? 190
        for (let j = 0; j < steps; j++) {
          r.velocity += ((r.target - r.value) * k - r.velocity * 1.23 * Math.sqrt(k)) * step
          r.value += r.velocity * step
          r.speed += (((pointer.current === i && active ? 1 : 0) - r.hover) * 300 - r.speed * 23) * step
          r.hover += r.speed * step
        }
        // Only relocate the highlight when its displayed value changes.
        const value = clamp(r.value, 0, 100)
        const fill = value.toFixed(2) + '%'
        if (r.bar.style.width !== fill) r.bar.style.width = fill
        r.bar.style.opacity = value === 0 ? '0' : '1'
        r.node.style.transform = 'scale(' + (1 + 0.038 * r.hover) + ')'
        r.node.style.backgroundColor =
          data[i].color +
          Math.round(clamp(r.hover) * 26)
            .toString(16)
            .padStart(2, '0')
        const label = Math.round(value) + '%'
        if (r.number.textContent !== label) r.number.textContent = label
        const delta = (r.delta < 0 ? '↘ ' : '↗ ') + Math.abs(r.delta).toFixed(1)
        if (r.badge.textContent !== delta || force) {
          r.badge.textContent = delta
          r.badge.style.background = r.delta < 0 ? '#ff693b20' : '#0ec49321'
          r.badge.style.color = r.delta < 0 ? (dark ? '#ff9868' : '#c14410') : dark ? '#55facb' : '#008265'
        }
      })
      action = p.action
      prevData = data
      ctx.clearRect(0, 0, w, h)
      const pitch = w / n,
        bw = pitch * 0.76
      ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over'
      for (let i = 0; i < n; i++) {
        const x = (i + 0.12) * pitch
        const channel = Math.floor((i * rows.length) / n)
        const row = rows[channel]
        const end = Math.ceil(((channel + 1) * n) / rows.length)
        const bin = end - i - 1
        const history = row.history
        // Each channel gets its own time window, with a live spring at the right.
        const sample = bin === 0 ? row.value : history[Math.max(0, history.length - 1 - bin)]
        const bh = Math.max(1, clamp(sample / 100) * (h - 9))
        const y = h - bh - 4
        const scan = Math.exp(-(((i + 0.5) / n - (((elapsed * 0.36) % 1.2) - 0.1)) ** 2) * 124)
        ctx.globalAlpha = clamp(0.88 + scan * 0.12 + row.hover * 0.1)
        ctx.beginPath()
        const radius = Math.min(bw, bh) * 0.5
        ctx.moveTo(x + radius, y)
        ctx.arcTo(x + bw, y, x + bw, y + bh, radius)
        ctx.arcTo(x + bw, y + bh, x, y + bh, radius)
        ctx.arcTo(x, y + bh, x, y, radius)
        ctx.arcTo(x, y, x + bw, y, radius)
        ctx.closePath()
        ctx.shadowColor = colors[i] + (dark ? 'e0' : '78')
        ctx.shadowBlur = (dark ? 12 : 6) * (p.glow ?? 0.65) * dpr * (1 + scan + row.hover)
        ctx.shadowOffsetY = 2
        ctx.fillStyle = colors[i] + 'cc'
        ctx.fill()
        ctx.shadowBlur = 0
        ctx.shadowOffsetY = 0
        ctx.fillStyle = paint[i]
        ctx.fill()
        ctx.strokeStyle = '#ffffff70'
        ctx.lineWidth = 0.85
        ctx.stroke()
        ctx.beginPath()
        ctx.ellipse(x + bw * 0.45, y + radius * 0.62, radius * 0.55, radius * 0.24, -0.25, 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(255,255,255,' + (0.54 + 0.42 * scan) + ')'
        ctx.fill()
        const band = (elapsed * 0.58 - i * 0.014) % 1
        if (band > 0 && band < 1 && bh > bw) {
          const shine = ctx.createLinearGradient(x, y + bh * (1 - band) - bw, x, y + bh * (1 - band) + bw)
          shine.addColorStop(0, '#ffffff00')
          shine.addColorStop(0.5, 'rgba(255,255,255,' + 0.3 * Math.sin(band * Math.PI) + ')')
          shine.addColorStop(1, '#ffffff00')
          ctx.fillStyle = shine
          ctx.fillRect(x + bw * 0.12, y + radius, bw * 0.76, bh - 2 * radius)
        }
      }
      ctx.globalAlpha = 1
      if (!paused) {
        if (!sampleTime) sampleTime = now
        frames++
        if (now - sampleTime >= 500) {
          p.onTelemetry?.({ fps: Math.round((frames * 1000) / (now - sampleTime)), metric: n + ' BARS' })
          frames = 0
          sampleTime = now
        }
        frame = requestAnimationFrame(tick)
      } else {
        frames = 0
        sampleTime = 0
        stamp = 0
      }
    }
    function tick(time: number) {
      draw(time)
    }
    let previous = latest.current
    function redraw() {
      cancelAnimationFrame(frame)
      draw(performance.now(), true)
    }
    invalidate.current = () => {
      const p = latest.current
      if (
        previous.theme !== p.theme ||
        previous.maxDpr !== p.maxDpr ||
        previous.runState !== p.runState ||
        previous.data !== p.data ||
        previous.action !== p.action ||
        previous.glow !== p.glow ||
        previous.bars !== p.bars
      )
        redraw()
      previous = p
    }
    const resize = new ResizeObserver(redraw)
    resize.observe(host)
    redraw()
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      invalidate.current = () => {}
    }
  }, [data.length, valid])
  if (!valid)
    return (
      <div role="status">{props.lang === 'en' ? 'Provide one to four metrics' : '请提供 1 至 4 条指标'}</div>
    )
  return (
    <div
      style={{
        height: '100%',
        display: 'grid',
        placeItems: 'center',
        background:
          props.theme === 'dark' ? 'var(--optic-surface, #0c1424)' : 'var(--optic-surface, #f6faff)',
        fontFamily: '"Segoe UI",sans-serif',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <div
        ref={root}
        style={{
          width: '91%',
          maxWidth: 770,
          height: '96%',
          maxHeight: 520,
          display: 'grid',
          gridTemplateRows: '41% repeat(' + data.length + ',1fr)',
          position: 'relative',
          color: dark ? '#e8f4ff' : '#233759',
        }}
      >
        <svg width="0" height="0" style={{ position: 'absolute' }}>
          <defs>
            <filter id={id} x="-100%" y="-100%" width="300%" height="300%">
              <feGaussianBlur stdDeviation="3" />
            </filter>
          </defs>
        </svg>
        <canvas
          ref={canvas}
          style={{ display: 'block', width: '100%', height: '100%', minHeight: 0, minWidth: 0 }}
        />
        {data.map(({ label, color: c }, i) => (
          <div
            data-line=""
            key={i}
            onPointerEnter={() => {
              if (runState !== 'paused') pointer.current = i
            }}
            onPointerLeave={() => (pointer.current = -1)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '.55em',
              padding: '0 .28em',
              borderRadius: '.9em',
              minWidth: 0,
              willChange: 'transform',
            }}
          >
            <svg
              viewBox="0 0 24 24"
              width="1.38em"
              height="1.38em"
              style={{ flexShrink: 0, color: c, overflow: 'visible' }}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinejoin="round"
            >
              <path d={shapes[i % 4]} filter={'url(#' + id + ')'} opacity={glow} />
              <path d={shapes[i % 4]} />
            </svg>
            <span
              title={label}
              style={{
                width: 'clamp(3em,15%,8em)',
                fontWeight: 600,
                overflow: 'hidden',
                whiteSpace: 'nowrap',
                textOverflow: 'ellipsis',
              }}
            >
              {label}
            </span>
            <div
              style={{
                flex: 1,
                boxSizing: 'border-box',
                height: '1.17em',
                borderRadius: 50,
                padding: '.18em',
                background: dark ? '#060e1c' : '#e8eff9',
                boxShadow: dark
                  ? 'inset 0 2px 5px #000,0 1px #fff2'
                  : 'inset 0 2px 4px #3f608e44,0 1px 1px white',
              }}
            >
              <div
                style={{
                  height: '100%',
                  borderRadius: 50,
                  background: c + '1a',
                  boxShadow: 'inset 0 1px 2px #163f731f',
                }}
              >
                <div
                  data-tube=""
                  style={{
                    position: 'relative',
                    height: '100%',
                    borderRadius: 50,
                    background:
                      'linear-gradient(180deg,#fff9,transparent 46%,#07235b35 88%,#fff7),linear-gradient(90deg,' +
                      c +
                      'a8,' +
                      c +
                      ')',
                    boxShadow: 'inset 0 1px 0 #fffc,0 3px ' + glow * 13 + 'px ' + c + '6a',
                  }}
                >
                  <i
                    style={{
                      position: 'absolute',
                      top: '14%',
                      left: '.32em',
                      right: '.32em',
                      height: '1px',
                      background: 'linear-gradient(90deg,transparent,white,#fffa)',
                      borderRadius: 8,
                    }}
                  />
                  <i
                    style={{
                      position: 'absolute',
                      right: '-.12em',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      width: '.85em',
                      height: '.85em',
                      borderRadius: 99,
                      background: 'radial-gradient(circle at 42% 32%,white 16%,' + c + ' 65%,white)',
                      boxShadow: '0 0 6px ' + c + ',inset 0 0 2px #fff',
                    }}
                  />
                </div>
              </div>
            </div>
            <strong style={{ width: '2.7em', textAlign: 'right' }} />
            <small
              style={{
                width: '4.75em',
                flexShrink: 0,
                whiteSpace: 'nowrap',
                textAlign: 'center',
                fontSize: '.86em',
                fontWeight: 600,
                padding: '.13em 0',
                borderRadius: 12,
              }}
            />
          </div>
        ))}
      </div>
    </div>
  )
}
`;export{e as default};
