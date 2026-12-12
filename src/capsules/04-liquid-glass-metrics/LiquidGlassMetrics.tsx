'use client'
import { useRef, useLayoutEffect, useId } from 'react'

export type Metric = { label: string; value: number; change: number; color: string }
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
const sample = [
  { label: 'GPU', value: 84, change: 8.2, color: '#2563eb' },
  { label: 'NPU', value: 68, change: 4.7, color: '#8545f6' },
  { label: 'RAM', value: 57, change: -2.4, color: '#06a39d' },
]
const shapes = [
  'M4 4h16v16H4z M9 9h6v6H9z M8 1v3m8-3v3M8 20v3m8-3v3M1 8h3m-3 8h3m16-8h3m-3 8h3',
  'M12 2 3 7v10l9 5 9-5V7z M3 7l9 5 9-5m-9 5v10 M7.5 4.5l9 5',
  'M3 6q9-7 18 0v12q-9 7-18 0z M3 6q9 7 18 0 M3 12q9 7 18 0',
  'M1 12h5l4-9 4 18 4-9h5',
]
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))

export default function LiquidGlassMetrics(props: LiquidGlassMetricsProps = {}) {
  const { data = sample, theme = 'light', glow = 0.65, runState = 'active' } = props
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
      const n = p.bars ?? 26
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
      let mean = 0
      const randomize = p.action !== action
      rows.forEach((r, i) => {
        if (prevData !== data) {
          r.target = data[i].value
          r.delta = data[i].change
        }
        if (randomize) {
          const goal = 25 + Math.random() * 73
          r.delta = goal - r.target
          r.target = goal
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
        mean += r.value / rows.length
        const value = clamp(r.value, 0, 100)
        r.bar.style.width = value + '%'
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
        const x = (i + 0.12) * pitch,
          f = i / n,
          phase = elapsed * 2.4
        const wave =
          0.33 +
          0.27 * Math.sin(f * 13 - phase) +
          0.14 * Math.cos(f * 19 + phase * 1.3) +
          0.1 * Math.cos(i * 3.7 + phase) +
          mean * 0.0031
        const bh = clamp(wave, 0.14, 0.99) * (h - 9),
          y = h - bh - 4
        ctx.beginPath()
        ctx.roundRect(x, y, bw, bh, bw / 2)
        ctx.shadowColor = colors[i] + (dark ? 'e0' : '78')
        ctx.shadowBlur = (dark ? 12 : 6) * (p.glow ?? 0.65) * dpr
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
        ctx.ellipse(x + bw * 0.45, y + bw * 0.28, bw * 0.24, bw * 0.11, -0.25, 0, Math.PI * 2)
        ctx.fillStyle = '#fff9'
        ctx.fill()
      }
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
  }, [data.length])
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
                width: '3em',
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
                width: '4em',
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
