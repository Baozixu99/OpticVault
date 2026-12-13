import { readFile, stat } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { setTimeout as sleep } from 'node:timers/promises'
import { validatedParams } from '../src/parameters.ts'

const slug = /^[a-z0-9]+(-[a-z0-9]+)*$/
const localized = (text) => typeof text?.en === 'string' && typeof text?.zh === 'string'

function validateControls(meta) {
  for (const [key, c] of Object.entries(meta.controls)) {
    if (
      !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(key) ||
      !localized(c?.label) ||
      !['number', 'boolean', 'color', 'select'].includes(c.type)
    )
      throw new Error('Invalid control for ' + meta.id)
    if (c.type === 'number' && (!Number.isFinite(c.min) || !Number.isFinite(c.max) || !(c.step > 0)))
      throw new Error('Invalid range for ' + meta.id)
    if (c.type === 'select' && !Object.values(c.options).every(localized))
      throw new Error('Invalid option label for ' + meta.id)
    validatedParams(meta, { [key]: c.default })
  }
  for (const preset of meta.presets) {
    if (!localized(preset.name)) throw new Error('Invalid preset for ' + meta.id)
    validatedParams(meta, preset.params)
  }
}

// A complete snapshot is one versioned data file. Never import or evaluate
// registry JavaScript: the TSX is returned to the client as text.
export function checkCatalog(data) {
  if (data?.format !== 'opticvault/v1' || !Array.isArray(data.records) || !data.records.length)
    throw new Error('Invalid OpticVault catalog format')
  const ids = new Set()
  for (const [i, { meta, item }] of data.records.entries()) {
    const id = meta?.id
    if (
      typeof id !== 'string' ||
      !slug.test(id) ||
      ids.has(id) ||
      meta.order !== i + 1 ||
      !/^[A-Z][A-Za-z0-9]*$/.test(meta.component) ||
      !meta.engine ||
      !meta.category ||
      !meta.size ||
      ![meta.title, meta.description, meta.hint, meta.principle].every(localized) ||
      !meta.controls ||
      typeof meta.controls !== 'object' ||
      Array.isArray(meta.controls) ||
      !Array.isArray(meta.presets) ||
      meta.presets.length !== 3 ||
      item?.type !== 'registry:component' ||
      item.name !== id ||
      !Array.isArray(item.dependencies) ||
      !Array.isArray(item.devDependencies) ||
      item.categories?.[0] !== meta.category ||
      item.files?.length !== 1 ||
      !item.files[0].path?.endsWith('/' + meta.component + '.tsx') ||
      typeof item.files[0].content !== 'string' ||
      !item.files[0].content.trim()
    )
      throw new Error('Invalid or mismatched OpticVault record at position ' + (i + 1))
    validateControls(meta)
    ids.add(id)
  }
  return data
}

async function location(input) {
  if (/^https?:\/\//i.test(input)) {
    const url = new URL(input)
    if (url.username || url.password || url.search || url.hash)
      throw new Error('Registry URL must not include credentials, a query or a fragment')
    if (!url.pathname.endsWith('.json')) url.pathname = url.pathname.replace(/\/+$/, '') + '/index.json'
    return url
  }
  if (/^[a-z]+:\/\//i.test(input) && !/^file:/i.test(input))
    throw new Error('Expected a file or an HTTP(S) registry URL')
  const url = /^file:/i.test(input) ? new URL(input) : pathToFileURL(input)
  if ((await stat(url)).isDirectory()) url.pathname = url.pathname.replace(/\/+$/, '') + '/index.json'
  return url
}

// Only an explicit operator override can access the network. Load once at
// startup, retry transient failures once, and serve every tool from memory.
async function readJson(url, retry = true) {
  if (url.protocol === 'file:') return JSON.parse(await readFile(url, 'utf8'))
  let response
  try {
    response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(4000) })
  } catch (error) {
    if (!retry) throw error
  }
  if (retry && (!response || response.status === 429 || response.status >= 500)) {
    await response?.body?.cancel()
    await sleep(150)
    return readJson(url, false)
  }
  if (!response.ok) throw new Error('Registry HTTP ' + response.status)
  return response.json()
}

export async function resolveCatalog(snapshot) {
  const input = process.env.OPTICVAULT_REGISTRY_URL?.trim()
  if (!input) return checkCatalog(snapshot)
  const url = await location(input)
  const source = await readJson(url)
  if (source?.format) return checkCatalog(source)

  // An ordinary shadcn registry has no bilingual schema or presets. It can
  // mirror the bundled release only. Use a full catalog for independent updates.
  if (
    source?.name !== 'optic-vault' ||
    !Array.isArray(source.items) ||
    source.items.length !== snapshot.records.length ||
    source.items.some((row, i) => row?.name !== snapshot.records[i].meta.id)
  )
    throw new Error('Registry does not match this release. Provide a complete OpticVault catalog.json')
  const records = []
  for (let offset = 0; offset < source.items.length; offset += 6) {
    const batch = await Promise.all(
      snapshot.records.slice(offset, offset + 6).map(async ({ meta, item: bundled }) => {
        const item = await readJson(new URL(meta.id + '.json', url))
        if (item?.files?.[0]?.content !== bundled.files[0].content)
          throw new Error('Source differs for ' + meta.id + '. Provide a complete OpticVault catalog.json')
        return { meta, item }
      }),
    )
    records.push(...batch)
  }
  return checkCatalog({ format: snapshot.format, homepage: source.homepage, records })
}
