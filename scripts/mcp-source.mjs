import { readFile, readdir } from 'node:fs/promises'

const readJson = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'))

// Read the same source and bilingual metadata used in the lab. Only this
// checkout-side adapter loads TypeScript. No imports are derived from tool input.
export async function localCatalog() {
  const { homepage, items } = await readJson('../public/r/index.json')
  const dirs = await readdir(new URL('../src/capsules/', import.meta.url))
  const records = await Promise.all(
    items.map(async ({ name: id }) => {
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) throw new Error('Invalid registry identifier')
      const dir = dirs.find((name) => name.replace(/^\d+-/, '') === id)
      if (!dir) throw new Error('No local capsule directory for ' + id)
      const { default: meta } = await import('../src/capsules/' + dir + '/meta.ts')
      const item = await readJson('../public/r/' + id + '.json')
      if (meta.id !== id || item.name !== id)
        throw new Error('Rebuild the registry with npm run build:registry')
      return { meta, item }
    }),
  )
  return { format: 'opticvault/v1', homepage, records }
}
