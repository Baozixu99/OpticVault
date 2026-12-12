import type { ComponentType } from 'react'
export type Lang = 'zh' | 'en'
export type Theme = 'light' | 'dark'
export type RunState = 'active' | 'ambient' | 'paused'
export type Stats = { fps: number; metric: string }
export type BaseProps = {
  theme?: Theme
  lang?: Lang
  runState?: RunState
  maxDpr?: number
  timeScale?: number
  onReady?: () => void
  onTelemetry?: (stats: Stats) => void
}
export type Local = { zh: string; en: string }
export type Category = 'spatial' | 'physics' | 'field' | 'optics' | 'transition'
export type Params = Record<string, number | string | boolean>
export type Control = { label: Local } & (
  | { type: 'number'; default: number; min: number; max: number; step: number }
  | { type: 'boolean'; default: boolean }
  | { type: 'color'; default: string }
  | { type: 'select'; default: string; options: Record<string, Local> }
)
export interface Meta {
  id: string
  component: string
  order: number
  size: '2x2' | '2x1' | '1x1'
  category: Category
  engine: 'Three.js' | 'Canvas 2D' | 'WebGL2' | 'SVG + Canvas'
  title: Local
  description: Local
  principle: Local
  hint: Local
  controls: Record<string, Control>
  presets: { name: Local; params: Params }[]
  data?: unknown[]
  dataType?: string
  validate?: (input: unknown) => boolean
  action?: Local
}
export type Entry = Meta & { Component: ComponentType<BaseProps>; source: () => Promise<string> }
