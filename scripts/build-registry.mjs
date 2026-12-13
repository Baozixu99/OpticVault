import { readdir, readFile, writeFile, mkdir, unlink } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import ts from 'typescript'
import { deployment } from './deployment.ts'
import { propsTable, usage } from '../src/capsules/integration.ts'

const root = fileURLToPath(new URL('../', import.meta.url))
const base = join(root, 'src', 'capsules')
const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
const out = join(root, 'public')
const registry = join(out, 'r')
const repository = 'https://github.com/Baozixu99/OpticVault'
const { origin } = deployment('production', root)
const dirs = (await readdir(base, { withFileTypes: true })).filter((e) => e.isDirectory())
const entries = []
const type = 'registry:component'
for (const dir of dirs) {
  const path = join(base, dir.name)
  const { default: m } = await import(pathToFileURL(join(path, 'meta.ts')).href)
  const file = m.component + '.tsx'
  const content = (await readFile(join(path, file), 'utf8')).replaceAll('\r\n', '\n')
  const parsed = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const directive = parsed.statements[0]
  assert(
    ts.isExpressionStatement(directive) &&
      ts.isStringLiteral(directive.expression) &&
      directive.expression.text === 'use client',
    file + ' needs a client directive',
  )
  const packages = parsed.statements.filter(ts.isImportDeclaration).map((n) => n.moduleSpecifier.text)
  assert(
    packages.every((dep) => ['react', 'three'].includes(dep)),
    file + ' must be portable',
  )
  assert.equal(packages.includes('three'), m.engine === 'Three.js')
  assert.equal((await readdir(path)).filter((f) => f.endsWith('.tsx')).length, 1)
  assert(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(m.id) && m.id !== 'index')
  assert(!entries.some((e) => e.m.id === m.id || e.m.order === m.order), 'Duplicate id or order')
  assert.equal(m.presets.length, 3, m.id + ' needs three presets')
  const bilingual = (label) => assert(label.zh?.trim() && label.en?.trim(), m.id + ' missing localized label')
  for (const label of [m.title, m.hint, m.description, m.principle, ...m.presets.map((p) => p.name)])
    bilingual(label)
  for (const p of m.presets)
    for (const key of Object.keys(p.params)) assert(Object.hasOwn(m.controls, key), key)
  for (const [key, c] of Object.entries(m.controls)) {
    bilingual(c.label)
    if (c.type === 'select') Object.values(c.options).forEach(bilingual)
    for (const val of [c.default, ...m.presets.map((p) => p.params[key] ?? c.default)]) {
      assert.equal(typeof val, typeof c.default)
      if (c.type === 'number') assert(val >= c.min && val <= c.max, m.id + ' ' + key)
      if (c.type === 'color') assert(/^#[0-9a-f]{6}$/i.test(val))
      if (c.type === 'select') assert(Object.hasOwn(c.options, val))
    }
  }
  if (m.action) bilingual(m.action)
  if (m.data) {
    assert(m.dataType && m.validate(m.data) && !m.validate(null) && !m.validate([]) && !m.validate([{}]))
  }
  const item = {
    name: m.id,
    type,
    title: m.title.en,
    description: m.description.en,
    dependencies: packages.includes('three') ? ['three@^0.182.0'] : [],
    devDependencies: packages.includes('three') ? ['@types/three@^0.182.0'] : [],
    files: [{ path: 'components/optic-vault/' + file, type }],
    categories: [m.category],
  }
  entries.push({ m, item, content })
}
entries.sort((a, b) => a.m.order - b.m.order)
entries.forEach(({ m }, i) => assert.equal(m.order, i + 1, 'Missing display position before ' + m.id))
await mkdir(registry, { recursive: true })
const json = (name, value) => writeFile(join(registry, name + '.json'), JSON.stringify(value, null, 2) + '\n')
const compact = [
  '# OpticVault',
  '',
  '> Standalone React 19 simulations. Choose one registry item. Give its parent a width and height.',
  '',
  '- [GitHub](' + repository + ')',
  '',
  '## Integration',
  '',
  '- [Full manual](' + origin + '/llms-full.txt)',
  '- [Registry](' + origin + '/r/index.json)',
  '',
  '- [MCP catalog](' + origin + '/mcp/catalog.json)',
  '',
  'For local MCP access run npm run build:registry, then node scripts/mcp-server.mjs over stdio. Tools: list_capsules, get_capsule_detail, get_capsule_source and get_embed_snippet.',
  '',
  '## Capsules',
  '',
]
const full = [
  '# OpticVault ' + version + ' integration manual',
  '[GitHub repository](' + repository + ')',
  'In the lab, copy a configured link or iframe, or export a self-contained offline HTML file. Links keep control values and playback speed. Only the downloaded file includes applied data. System timings are simulated.',
  'Each registry item contains a single default-exported React 19 client component. The TypeScript source imports React and, for Three.js instruments, three. It has no dependency on the gallery, scheduler, stylesheets or remote assets. All props are optional. Provide a sized parent, e.g. <div style={{height: 420}}>...</div>.',
  'Installation uses a configured shadcn project. Import the default export from the installed file, adjusting its path to your component alias. Use WebGL2 for Three.js and shader capsules. The wind tunnel probes framebuffer support at runtime and can fall back to packed textures or a CPU solve.',
  'All engines are procedural. The gallery uses React.lazy and at most six concurrent WebGL contexts. Standalone components require a scheduler if you mount many at once. Keep microphone input opt-in. The acoustic terrain starts with a synthesizer. VLA rollouts, simulated LiDAR and legged locomotion are interactive visual models.',
  'Use light for alpha-composited jewel tones and ink absorption, dark for emissive edges. Set runState to active for pointer input, ambient for a 30 Hz budget with maxDpr 1.25, paused for hidden tabs. Before unmounting an offscreen viewport, capture the canvas if needed. Recreate it on return. Telemetry is sampled at half-second intervals. Keep data arrays stable and immutable. Increment action to emit a discrete event.',
]
for (const { item, content, m } of entries) {
  const url = origin + '/r/' + m.id + '.json'
  await json(m.id, {
    $schema: 'https://ui.shadcn.com/schema/registry-item.json',
    ...item,
    files: [{ ...item.files[0], content }],
  })
  compact.push('- [' + m.component + '](' + url + '): ' + m.engine + ' · ' + m.description.en)
  full.push(
    '## ' + m.order + '. ' + m.component + ' · ' + m.engine,
    m.description.en,
    m.principle.en,
    m.hint.en,
    '~~~sh\nnpx shadcn@latest add ' + url + '\n~~~',
    propsTable(m),
    '~~~tsx\n<div style={{ height: 420 }}>\n  ' +
      usage(m, { theme: 'dark', ...m.presets[1].params }).replaceAll('\n', '\n  ') +
      '\n</div>\n~~~',
  )
  if (m.data)
    full.push('Sample data for the data prop', '~~~json\n' + JSON.stringify(m.data, null, 2) + '\n~~~')
}
await json('index', {
  $schema: 'https://ui.shadcn.com/schema/registry.json',
  name: 'optic-vault',
  homepage: origin,
  items: entries.map((e) => e.item),
})
// Only prune previously generated items in this output directory.
for (const file of await readdir(registry)) {
  if (
    !/^[a-z0-9-]+\.json$/.test(file) ||
    file === 'index.json' ||
    entries.some((e) => file === e.m.id + '.json')
  )
    continue
  const item = JSON.parse(await readFile(join(registry, file), 'utf8'))
  if (item.type === type && item.files?.[0]?.path.startsWith('components/optic-vault/'))
    await unlink(join(registry, file))
}
await writeFile(join(out, 'llms.txt'), compact.join('\n') + '\n')
await writeFile(join(out, 'llms-full.txt'), full.join('\n\n') + '\n')
console.log(
  'Validated and built ' + entries.length + ' registry items, index and both agent manuals at ' + origin,
)
