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
const deployment = process.argv[2]
const remote = deployment ? new URL(deployment.replace(/\/?$/, '/')) : null
const compact = await read(join(root, 'public/llms.txt'))
const full = await read(join(root, 'public/llms-full.txt'))
const manifest = ['llms.txt', 'llms-full.txt', 'r/index.json']
for (const item of registry.items) {
  const key = 'r/' + item.name + '.json'
  const {
    files: [file],
  } = JSON.parse(await read(join(root, 'public', key)))
  const name = file.path.split('/').at(-1)
  const directory = dirs.find((d) => d.isDirectory() && d.name.endsWith('-' + item.name))
  assert(directory, item.name)
  const src = normal(await read(join(base, directory.name, name)))
  assert.equal(hash(file.content), hash(src), item.name + ' source mismatch')
  for (const manual of [compact, full])
    assert(manual.includes(registry.homepage + '/' + key), item.name + ' URL missing')
  manifest.push(key)
}
for (const key of manifest) {
  const data = await read(join(root, 'public', key))
  assert.equal(hash(await read(join(root, 'dist', key))), hash(data), key + ' differs in dist')
  if (remote) {
    const response = await fetch(new URL(key, remote), { signal: AbortSignal.timeout(20000) })
    assert.equal(response.status, 200, key)
    assert.equal(hash(await response.text()), hash(data), key + ' remote contents differ')
  }
}
console.log(
  'Verified ' +
    registry.items.length +
    ' independent sources, ' +
    manifest.length +
    ' files in public and dist' +
    (remote ? ' and ' + remote.href : '') +
    '.',
)
