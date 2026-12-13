import { useCallback, useState, useRef, useLayoutEffect } from 'react'
import type { Theme } from '../capsules/types'
import { pixelRatio } from './useDeviceBudget'
import { usePool, type Mode } from './ViewportScheduler'
// Capture the frame before WebGL teardown. Keep the synchronous encoder small
// and replace the preview with the full-size WebP once it finishes encoding.
function capture(canvas: HTMLCanvasElement, hasPoster: boolean, publish: (url: string) => void) {
  const ratio = 176 / Math.max(canvas.width, canvas.height)
  if ((!hasPoster && ratio >= 1) || !canvas.toBlob) {
    publish(canvas.toDataURL('image/webp', 0.85))
    return
  }
  // During fast scrolling an existing WebP covers the async full-frame encode.
  // Avoid a synchronous GPU readback and a second encode in the scroll handler.
  if (!hasPoster) {
    const preview = document.createElement('canvas')
    preview.width = Math.max(1, Math.round(canvas.width * ratio))
    preview.height = Math.max(1, Math.round(canvas.height * ratio))
    preview.getContext('2d')?.drawImage(canvas, 0, 0, preview.width, preview.height)
    publish(preview.toDataURL('image/webp', 0.85))
  }
  canvas.toBlob(
    (blob) => {
      if (!blob) return
      const reader = new FileReader()
      reader.onload = () => {
        if (typeof reader.result === 'string') publish(reader.result)
      }
      reader.readAsDataURL(blob)
    },
    'image/webp',
    0.85,
  )
}
export function useCapsuleLifecycle(gpu: boolean, theme: Theme) {
  const { pool, limit } = usePool()
  const surface = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLElement>(null)
  const [state, setState] = useState<Mode>('hibernated')
  // Retain the last 2D bitmap and simulation buffers while asleep. Re-encoding
  // CPU canvases at the scroll boundary would unnecessarily block the main thread.
  const [visited, setVisited] = useState(false)
  const [highResolution, setHighResolution] = useState(false)
  const generation = useRef(0)
  const [snapshot, setSnapshot] = useState('')
  const currentTheme = useRef(theme)
  useLayoutEffect(() => {
    if (currentTheme.current !== theme) {
      generation.current++
      currentTheme.current = theme
      setSnapshot('')
    }
  }, [theme])
  const [ready, setReady] = useState(false)
  // Losing and regaining a lease can be batched into one React commit.
  // Only clear readiness when the GPU canvas has actually been unmounted.
  useLayoutEffect(() => {
    if (gpu && state === 'hibernated') setReady(false)
  }, [gpu, state])
  const onReady = useCallback(() => {
    // A late high-resolution encode cannot replace a frame that already resumed.
    generation.current++
    setReady(true)
  }, [])
  useLayoutEffect(() => {
    if (!ready || !snapshot) return
    const expiry = window.setTimeout(() => setSnapshot(''), 300)
    return () => window.clearTimeout(expiry)
  }, [ready, snapshot])
  useLayoutEffect(
    () =>
      pool.observe(frame.current!, gpu, (next) => {
        if (next !== 'hibernated') setVisited(true)
        if (gpu && next === 'hibernated') {
          const canvas = surface.current?.querySelector('canvas')
          if (canvas && canvas.width && canvas.height) {
            try {
              const token = ++generation.current
              capture(canvas, pool.flinging && !!frame.current?.hasAttribute('data-preview'), (url) => {
                if (token === generation.current && frame.current) setSnapshot(url)
              })
            } catch {
              setSnapshot('')
            } // A foreign texture must not block teardown.
          }
        }
        if (next === 'active' || next === 'ambient') setHighResolution(next === 'active')
        setState(next)
      }),
    [pool, gpu],
  )
  const focus = (value: boolean) => {
    if (frame.current) pool.focus(frame.current, value)
  }
  const maxDpr = pixelRatio(limit, highResolution)
  return {
    frame,
    surface,
    snapshot,
    ready,
    onReady,
    state,
    maxDpr,
    focus,
    mounted: state !== 'hibernated' || (!gpu && visited),
  }
}
