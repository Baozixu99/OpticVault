import { Suspense, useLayoutEffect, useRef, useState } from 'react'
import { capsules } from '../../capsules'
import type { Lang, Params } from '../../capsules/types'
import { useDeviceBudget } from '../../scheduler/useDeviceBudget'
import './showreel.css'

// All cues use the same controls and canvas events as a visitor. No recorded
// images, simulation overrides or timeline code enter the distributed TSX.
const grid = [3, 2, 22, 24]
// Keep all four panels live on a two-context budget. The arm runs in 2D.
const compactGrid = [3, 2, 22, 10]
const scenes: Record<number, { title: string; note: string; dark: boolean; params: Params }> = {
  3: {
    title: 'Ink in motion',
    note: 'Navier–Stokes',
    dark: false,
    params: { vorticity: 14, jetSpeed: 1.1, persistence: 1.8 },
  },
  2: {
    title: 'Particle cyclist',
    note: 'Two-bone IK',
    dark: true,
    params: { cadence: 78, repulsion: 2.6, recovery: 11, accent: '#ff8a41' },
  },
  22: {
    title: 'LiDAR flight planner',
    note: 'ESDF / B-spline',
    dark: true,
    params: { speed: 1.8, azimuths: 128, margin: 0.2 },
  },
  24: {
    title: 'Cross-domain IPC',
    note: 'MMIO / RTOS',
    dark: false,
    params: { flood: true, bulkRate: 1.85 },
  },
  8: {
    title: 'Crystal prism',
    note: 'Signal injection',
    dark: true,
    params: { spin: 0.45, autoScan: false },
  },
  10: { title: 'Mechanical arm', note: 'FABRIK / Verlet', dark: false, params: {} },
  27: { title: 'Silicon under load', note: 'Heat diffusion / DVFS', dark: true, params: {} },
}

function Shot({ id, solo, lang }: { id: number; solo: boolean; lang: Lang }) {
  const scene = scenes[id]
  const { Component, title } = capsules[id - 1]
  const stage = useRef<HTMLDivElement>(null)
  const cursor = useRef<HTMLSpanElement>(null)
  const [action, fire] = useState(0)
  const [zoom, focus] = useState(1)
  const [skeleton, rig] = useState(false)
  const [paused, pause] = useState(document.hidden)
  useLayoutEffect(() => {
    const visibility = () => pause(document.hidden)
    document.addEventListener('visibilitychange', visibility)
    return () => document.removeEventListener('visibilitychange', visibility)
  }, [])
  useLayoutEffect(() => {
    if (paused) return
    const host = stage.current!
    const reticle = cursor.current!
    let frame = 0,
      start = 0,
      pulses = 0,
      active = false
    function tick(now: number) {
      frame = requestAnimationFrame(tick)
      const canvas = host.querySelector('canvas')
      if (!canvas) return
      if (!start) start = now
      const time = (now - start) / 1000
      const seconds = time % 10
      const rate = id === 24 ? 1.35 : id === 22 ? 4.8 : id === 8 ? 1.85 : 0
      if (rate && time >= 2.1 + rate * pulses) {
        pulses++
        fire((v) => v + 1)
      }
      if (id === 22) focus(seconds >= 4.7 && seconds < 7.6 ? 2 : 1)
      if (id === 8) focus(seconds >= 3.8 && seconds < 7.4 ? 2 : 1)
      if (id !== 2 && id !== 10 && id !== 27) return
      const box = canvas.getBoundingClientRect()
      const move = (x: number, y: number, down = false) => {
        canvas.dispatchEvent(
          new PointerEvent(down && !active ? 'pointerdown' : 'pointermove', {
            clientX: box.left + x,
            clientY: box.top + y,
            buttons: down ? 1 : 0,
            bubbles: true,
            pointerType: 'mouse',
            isPrimary: true,
          }),
        )
        reticle.style.transform = 'translate(' + x + 'px,' + y + 'px)'
        reticle.style.opacity = '1'
        active = true
      }
      if (id === 2) {
        const phase = time % 5
        rig(phase >= 3.15 && phase < 4.55)
        if (phase >= 1.9 && phase < 2.97) {
          const u = (phase - 1.9) / 1.07
          const scale = Math.min(box.width / 382, box.height / 291)
          move(
            box.width * 0.53 + (u * 340 - 172) * scale,
            box.height * 0.5 - (38 + 24 * Math.sin(Math.PI * u)) * scale,
          )
          return
        }
      } else if (id === 10) {
        const t = Math.min(3.9, Math.max(0, seconds - 1.35))
        move(box.width * (0.56 + 0.29 * Math.sin(t * 2.45)), box.height * (0.43 + 0.24 * Math.cos(t * 3.5)))
        return
      } else if (seconds >= 2 && seconds < 3.9) {
        const offset = Math.min(box.width, box.height) * 0.18
        move(box.width * 0.5 - offset, box.height * 0.5 - offset, true)
        return
      }
      if (active) {
        if (id === 27) canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
        canvas.dispatchEvent(new PointerEvent('pointerleave', { bubbles: true }))
        reticle.style.opacity = '0'
        active = false
      }
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [paused, id])
  const controls = {
    ...scene.params,
    action,
    ...(id === 8 || id === 22 ? { zoom } : {}),
    ...(id === 2 ? { skeleton } : {}),
  }
  const theme = scene.dark ? 'dark' : 'light'
  return (
    <section className="reel-shot" data-order={id} data-theme={theme}>
      <div className="reel-screen" ref={stage}>
        <Component
          {...controls}
          lang={lang}
          theme={theme}
          runState={paused ? 'paused' : 'active'}
          maxDpr={1.5}
        />
        <span className="reel-reticle" ref={cursor} aria-hidden />
      </div>
      <div className="reel-plate">
        <span className="reel-no">{String(id).padStart(2, '0')}</span>
        <span>{lang === 'zh' ? title.zh : scene.title}</span>
        <i />
        <span className="reel-method">{scene.note}</span>
        {solo && <b>OpticVault</b>}
      </div>
    </section>
  )
}

export default function Showreel() {
  const query = new URLSearchParams(location.search)
  const layout = useDeviceBudget() === 2 ? compactGrid : grid
  const shot = Number(query.get('shot'))
  const solo = Object.hasOwn(scenes, shot)
  const lang = query.get('lang') === 'zh' ? 'zh' : 'en'
  return (
    <main lang={lang} className="showreel" data-solo={solo} aria-label="OpticVault">
      <Suspense fallback={null}>
        {(solo ? [shot] : layout).map((id) => (
          <Shot key={id} id={id} solo={solo} lang={lang} />
        ))}
      </Suspense>
    </main>
  )
}
