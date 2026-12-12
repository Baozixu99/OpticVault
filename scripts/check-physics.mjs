import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { compileFunction } from 'node:vm'
import ts from 'typescript'

// Expose private solvers only in the in-memory test module. This keeps each
// distributed capsule standalone and exercises the actual TSX after formatting.
function loadSolvers(file, names) {
  const url = new URL('../src/capsules/' + file, import.meta.url)
  const filename = fileURLToPath(url)
  const source = readFileSync(url, 'utf8') + '\nexport { ' + names.join(', ') + ' }\n'
  const { outputText } = ts.transpileModule(source, {
    fileName: filename,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  })
  const api = {}
  compileFunction(outputText, ['exports', 'require'], { filename })(api, createRequire(url))
  for (const name of names) assert.ok(api[name] !== undefined, file + ' missing ' + name)
  return api
}

const { leg, crank } = loadSolvers('02-ik-particle-cyclist/IKParticleCyclist.tsx', ['leg', 'crank'])
const { solve, cruise, seedSilk, integrate, tick } = loadSolvers(
  '10-fabrik-verlet-tentacle/FabrikVerletTentacle.tsx',
  ['solve', 'cruise', 'seedSilk', 'integrate', 'tick'],
)

const { sin, cos, atan2, hypot, abs, max, PI } = Math
const epsilon = 1e-9
const errors = {}
function measure(name, error, tolerance = epsilon) {
  assert.ok(error <= tolerance, name + ' error ' + error + ' exceeds ' + tolerance)
  errors[name] = max(errors[name] ?? 0, error)
}

// A full quarter-degree sweep, including the vertical crank positions.
// The pedal axis must stay seven units below and ahead of the ankle.
const samples = 1440
for (let i = 0; i < samples; i++) {
  const angle = (i * 2 * PI) / samples
  const hip = [-43, 132 + 2 * sin(2 * angle)]
  const near = leg(hip, angle)
  const far = leg(hip, angle + PI)
  for (const [phase, { pin, knee, ankle }] of [
    [angle, near],
    [angle + PI, far],
  ]) {
    measure('crank radius', abs(hypot(pin[0] - crank[0], pin[1] - crank[1]) - 28))
    measure(
      'pedal lock',
      hypot(ankle[0] + 7 - (crank[0] + 28 * cos(phase)), ankle[1] + 7 - (crank[1] + 28 * sin(phase))),
    )
    measure('femur', abs(hypot(knee[0] - hip[0], knee[1] - hip[1]) - 61))
    measure('shin', abs(hypot(knee[0] - ankle[0], knee[1] - ankle[1]) - 59))
  }
  measure(
    'opposing pins',
    hypot(near.pin[0] + far.pin[0] - 2 * crank[0], near.pin[1] + far.pin[1] - 2 * crank[1]),
  )
}

const distance = (a, b) => hypot(b.x - a.x, b.y - a.y)
let steps = 0
let extensions = 0
function checkChain(height, links) {
  // Coordinates are normalized to a 1000-unit stage width.
  const root = { x: 81, y: 0.68 * height }
  const length = hypot(799, 0.37 * height) / links
  const bendLimit = (54 * PI) / 180
  const chain = Array.from({ length: links + 1 }, (_, i) => {
    const u = i / links
    return {
      x: root.x + 670 * u,
      y: root.y - height * (0.36 * u + 0.29 * sin(2 * PI * u)),
    }
  })
  const silk = seedSilk(links, chain[links], 7.4)
  for (let frame = 0; frame < 3000; frame++) {
    const time = frame * tick
    // After cruising, push rapidly through folds and unreachable goals.
    const cruising = frame < 1800
    const goal = cruising
      ? cruise(time, height)
      : {
          x: 499 + 478 * sin(13 * time),
          y: height * (0.5 + 0.42 * cos(19 * time)),
        }
    solve(chain, root, goal, height, length, bendLimit, time)
    measure('fixed base', distance(root, chain[0]))
    let previous = 0
    for (let i = 1; i <= links; i++) {
      const a = chain[i - 1],
        b = chain[i]
      measure('link length', abs(distance(a, b) - length))
      const heading = atan2(b.y - a.y, b.x - a.x)
      if (i > 1) {
        const delta = heading - previous
        const bend = abs(atan2(sin(delta), cos(delta)))
        measure('excess bend (rad)', max(0, bend - bendLimit))
      }
      previous = heading
    }

    const tip = chain[links]
    if (cruising) measure('cruise tracking', distance(tip, goal), 1)
    const excess = distance(root, goal) - links * length
    if (excess > 0) {
      measure('full extension', abs(distance(tip, goal) - excess))
      extensions++
    }
    integrate(silk, tip, 0.73, 0.72, time, 3, height)
    measure('silk attachment', distance(silk.nodes[0], tip))
    for (const p of silk.nodes) {
      assert.ok(Number.isFinite(p.x + p.y + p.px + p.py), 'Nonfinite Verlet state at frame ' + frame)
    }
    steps++
  }
}

assert.equal(tick, 1 / 120)
for (const height of [360, 560, 940]) {
  for (const links of [8, 10, 12]) checkChain(height, links)
}
assert.ok(extensions > 0, 'Exercise the full-extension branch')

// With a stationary anchor, the flexible strand should settle close to its
// rest length under load. Dynamic samples above deliberately include impacts.
const anchor = { x: 400, y: 150 }
const strand = seedSilk(0, anchor, 7.4)
for (let i = 0; i < 600; i++) integrate(strand, anchor, 0.73, 0.72, i * tick, 3, 940)
let total = 0
for (let i = 1; i < strand.nodes.length; i++) total += distance(strand.nodes[i - 1], strand.nodes[i])
const rest = strand.length * (strand.nodes.length - 1)
measure('settled strain', abs(total / rest - 1), 0.05)

// Check cancellation of mixed derivatives inside bicubic cells. Offset
// samples from knots to avoid differencing across discontinuous second derivatives.
const { makeField } = loadSolvers('09-curl-noise-ocean/CurlNoiseOcean.tsx', ['makeField'])
const field = makeField(2)
Object.assign(field.pointer, { x: 1, y: 0.5, strength: 1 })
const h = 1e-6
for (const polarity of ['clockwise', 'reverse', 'dipole']) {
  field.step(0.65, { polarity })
  for (let i = 0; i < 64; i++)
    for (let j = 0; j < 32; j++) {
      const x = (i + 0.37) / 32,
        y = (j + 0.61) / 32
      const dx = field.sample(x + h, y).x - field.sample(x - h, y).x
      const dy = field.sample(x, y + h).y - field.sample(x, y - h).y
      measure('curl divergence', abs((dx + dy) / (2 * h)), 1e-6)
    }
}
console.log('Peak absolute errors (stage units unless specified)')
console.table(errors)
console.log(
  'Passed',
  samples,
  'crank angles on both legs and',
  steps,
  'FABRIK / Verlet steps, including',
  extensions,
  'full extensions.',
)
