import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { compileFunction } from 'node:vm'
import { transform } from 'esbuild'
import React from 'react'
import { renderToString } from 'react-dom/server'

// Compile the actual registry payloads, with the same React instance as the
// server renderer. Do not shim Canvas, DOM or any other browser APIs here.
const require = createRequire(import.meta.url)
const load = async (name) =>
  JSON.parse(await readFile(new URL('../public/r/' + name + '.json', import.meta.url), 'utf8'))
const { items } = await load('index')
assert.equal(items.length, 33)
for (const key of ['window', 'document', 'Path2D']) assert(!(key in globalThis), key + ' must not be mocked')
const failures = []
for (const { name } of items) {
  try {
    const {
      files: [{ path, content }],
    } = await load(name)
    assert.match(content, /^(['"])use client\1;?\r?\n/, path + ' missing client boundary')
    if (items.findIndex((item) => item.name === name) >= 27)
      assert(content.startsWith("'use client';\n"), path + ' missing seasonal directive')
    const { code } = await transform(content, {
      sourcefile: path,
      loader: 'tsx',
      platform: 'node',
      format: 'cjs',
      jsx: 'automatic',
      target: 'node22',
    })
    const mod = { exports: {} }
    compileFunction(code, ['require', 'module', 'exports'], { filename: path })(require, mod, mod.exports)
    for (const theme of ['light', 'dark']) {
      const html = renderToString(React.createElement(mod.exports.default, { theme }))
      assert.match(html, /^<(div|canvas)\b[^>]*>[\s\S]*<\/\1>$/, theme + ' must render a complete container')
    }
  } catch (error) {
    failures.push(new Error(name + ': ' + error.message, { cause: error }))
  }
}
if (failures.length) throw new AggregateError(failures, 'Server rendering failed')
console.log(
  items.length + ' registry imports, ' + items.length * 2 + ' server renders without browser globals',
)
