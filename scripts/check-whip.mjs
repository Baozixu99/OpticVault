import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { compileFunction } from 'node:vm'
import ts from 'typescript'

// Exercise the real solver without changing the component's public exports.
const source = readFileSync(
  new URL('../src/capsules/10-fabrik-verlet-tentacle/FabrikVerletTentacle.tsx', import.meta.url),
  'utf8',
)
const { outputText } = ts.transpileModule(source + '\nexport {integrate,seedSilk,tick}\n', {
  fileName: 'FabrikVerletTentacle.tsx',
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
    jsx: ts.JsxEmit.ReactJSX,
  },
})
const solvers = {}
compileFunction(outputText, ['exports', 'require'])(solvers, createRequire(import.meta.url))
const { integrate, seedSilk, tick } = solvers
const anchor = { x: 300, y: 170 }
const s = seedSilk(10, anchor, 7.4)
const tip = s.nodes.at(-1)
const steps = 90
const travel = 270
const rest = 7.4 * (s.nodes.length - 1)
let peakStrain = 0
function advance(t) {
  integrate(s, anchor, 0.73, 0, t * tick, 3, 940)
  assert.equal(s.nodes[0].x, anchor.x)
  assert.equal(s.nodes[0].y, anchor.y)
  for (let j = 1; j < s.nodes.length; j++) {
    const a = s.nodes[j - 1],
      b = s.nodes[j]
    peakStrain = Math.max(peakStrain, Math.hypot(b.x - a.x, b.y - a.y) / s.length - 1)
  }
  assert.equal(s.trail[s.latest].x, tip.x)
  assert.equal(s.trail[s.latest].y, tip.y)
}
// Start with a hanging ribbon. Wind remains off and the upper endpoint
// stays fixed for the whole measurement after the stop.
for (let i = -1200; i < 0; i++) advance(i)
for (let i = 1; i <= steps; i++) {
  anchor.x = 300 + (travel * i) / steps
  advance(i)
}
const stopX = tip.x
let furthest = stopX,
  peakAt = 0
for (let i = 1; i <= 180; i++) {
  advance(steps + i)
  if (tip.x > furthest) {
    furthest = tip.x
    peakAt = i
  }
}
const continuation = furthest - stopX,
  overshoot = furthest - anchor.x
console.table({ continuation, overshoot, peakAfterStopSeconds: peakAt * tick, peakStrain })
assert.ok(peakStrain <= 0.04 + 1e-10)
assert.ok(continuation > rest * 0.35)
assert.ok(overshoot > rest * 0.08)
assert.ok(peakAt >= 10)
assert.ok(tip.x < furthest - 10)
