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
export type Mode = RunState | 'hibernated'
type Slot = {
  visible: boolean
  focus: boolean
  gpu: boolean
  state: Mode
  update: (mode: Mode) => void
}

// A single observer arbitrates GPU leases across the entire gallery. Losing
// cards snapshot before their React subtree is detached. Pausing keeps leases.
export class Pool {
  slots = new Map<Element, Slot>()
  observer?: IntersectionObserver
  paused = false
  covered = false
  count = 0
  onCount = (_n: number) => {}
  observe(el: Element, gpu: boolean, update: Slot['update']) {
    this.observer ??= new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const slot = this.slots.get(entry.target)
          if (slot) slot.visible = entry.isIntersecting && entry.intersectionRatio > 0
        }
        this.reconcile()
      },
      { threshold: [0, 0.001] },
    )
    this.slots.set(el, { visible: false, focus: false, gpu, state: 'hibernated', update })
    this.observer.observe(el)
    return () => {
      this.observer?.unobserve(el)
      this.slots.delete(el)
      this.reconcile()
    }
  }
  focus(el: Element, value: boolean) {
    const slot = this.slots.get(el)
    if (slot && slot.focus !== value) {
      slot.focus = value
      this.reconcile()
    }
  }
  reconcile() {
    let available = 6,
      running = 0
    const next = new Map<Slot, Mode>()
    const ordered = [...this.slots.values()].sort((a, b) => Number(b.focus) - Number(a.focus))
    for (const s of ordered) {
      const asleep = this.covered || !s.visible || (s.gpu && available-- <= 0)
      const mode = asleep ? 'hibernated' : this.paused ? 'paused' : s.focus ? 'active' : 'ambient'
      if (mode === 'ambient' || mode === 'active') running++
      if (mode !== s.state) next.set(s, mode)
    }
    for (const [s, mode] of next) {
      s.state = mode
      s.update(mode)
    }
    if (this.count !== running) this.onCount((this.count = running))
  }
}
const Context = createContext<Pool | null>(null)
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
  onCount,
}: {
  children: ReactNode
  paused: boolean
  covered: boolean
  onCount: (n: number) => void
}) {
  const pool = useMemo(() => new Pool(), [])
  useLayoutEffect(() => {
    pool.onCount = onCount
    pool.paused = paused
    pool.covered = covered
    pool.reconcile()
  }, [pool, paused, covered, onCount])
  useLayoutEffect(() => () => pool.observer?.disconnect(), [pool])
  return <Context.Provider value={pool}>{children}</Context.Provider>
}
