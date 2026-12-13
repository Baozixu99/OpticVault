import { useRef, type PointerEvent } from 'react'
import type { Control } from '../capsules/types'

type Point = { x: number; y: number }
const span = (points: Map<number, Point>) => {
  const [a, b] = points.values()
  return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
}

// Only the second finger promotes a drag to a pinch. Transferring capture
// clears the engine's drag without a spurious click, doorbell or obstacle.
export function usePinch(control: Control | undefined, zoom: number, change: (value: number) => void) {
  const fingers = useRef(new Map<number, Point>())
  const initial = useRef<{ span: number; zoom: number } | null>(null)
  if (control?.type !== 'number') return {}
  const { min, max, step } = control
  const points = fingers.current
  function down(e: PointerEvent<HTMLElement>) {
    if (e.pointerType !== 'touch' || !(e.target instanceof HTMLCanvasElement)) return
    points.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (points.size < 2) return
    e.stopPropagation()
    if (points.size === 2) initial.current = { span: span(points), zoom }
    for (const id of points.keys()) e.currentTarget.setPointerCapture(id)
  }
  function move(e: PointerEvent<HTMLElement>) {
    if (!points.has(e.pointerId)) return
    points.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const start = initial.current
    if (!start) return
    e.stopPropagation()
    if (points.size !== 2) return
    const value = (start.zoom * span(points)) / start.span
    const rounded = min + step * Math.round((value - min) / step)
    const next = Math.max(min, Math.min(max, Number(rounded.toFixed(4))))
    if (next !== zoom) change(next)
  }
  function end(e: PointerEvent<HTMLElement>) {
    if (!points.delete(e.pointerId)) return
    if (initial.current) e.stopPropagation()
    if (!points.size) initial.current = null
  }
  return {
    onPointerDownCapture: down,
    onPointerMoveCapture: move,
    onPointerUpCapture: end,
    onPointerCancelCapture: end,
  }
}
