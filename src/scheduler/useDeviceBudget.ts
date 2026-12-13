import { useSyncExternalStore } from 'react'

export const MAX_ACTIVE_WEBGL = 6

// A known low-memory device wins over a wide viewport. Classify tablet widths
// before the coarse-pointer fallback so a touch tablet can use three contexts.
function budget() {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  if (innerWidth < 768 || (memory !== undefined && memory <= 4)) return 2
  if (innerWidth <= 1024) return 3
  return matchMedia('(pointer: coarse)').matches ? 2 : MAX_ACTIVE_WEBGL
}
function subscribe(notify: () => void) {
  const pointer = matchMedia('(pointer: coarse)')
  pointer.addEventListener('change', notify)
  window.addEventListener('resize', notify)
  return () => {
    pointer.removeEventListener('change', notify)
    window.removeEventListener('resize', notify)
  }
}
export function useDeviceBudget() {
  return useSyncExternalStore(subscribe, budget)
}

export function pixelRatio(limit: number, active: boolean) {
  const cap = active ? (limit === MAX_ACTIVE_WEBGL ? 2 : 1.5) : limit === 2 ? 1 : 1.25
  return Math.min(devicePixelRatio || 1, cap)
}
