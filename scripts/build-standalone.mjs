import { build } from 'esbuild'
import { readFile, mkdir, writeFile, readdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { basename, join } from 'node:path'
import assert from 'node:assert/strict'

const root = fileURLToPath(new URL('../', import.meta.url))
const out = join(root, 'public/standalone')
await mkdir(out, { recursive: true })
const { items } = JSON.parse(await readFile(join(root, 'public/r/index.json'), 'utf8'))
const manifest = {}
const common = {
  absWorkingDir: root,
  bundle: true,
  write: false,
  minify: true,
  charset: 'ascii',
  platform: 'browser',
  target: 'es2022',
  format: 'iife',
  jsx: 'automatic',
  legalComments: 'inline',
  supported: { 'inline-script': true },
  define: { 'process.env.NODE_ENV': '"production"' },
}
async function emit(name, script) {
  assert(!/<\/script/i.test(script), name + ' contains a closing script tag')
  const digest = createHash('sha256').update(script).digest('hex')
  manifest[name] = digest
  await writeFile(join(out, name + '.js'), script)
}
async function shared(name, globalName, contents, packages) {
  const result = await build({ ...common, globalName, stdin: { contents, resolveDir: root } })
  const notices = await Promise.all(
    packages.map((pkg) => readFile(join(root, 'node_modules', pkg, 'LICENSE'), 'utf8')),
  )
  await emit(name, result.outputFiles[0].text + '\n/*!\n' + notices.join('\n') + '\n*/\n')
}
// Plain, self-contained scripts also run on file:// without module fetches.
await shared(
  'runtime',
  'OpticRuntime',
  `
import * as React from 'react'
import * as JSX from 'react/jsx-runtime'
import {createRoot} from 'react-dom/client'
export {React, JSX, createRoot}
`,
  ['react', 'react-dom', 'scheduler'],
)
await shared('three', 'OpticThree', 'export * from "three"', ['three'])
const globals = { react: 'OpticRuntime.React', 'react/jsx-runtime': 'OpticRuntime.JSX', three: 'OpticThree' }
// Legacy source folders 05–08 predate the current display order.
const folders = await readdir(join(root, 'src/capsules'))
const result = await build({
  ...common,
  globalName: 'OpticCapsule',
  outdir: out,
  entryPoints: Object.fromEntries(
    items.map(({ name, files }) => [
      name,
      join(
        root,
        'src/capsules',
        folders.find((dir) => dir.slice(3) === name),
        basename(files[0].path),
      ),
    ]),
  ),
  plugins: [
    {
      name: 'shared-runtime',
      setup(ctx) {
        ctx.onResolve({ filter: /^(react|react\/jsx-runtime|three)$/ }, ({ path }) => ({
          path,
          namespace: 'runtime',
        }))
        ctx.onLoad({ filter: /.*/, namespace: 'runtime' }, ({ path }) => ({
          contents: 'module.exports=' + globals[path],
        }))
      },
    },
  ],
})
assert.equal(result.outputFiles.length, items.length)
for (const file of result.outputFiles) await emit(basename(file.path, '.js'), file.text)
await writeFile(join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
console.log('Standalone scripts:', items.length, 'capsules + React runtime + optional Three.js')
