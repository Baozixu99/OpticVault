import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { dirname, join } from 'node:path'
import { chmod, mkdir, writeFile, readFile, copyFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { checkCatalog } from './mcp-catalog.mjs'
import { localCatalog } from './mcp-source.mjs'

const pkg = new URL('../packages/opticvault-mcp/', import.meta.url)
const cli = fileURLToPath(new URL('bin/cli.mjs', pkg))
const catalog = checkCatalog(await localCatalog())
await mkdir(new URL('data/', pkg), { recursive: true })
await writeFile(new URL('data/catalog.json', pkg), JSON.stringify(catalog) + '\n')
await build({
  absWorkingDir: fileURLToPath(pkg),
  entryPoints: ['src/cli.mjs'],
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  outfile: cli,
})
await chmod(cli, 0o755)
console.log('Built opticvault-mcp with', catalog.records.length, 'offline capsules')

// A static site can distribute the exact same tarball without a registry
// publish. Prepack invokes this script without --archive, so it cannot recurse.
if (process.argv.includes('--archive')) {
  const out = fileURLToPath(new URL('../public/mcp/', import.meta.url))
  const { name, version } = JSON.parse(await readFile(new URL('package.json', pkg), 'utf8'))
  const filename = name + '-' + version + '.tgz'
  await mkdir(out, { recursive: true })
  await copyFile(new URL('data/catalog.json', pkg), join(out, 'catalog.json'))
  const npm =
    process.env.npm_execpath ||
    (process.platform === 'win32' ? join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js') : null)
  const args = ['pack', '--offline', '--ignore-scripts', '--silent', '--pack-destination', out]
  execFileSync(npm ? process.execPath : 'npm', npm ? [npm, ...args] : args, { cwd: pkg, windowsHide: true })
  const hash = createHash('sha256')
    .update(await readFile(join(out, filename)))
    .digest('hex')
  await writeFile(join(out, filename + '.sha256'), hash + '  ' + filename + '\n')
  console.log('MCP archive', filename, hash)
}
