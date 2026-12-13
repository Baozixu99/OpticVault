import { readFile } from 'node:fs/promises'
import { serve } from './mcp-core.mjs'
import { localCatalog } from './mcp-source.mjs'

const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
await serve(await localCatalog(), pkg)
