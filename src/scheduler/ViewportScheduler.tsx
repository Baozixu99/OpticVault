import {
  createContext,
  useCallback,
  useLayoutEffect,
  useState,
  useContext,
  useMemo,
  type ReactNode,
} from 'react'
import type { RunState } from '../capsules/types'
import { MAX_ACTIVE_WEBGL, useDeviceBudget } from './useDeviceBudget'

export { MAX_ACTIVE_WEBGL }
export type Mode = RunState | 'hibernated'
type Slot = {
  visible: boolean
  focus: boolean
  gpu: boolean
  state: Mode
  used: number
  update: (mode: Mode) => void
}

// One observer for the wall. The stage owns an exclusive lease while open.
// Within the wall prefer pointer focus, distance to the viewport centre,
// then most recently used on a tie. Release before granting new leases.
export class Pool {
  limit = MAX_ACTIVE_WEBGL
  slots = new Map<Element, Slot>()
  observer?: IntersectionObserver
  paused = false
  covered = false
  private tick = 0
  private frame = 0
  private crowded = false
  private lastScroll = 0
  private lastY = 0
  private coast = 0
  get flinging() {
    return this.coast !== 0
  }
  // Avoid compiling a shader for a tile passing through during a fling.
  // Existing GPU frames stay live. Unfocused CPU canvases hold their last
  // bitmap during rapid travel, and pointer focus always wins.
  private scroll = () => {
    const now = performance.now()
    const travel = Math.abs(window.scrollY - this.lastY)
    if (travel > Math.max(3, Math.min(60, now - this.lastScroll) * 0.65)) {
      const starting = !this.coast
      window.clearTimeout(this.coast)
      this.coast = window.setTimeout(() => {
        this.coast = 0
        document.documentElement.removeAttribute('data-optic-scroll')
        this.reconcile()
      }, 135)
      if (starting) {
        document.documentElement.setAttribute('data-optic-scroll', '')
        this.reconcile()
      }
    }
    this.lastScroll = now
    this.lastY = window.scrollY
    this.reposition()
  }
  private reposition = () => {
    if (this.crowded && !this.frame)
      this.frame = requestAnimationFrame(() => {
        this.frame = 0
        this.reconcile()
      })
  }
  listen() {
    this.lastY = window.scrollY
    window.addEventListener('scroll', this.scroll, { passive: true })
    window.addEventListener('resize', this.reposition)
    return () => {
      window.removeEventListener('scroll', this.scroll)
      clearTimeout(this.coast)
      this.coast = 0
      document.documentElement.removeAttribute('data-optic-scroll')
      window.removeEventListener('resize', this.reposition)
      cancelAnimationFrame(this.frame)
      this.observer?.disconnect()
      this.observer = undefined
    }
  }
  observe(el: Element, gpu: boolean, update: Slot['update']) {
    this.observer ??= new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const slot = this.slots.get(entry.target)
          if (!slot) continue
          slot.visible = entry.isIntersecting && entry.intersectionRatio > 0
          if (!slot.visible) slot.focus = false
        }
        this.reconcile()
      },
      { threshold: [0, 0.001] },
    )
    this.slots.set(el, { visible: false, focus: false, gpu, state: 'hibernated', used: 0, update })
    this.observer.observe(el)
    return () => {
      this.observer?.unobserve(el)
      this.slots.delete(el)
      this.reconcile()
    }
  }
  focus(el: Element, value: boolean) {
    const slot = this.slots.get(el)
    if (!slot || slot.focus === value) return
    if (value) {
      for (const other of this.slots.values()) other.focus = false
      slot.used = ++this.tick
    }
    slot.focus = value
    this.reconcile()
  }
  reconcile() {
    const awaiting = (el: Element, s: Slot) =>
      this.coast !== 0 && !s.focus && s.state === 'hibernated' && el.hasAttribute('data-preview')
    const candidates = [...this.slots].filter(
      ([el, s]) => !this.covered && s.visible && s.gpu && !awaiting(el, s),
    )
    this.crowded = candidates.length > this.limit
    if (this.crowded) {
      const distances = new Map<Slot, number>()
      for (const [el, slot] of candidates) {
        const r = el.getBoundingClientRect()
        distances.set(slot, (r.left + r.right - innerWidth) ** 2 + (r.top + r.bottom - innerHeight) ** 2)
      }
      candidates.sort(
        ([, a], [, b]) =>
          Number(b.focus) - Number(a.focus) || distances.get(a)! - distances.get(b)! || b.used - a.used,
      )
    }
    const chosen = new Set(candidates.slice(0, this.limit).map(([, s]) => s))
    const wake: Slot[] = []
    for (const [el, slot] of this.slots) {
      if (awaiting(el, slot)) continue
      if (this.covered || !slot.visible || (slot.gpu && !chosen.has(slot))) {
        if (slot.state !== 'hibernated') {
          slot.state = 'hibernated'
          slot.update(slot.state)
        }
      } else wake.push(slot)
    }
    for (const slot of wake) {
      const mode =
        this.paused || (this.flinging && !slot.gpu && !slot.focus)
          ? 'paused'
          : slot.focus
            ? 'active'
            : 'ambient'
      if (slot.state === mode) continue
      if (slot.state === 'hibernated' || mode === 'active') slot.used = ++this.tick
      slot.state = mode
      slot.update(mode)
    }
  }
}
const Context = createContext<{ pool: Pool; limit: number } | null>(null)
export function usePool() {
  const value = useContext(Context)
  if (!value) throw new Error('Missing ViewportScheduler')
  return value
}
export function useHidden() {
  const [hidden, setHidden] = useState(document.hidden)
  const sync = useCallback(() => setHidden(document.hidden), [])
  useLayoutEffect(() => {
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [sync])
  return hidden
}
export function ViewportScheduler({
  children,
  paused,
  covered,
}: {
  children: ReactNode
  paused: boolean
  covered: boolean
}) {
  const limit = useDeviceBudget()
  const pool = useMemo(() => new Pool(), [])
  const value = useMemo(() => ({ pool, limit }), [pool, limit])
  useLayoutEffect(() => {
    pool.limit = limit
    pool.paused = paused
    pool.covered = covered
    pool.reconcile()
  }, [pool, paused, covered, limit])
  useLayoutEffect(() => pool.listen(), [pool])
  return <Context.Provider value={value}>{children}</Context.Provider>
}
