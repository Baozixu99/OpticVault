import { useState, useRef, useLayoutEffect } from 'react'
import { usePool, type Mode } from './ViewportScheduler'
export function useCapsuleLifecycle(gpu:boolean) {
  const pool=usePool()
  const surface=useRef<HTMLDivElement>(null)
  const frame=useRef<HTMLElement>(null)
  const [state,setState]=useState<Mode>('hibernated')
  const [cap,setCap]=useState(1.25)
  const [snapshot,setSnapshot]=useState('')
  useLayoutEffect(()=>pool.observe(frame.current!,gpu,next=>{
    if(next==='hibernated') {
      const canvas=surface.current?.querySelector('canvas')
      if(canvas && canvas.width && canvas.height) {
        try { setSnapshot(canvas.toDataURL('image/webp',0.85)) }
        catch { setSnapshot('') } // A foreign texture must not block teardown.
      }
    }
    if(next!=='paused') setCap(next==='active'?2:1.25)
    setState(next)
  }),[pool,gpu])
  const focus=(value:boolean)=>{if(frame.current) pool.focus(frame.current,value)}
  const maxDpr=Math.min(window.devicePixelRatio||1,cap)
  return {frame,surface,snapshot,state,maxDpr,focus}
}
