import { readFile, readdir } from 'node:fs/promises'
import { join, relative, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import ts from 'typescript'
const root = fileURLToPath(new URL('../', import.meta.url))
const base = resolve(root, 'src/capsules')
const read = async (path) => readFile(path, 'utf8')
const normal = (s) => s.replaceAll('\r\n', '\n')
const hash = (data) => createHash('sha256').update(data).digest('hex')
// CI verifies the standalone sources before Vite creates dist. All other
// invocations still require the built files, even on a clean checkout.
const [target, ...extra] = process.argv.slice(2)
assert.equal(extra.length, 0, 'Usage: node scripts/check-distribution.mjs [--registry-only | URL]')
const registryOnly = target === '--registry-only'
const remote = target && !registryOnly ? new URL(target.replace(/\/?$/, '/')) : null

// Check type-only imports, re-exports and dynamic imports as well as JSX imports.
for (const file of await readdir(base, { recursive: true })) {
  if (!/\.tsx?$/.test(file)) continue
  const path = join(base, file)
  const tree = ts.createSourceFile(path, await read(path), ts.ScriptTarget.Latest, true)
  const check = (node) => {
    const dynamic =
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword || node.expression.getText() === 'require')
    const dep = dynamic
      ? node.arguments[0]
      : (node.moduleSpecifier ?? (ts.isImportTypeNode(node) ? node.argument.literal : undefined))
    if (dep) {
      assert(ts.isStringLiteral(dep), file + ' uses a computed dependency')
      if (!['react', 'three'].includes(dep.text)) {
        assert(
          !file.endsWith('tsx') &&
            dep.text.startsWith('.') &&
            !relative(base, resolve(dirname(path), dep.text)).startsWith('..'),
          file + ' imports ' + dep.text,
        )
      }
    }
    ts.forEachChild(node, check)
  }
  check(tree)
}
const files = await readdir(join(root, 'public/r'))
const registry = JSON.parse(await read(join(root, 'public/r/index.json')))
const dirs = await readdir(base, { withFileTypes: true })
assert.equal(registry.items.length, dirs.filter((d) => d.isDirectory()).length)
assert.equal(registry.items.length + 1, files.length)
const compact = await read(join(root, 'public/llms.txt'))
const full = await read(join(root, 'public/llms-full.txt'))
const manifest = ['llms.txt', 'llms-full.txt', 'r/index.json']
const offline = JSON.parse(await read(join(root, 'public/standalone/manifest.json')))
const expected = ['runtime', 'three', ...registry.items.map((item) => item.name)]
assert.deepEqual(Object.keys(offline).sort(), expected.sort())
manifest.push('standalone/manifest.json')
for (const name of expected) {
  const key = 'standalone/' + name + '.js'
  const code = await read(join(root, 'public', key))
  assert.equal(hash(code), offline[name], key + ' hash mismatch')
  assert(!/<\/script/i.test(code), key + ' cannot be inlined')
  manifest.push(key)
}
const mcp = JSON.parse(await read(join(root, 'packages/opticvault-mcp/package.json')))
const archive = 'mcp/' + mcp.name + '-' + mcp.version + '.tgz'
const digest = hash(await readFile(join(root, 'public', archive)))
assert.equal((await read(join(root, 'public', archive + '.sha256'))).split(' ')[0], digest)
const catalog = JSON.parse(await read(join(root, 'public/mcp/catalog.json')))
assert.equal(catalog.records.length, registry.items.length)
assert.equal(catalog.homepage, registry.homepage)
for (const { meta, item } of catalog.records) {
  assert.equal(meta.id, registry.items[meta.order - 1].name)
  assert.deepEqual(item, JSON.parse(await read(join(root, 'public/r', meta.id + '.json'))))
}
manifest.push(archive, archive + '.sha256', 'mcp/catalog.json')
const standalone = new Map()
const pkg = JSON.parse(await read(join(root, 'package.json')))
for (const manual of [compact, full]) assert(manual.includes(pkg.repository), 'Missing repository link')
for (const item of registry.items) {
  const key = 'r/' + item.name + '.json'
  const {
    files: [file],
  } = JSON.parse(await read(join(root, 'public', key)))
  const name = file.path.split('/').at(-1)
  assert(!standalone.has(name), 'Duplicate source filename ' + name)
  standalone.set(name, file.content)
  const directory = dirs.find((d) => d.isDirectory() && d.name.endsWith('-' + item.name))
  assert(directory, item.name)
  const src = normal(await read(join(base, directory.name, name)))
  assert.equal(hash(file.content), hash(src), item.name + ' source mismatch')
  for (const manual of [compact, full])
    assert(manual.includes(registry.homepage + '/' + key), item.name + ' URL missing')
  manifest.push(key)
}
// Type-check the delivered text without making project declarations (including
// Vite client globals) available to it. No files are installed in another app.
const options = {
  noEmit: true,
  strict: true,
  skipLibCheck: true,
  types: ['react'],
  jsx: ts.JsxEmit.ReactJSX,
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
}
const host = ts.createCompilerHost(options)
const virtual = new Map([...standalone].map(([name, text]) => [resolve(root, '.isolated', name), text]))
const upstream = host.readFile
host.readFile = (file) => virtual.get(resolve(file)) ?? upstream(file)
const program = ts.createProgram([...virtual.keys()], options, host)
const diagnostics = ts.getPreEmitDiagnostics(program)
assert(!diagnostics.length, ts.formatDiagnosticsWithColorAndContext(diagnostics, host))
if (!registryOnly) {
  for (const key of manifest) {
    const data = await readFile(join(root, 'public', key))
    assert.equal(hash(await readFile(join(root, 'dist', key))), hash(data), key + ' differs in dist')
    if (remote) {
      const response = await fetch(new URL(key, remote), { signal: AbortSignal.timeout(20000) })
      assert.equal(response.status, 200, key)
      assert.equal(
        hash(Buffer.from(await response.arrayBuffer())),
        hash(data),
        key + ' remote contents differ',
      )
    }
  }
}
console.log(
  'Verified ' +
    registry.items.length +
    ' independent sources, ' +
    manifest.length +
    ' files in public' +
    (registryOnly ? '' : ' and dist') +
    (remote ? ' and ' + remote.href : '') +
    '.',
)
