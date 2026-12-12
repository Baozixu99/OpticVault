import type { Meta, Entry } from './types'

// Vite expands the same paths used by the distribution script. Source files are
// separate chunks so reading a card never downloads a second copy of its code.
const metadata = import.meta.glob<Meta>('./*/meta.ts', { eager: true, import: 'default' })
const components = import.meta.glob<Entry['Component']>('./*/*.tsx', { eager: true, import: 'default' })
const sources = import.meta.glob<string>('./*/*.tsx', { query: '?raw', import: 'default' })
export const capsules: Entry[] = Object.entries(metadata)
  .map(([path, meta]) => {
    const file = path.replace('meta.ts', meta.component + '.tsx')
    if (!components[file] || !sources[file]) throw new Error('Missing ' + file)
    return { ...meta, Component: components[file], source: sources[file] }
  })
  .sort((a, b) => a.order - b.order)
