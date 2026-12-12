const n=`'use client'
import { useLayoutEffect, useRef } from 'react'

export type SpatialClipWipeProps = {
  theme?: 'light' | 'dark'
  runState?: 'active' | 'ambient' | 'paused'
  lang?: 'zh' | 'en'
  maxDpr?: number
  timeScale?: number
  onTelemetry?: (stats: { fps: number; metric: string }) => void
  amplitude?: number
  frequency?: number
  sweep?: number
  tilt?: number
  dimensionLines?: boolean
}

const tau = 2 * Math.PI
const { sin, cos, hypot, min, max, sqrt } = Math
const clamp = (x: number, lo: number, hi: number) => max(lo, min(hi, x))

// Counter-propagating modes of a driven string, evaluated analytically.
// Both renderers consume the same centreline, follower axles and crank pins.
function wave(s: number, t: number) {
  return 0.63 * sin(13 * s - t * 1.9) + 0.37 * sin(26 * s + 3.8 * t)
}
type Axis = {
  x: number
  y: number
  radius: number
  angle: number
  pinX: number
  pinY: number
  disc: number
  period: number
  k: number
}

function pin(k: number, t: number, pitch: number, height: number, amplitude: number) {
  const orbitPitch = min(pitch, height * 0.56)
  const radius = (k === 2 ? 0.34 : k % 2 ? 0.215 : 0.156) * orbitPitch
  const disc = radius * 0.54
  const period = (k % 2 ? -1 : 1) * (0.9 + 0.32 * Math.pow((orbitPitch * 0.34) / radius, 1.5))
  const angle = k * 2.51 + t * period
  const s = (k + 0.5) / 5
  const x = s * 5 * pitch
  const y = height * 0.5 + amplitude * wave(s, t)
  return {
    x,
    y,
    radius,
    angle,
    pinX: x + radius * cos(angle),
    pinY: y + radius * sin(angle),
    disc,
    period,
    k,
  }
}

export default function SpatialClipWipe(props: SpatialClipWipeProps = {}) {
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
      if (e.pointerId === grip) drag()
    }
    function leave() {
      if (grip >= 0) {
        grip = -1
        released = elapsed
        droppedAt = position
      }
      pointer.x = pointer.y = -1e5
    }
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerleave', leave)
    canvas.addEventListener('pointercancel', leave)

    let position = 0.5,
      droppedAt = 0.5,
      released = -4,
      phase = 0,
      mechanics = 0
    let grip = -1
    function drag() {
      position = clamp(
        (pointer.x + (pointer.y - height * 0.5) * (current.current.tilt ?? 0.31)) / width,
        0,
        1,
      )
      released = elapsed
      droppedAt = position
    }
    function press(e: PointerEvent) {
      if (current.current.runState === 'paused' || grip >= 0 || e.button !== 0) return
      grip = e.pointerId
      canvas.setPointerCapture(grip)
      const rect = canvas.getBoundingClientRect()
      pointer.x = e.clientX - rect.left
      pointer.y = e.clientY - rect.top
      drag()
    }
    function release(e: PointerEvent) {
      if (e.pointerId !== grip) return
      grip = -1
      released = elapsed
      droppedAt = position
    }
    canvas.addEventListener('pointerdown', press)
    canvas.addEventListener('lostpointercapture', release)
    canvas.addEventListener('pointerup', release)
    // A fixed sequence avoids both RNG work in the render loop and flicker.
    const seeds = new Float32Array(2400)
    let seed = 866
    for (let i = 0; i < seeds.length; ++i) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      seeds[i] = seed / 4294967296
    }

    function draw(dt: number) {
      const {
        theme = 'light',
        amplitude = 0.76,
        frequency = 1,
        sweep = 0.64,
        tilt = 0.31,
        dimensionLines = true,
      } = current.current
      const dark = theme === 'dark'
      elapsed += dt
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx.clearRect(0, 0, width, height)
      ctx.save()
      phase += dt * sweep
      mechanics += dt * frequency
      if (sweep && grip < 0 && elapsed > released + 1.05) {
        const blend = clamp(elapsed - released - 1.05, 0, 1)
        position = droppedAt + (0.5 + 0.31 * sin(phase) - droppedAt) * blend * blend * (3 - 2 * blend)
      }
      // Use physical CSS pixels for the grid, and a floating pitch for the machine.
      const mid = height / 2,
        pitch = width / 5,
        split = position * width
      const scale = min(height / 195, width / 580)
      const lift = min(height * 0.25, pitch * 0.87) * amplitude
      const shafts = Array.from({ length: 5 }, (_, k) => pin(k, mechanics, pitch, height, lift))
      const yAt = (x: number) => mid + lift * wave(x / width, mechanics)
      const edge = (y: number) => split - (y - mid) * tilt
      const unit = clamp(scale, 0.8, 1.7)
      const blue = dark ? '#1353af' : '#1658c0'
      const paper = dark ? '#d2e5ff' : '#eff8ff'
      const cyan = dark ? '#37ebff' : '#00e7ff'
      const pink = dark ? '#fa57e9' : '#e959ff'

      function stroke(color: string, weight = 1) {
        ctx.strokeStyle = color
        ctx.lineWidth = weight * unit
        ctx.stroke()
      }
      function line(x: number, y: number, u: number, v: number, color: string, weight = 1) {
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(u, v)
        stroke(color, weight)
      }
      function arc(x: number, y: number, r: number, color: string, weight = 1, a = 0, b = tau) {
        ctx.beginPath()
        ctx.arc(x, y, r, a, b)
        stroke(color, weight)
      }
      function ball(x: number, y: number, r: number, color: string | CanvasGradient) {
        ctx.beginPath()
        ctx.arc(x, y, r, 0, tau)
        ctx.fillStyle = color
        ctx.fill()
      }
      function mote(x: number, y: number, r: number) {
        ctx.moveTo(x + r, y)
        ctx.arc(x, y, r, 0, tau)
      }
      function bloom(x: number, y: number, r: number, color: string, intensity = '55') {
        const halo = ctx.createRadialGradient(x, y, 0, x, y, r)
        halo.addColorStop(0, color + intensity)
        halo.addColorStop(1, color + '00')
        ctx.fillStyle = halo
        ctx.fillRect(x - r, y - r, r * 2, r * 2)
      }
      function track(color: string, weight: number, offset = 0) {
        ctx.beginPath()
        for (let x = 0; x < width + 4; x += 3) ctx.lineTo(x, yAt(x) + offset)
        stroke(color, weight)
      }
      // Reserve complete labels before drawing. Neither the diagonal clip
      // nor a neighboring bearing may cut through a live measurement.
      const labels: { x: number; y: number; w: number; text: string }[] = []
      const fontSize = clamp(10 * unit, 9, 14)
      ctx.font = '500 ' + fontSize + 'px monospace'
      const labelH = fontSize + 4
      function label(text: string, cx: number, cy: number) {
        const w = ctx.measureText(text).width + 6,
          x = cx - w / 2,
          y = cy - labelH / 2
        if (
          x < 3 ||
          y < 3 ||
          x + w > width - 3 ||
          y + labelH > height - 3 ||
          x + w > min(edge(y), edge(y + labelH)) - 5 * unit
        )
          return false
        const overlap = (u: number, v: number, r: number) =>
          hypot(max(0, Math.abs(u - cx) - w / 2), max(0, Math.abs(v - cy) - labelH / 2)) < r
        if (overlap(split, mid, 15 * unit)) return false
        for (const s of shafts)
          if (overlap(s.x, s.y, s.radius * 0.83) || overlap(s.pinX, s.pinY, s.disc * 0.49 + 2)) return false
        if (labels.some((l) => Math.abs(y - l.y) < labelH + 2 && x < l.x + l.w + 2 && l.x < x + w + 2))
          return false
        labels.push({ x, y, w, text })
        return true
      }
      function arrow(x: number, y: number, angle: number, size: number) {
        ctx.beginPath()
        for (const sign of [-1, 1]) {
          ctx.moveTo(x, y)
          ctx.lineTo(x - size * cos(angle + sign * 0.45), y - size * sin(angle + sign * 0.45))
        }
        stroke(blue, 1)
      }
      function axis({ x, y, disc, radius, angle, pinX, pinY, k }: Axis) {
        ctx.setLineDash([3 * unit, 3 * unit])
        arc(x, y, radius, blue, 0.7)
        line(x - radius * 1.13, y, x + radius * 1.13, y, blue + '96', 0.72)
        line(x, y - radius * 1.13, x, y + radius * 1.13, blue + '96', 0.72)
        ctx.setLineDash([])
        ball(x, y, disc, paper)
        arc(x, y, disc, blue, 1.25)
        arc(x, y, disc * 0.67, blue, 0.72)
        for (let i = 0; i < 24; i++) {
          const a = angle + (i * tau) / 24
          const inner = disc * (i % 3 ? 0.83 : 0.72)
          line(x + cos(a) * inner, y + sin(a) * inner, x + cos(a) * disc, y + sin(a) * disc, blue, 0.8)
        }
        line(x, y, pinX, pinY, blue, 5.3)
        line(x, y, pinX, pinY, paper, 2.7)
        for (const [u, v, r] of [
          [x, y, disc * 0.26],
          [pinX, pinY, disc * 0.43],
        ]) {
          ball(u, v, r, paper)
          arc(u, v, r, blue, 1.25)
          ball(u, v, r * 0.45, blue)
        }
        if (!dimensionLines) return
        const sign = k % 2 ? 1 : -1
        const a = ((angle % tau) + tau) % tau
        arc(x, y, radius * 0.74, blue, 1, 0, a)
        // The arc arrow follows the measured crank pin. Report clockwise
        // displacement relative to the local horizontal, modulo one turn.
        arrow(
          x + radius * 0.74 * cos(a),
          y + radius * 0.74 * sin(a),
          a + Math.PI / 2,
          min(radius * 0.21, 5 * unit),
        )
        const degrees = (a * 180) / Math.PI
        const angleText = ((Math.round(degrees * 10) / 10) % 360).toFixed(1) + '°'
        const sideY = radius + fontSize * 1.35
        for (const sy of [-sign, sign]) {
          if (label(angleText, x, y + sy * sideY) || label(angleText, x, y + sy * (sideY + labelH + 2))) break
        }
        const note = 'R' + disc.toFixed(1)
        const halfWidth = ctx.measureText(note).width * 0.5 + 3
        // Choose the best free quadrant around the moving axle. Place the
        // arrow at the true rim and preserve the elbow attached to its label.
        for (const [sx, sy] of [
          [1, sign],
          [-1, sign],
          [1, -sign],
          [-1, -sign],
        ]) {
          const ex = x + sx * radius * 0.89,
            ey = y + sy * (radius * 1.13 + fontSize * 0.55)
          const cx = ex + sx * (halfWidth + 3 * unit)
          if (!label(note, cx, ey)) continue
          const dir = Math.atan2(ey - y, ex - x)
          const x0 = x + cos(dir) * disc,
            y0 = y + sin(dir) * disc
          line(x0, y0, ex, ey, blue, 0.8)
          line(ex, ey, cx, ey, blue, 0.8)
          arrow(x0, y0, dir + Math.PI, min(4 * unit, disc * 0.56))
          break
        }
      }

      function blueprint() {
        ctx.fillStyle = paper
        ctx.fillRect(0, 0, width, height)
        const grid = 13 * unit
        for (let i = 0; i * grid < width; i++)
          line(i * grid, 0, i * grid, height, blue + (i % 5 ? '18' : '33'), 0.65)
        for (let i = 0; i * grid < height; i++)
          line(0, i * grid, width, i * grid, blue + (i % 5 ? '18' : '33'), 0.65)
        for (let i = 0; i <= 30; i++) {
          const x = (i * width) / 30,
            y = yAt(x)
          line(x, mid, x, y, blue + '66', 0.85)
          ball(x, y, 1.7 * unit, blue)
          line(x - 2 * unit, mid, x + 2 * unit, mid, blue + '88')
        }
        track(blue, 1.3)
        for (let i = 1; i < shafts.length; ++i) {
          const l = shafts[i - 1],
            r = shafts[i]
          line(l.pinX, l.pinY, r.pinX, r.pinY, blue + 'bc', 0.86)
          if (!dimensionLines) continue
          const y = i % 2 ? height - unit * 22 : unit * 21
          for (const s of [l, r]) {
            line(s.pinX, s.pinY, s.pinX, y + unit * 4, blue + '83', 0.7)
            line(s.pinX - unit * 3, y + unit * 3, s.pinX + unit * 3, y - unit * 3, blue, 0.9)
          }
          line(l.pinX, y, r.pinX, y, blue, 0.8)
          // The quantity is a horizontal projection between moving pins.
          const span = (r.pinX - l.pinX).toFixed(2)
          const cx = (l.pinX + r.pinX) / 2
          if (!label(span, cx, y - labelH * 0.63)) label(span, cx, y + labelH * 0.63)
        }
        for (const s of shafts) if (s.x - pitch < max(edge(0), edge(height))) axis(s)
        ctx.textBaseline = 'middle'
        ctx.textAlign = 'center'
        for (const l of labels) {
          ctx.fillStyle = paper + 'ef'
          ctx.fillRect(l.x, l.y, l.w, labelH)
          ctx.fillStyle = blue
          ctx.fillText(l.text, l.x + l.w / 2, l.y + labelH / 2)
        }
      }

      function plasma(s: Axis) {
        const { x, y, disc, radius, k, pinX, pinY } = s
        const hue = k % 2 ? pink : cyan
        const grid = 4 * unit
        // Halftone eclipse cast by the orbiting shell.
        ctx.fillStyle = hue + '6a'
        ctx.beginPath()
        for (let i = -8; i <= 8; ++i)
          for (let j = -8; j <= 8; ++j) {
            const r = 1.75 * unit * max(0, 1 - hypot(i, j) / 8)
            if (r === 0) continue
            const u = x + disc + i * grid,
              v = y + disc + j * grid
            ctx.moveTo(u + r, v)
            ctx.arc(u, v, r, 0, tau)
          }
        ctx.fill()
        bloom(x, y, radius * 1.8, hue)
        arc(x, y, radius, hue + '96', 0.8)
        arc(x, y, radius * 0.74, hue + '68', 0.6, 0, ((s.angle % tau) + tau) % tau)
        line(x, y, pinX, pinY, hue, 1.15)
        ctx.globalCompositeOperation = 'source-over'
        const globe = ctx.createRadialGradient(x - disc * 0.3, y - disc * 0.42, 0, x, y, disc)
        globe.addColorStop(0, '#ffffff')
        globe.addColorStop(0.26, hue)
        globe.addColorStop(0.81, '#4031bc')
        globe.addColorStop(1, hue)
        ball(x, y, disc, globe)
        arc(x, y, disc, '#f1faff', 1)
        if (dark) ctx.globalCompositeOperation = 'lighter'
        // Re-evaluate the same moving axle at prior timestamps. The trail
        // is frame-rate independent and remains visible on the first frame.
        // Layer a velocity-aligned taper beneath discrete sparkles.
        const history = Array.from({ length: 176 }, (_, i) =>
          pin(k, mechanics - (i / 175) * 1.55, pitch, height, lift),
        )
        for (let pass = 0; pass < 9; pass++) {
          const head = pass * 19
          ctx.beginPath()
          for (let j = head; j <= head + 19; j++) ctx.lineTo(history[j].pinX, history[j].pinY)
          ctx.globalAlpha = 0.8 * (1 - pass / 9) ** 2
          stroke(hue, 2.35 - 0.18 * pass)
        }
        for (let i = 175; i >= 0; --i) {
          const u = i / 175,
            shift = (seeds[i] * 2 - 1) * disc * u
          const old = history[i]
          const tx = old.pinX + shift * cos(old.angle),
            ty = old.pinY + shift * sin(old.angle)
          ctx.globalAlpha = (1 - u) ** 1.5
          ball(tx, ty, unit * (0.65 + seeds[(i * i) % 197]), i % 3 ? hue : '#ffffff')
          const theta = tau * seeds[i] + 0.5 * mechanics
          const r = disc * (0.55 + sqrt(u) * 1.5)
          ball(x + cos(theta) * r, y + sin(theta) * r, unit * 0.8, hue)
        }
        ctx.globalAlpha = 1
        bloom(pinX, pinY, disc * 1.65, hue, 'f0')
        ball(pinX, pinY, disc * 0.43, hue)
        ball(pinX, pinY, disc * 0.32, '#fffaff')
      }

      function aftermath() {
        ctx.fillStyle = dark ? '#090b20' : '#11143f'
        ctx.fillRect(0, 0, width, height)
        if (dark) ctx.globalCompositeOperation = 'lighter'
        bloom(0.68 * width, 0.8 * height, width * 0.34, '#5941ff', '84')
        bloom(0.96 * width, 0.32 * height, width * 0.36, '#0097eb', '48')
        ctx.beginPath()
        for (let i = 0; i < 220; ++i) {
          const x = seeds[i] * width,
            y = seeds[(i * i) % 499] * height
          mote(x, y, unit * (0.25 + seeds[i * 2]))
        }
        ctx.fillStyle = '#b4dcff99'
        ctx.fill()
        const energy = ctx.createLinearGradient(0, 0, width, 0)
        energy.addColorStop(0, cyan)
        energy.addColorStop(0.29, pink)
        energy.addColorStop(0.53, cyan)
        energy.addColorStop(0.78, pink)
        energy.addColorStop(1, cyan)
        for (let pass = 1; pass <= 6; ++pass) track('#5a59ff22', 3 * pass)
        track('#d8fcff', 1.4)
        ctx.beginPath()
        for (let i = 0; i < 860; i++) {
          const x = width * ((seeds[i] + mechanics * (0.02 + seeds[2 * i] * 0.038)) % 1)
          const y = yAt(x)
          const off = (seeds[(i * i) % 1309] - 0.5) * pitch * 0.48 * seeds[i * 2] ** 3
          mote(x, y + off, unit * (0.54 + 0.83 * seeds[i]))
        }
        ctx.fillStyle = energy
        ctx.fill()
        for (let i = 1; i < shafts.length; ++i) {
          const l = shafts[i - 1],
            r = shafts[i]
          line(l.pinX, l.pinY, r.pinX, r.pinY, '#c8e8ff9c', 0.9)
        }
        for (const s of shafts) if (s.x + pitch > min(edge(0), edge(height))) plasma(s)
      }

      for (const left of [true, false]) {
        ctx.save()
        ctx.beginPath()
        ctx.moveTo(edge(0), 0)
        ctx.lineTo(edge(height), height)
        ctx.lineTo(left ? 0 : width, height)
        ctx.lineTo(left ? 0 : width, 0)
        ctx.clip()
        if (left) blueprint()
        else aftermath()
        ctx.restore()
      }
      ctx.shadowBlur = 14 * ratio
      ctx.shadowColor = cyan
      line(edge(0), 0, edge(height), height, cyan, 4.5)
      line(edge(0), 0, edge(height), height, 'white', 1.9)
      ctx.shadowBlur = 0
      ball(split, mid, 13 * unit, '#f9feff')
      arc(split, mid, 13 * unit, '#3c7cff', 1.35)
      for (const dir of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(split + dir * 2.5 * unit, mid - 4 * unit)
        ctx.lineTo(split + dir * 6.5 * unit, mid)
        ctx.lineTo(split + dir * 2.5 * unit, mid + 4 * unit)
        stroke(blue, 1.6)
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
          metric: \`\${Math.round(position * 100)}% CAD\`,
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
      canvas.removeEventListener('pointerdown', press)
      canvas.removeEventListener('lostpointercapture', release)
      canvas.removeEventListener('pointerup', release)
    }
  }, [])
  return (
    <canvas
      ref={surface}
      style={{ display: 'block', width: '100%', height: '100%', touchAction: 'none', cursor: 'ew-resize' }}
    />
  )
}
`;export{n as default};
