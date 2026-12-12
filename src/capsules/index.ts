import { lazy, memo } from 'react'
import type { Meta, Entry } from './types'

// Only metadata is eager. Executable code and the exact TSX text have separate
// chunk graphs so opening the gallery never fetches the source tab.
const metadata = import.meta.glob<Meta>('./*/meta.ts', { eager: true, import: 'default' })
const components = import.meta.glob<{ default: Entry['Component'] }>('./*/*.tsx')
const sources = import.meta.glob<string>('./*/*.tsx', { query: '?raw', import: 'default' })
export const capsules: Entry[] = Object.entries(metadata)
  .map(([path, meta]) => {
    const file = path.replace('meta.ts', meta.component + '.tsx')
    if (!components[file] || !sources[file]) throw new Error('Missing ' + file)
    return { ...meta, Component: memo(lazy(components[file])), source: sources[file] }
  })
  .sort((a, b) => a.order - b.order)
