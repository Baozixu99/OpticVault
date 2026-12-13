#!/usr/bin/env node
import { readFile } from 'node:fs/promises'
import { serve } from '../../../scripts/mcp-core.mjs'

const read = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'))
try {
  await serve(await read('../data/catalog.json'), await read('../package.json'))
} catch (error) {
  console.error('OpticVault MCP:', error.message)
  process.exitCode = 1
}
