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

const { abs, exp, hypot, max, min, sin, sign } = Math
const peaks = {}
function measure(key, err) {
  assert.ok(abs(err) < 1e-8, key + ' error ' + err)
  peaks[key] = max(peaks[key] ?? 0, abs(err))
}
const dist = (a, b) => hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0))
const { firstContact, samplePolicy, initial } = loadSolvers(
  '21-embodied-vla-affordance/EmbodiedVlaAffordance.tsx',
  ['firstContact', 'samplePolicy', 'initial'],
)

const at = (x, y = 0) => ({ x, y })
const disks = [
  { x: 80, y: 0, radius: 12 },
  { x: 35, y: 0, radius: 10 },
]
// Reversing direction changes which disk is hit first. Exercise tangencies,
// boundary starts, point segments, and a two-micro-unit crossing.
for (const [a, b, expected] of [
  [at(0), at(100), 0.21],
  [at(100), at(0), 0.04],
  [at(0, 14), at(50, 14), 0.7],
  [at(0), at(21), 1],
  [at(21), at(0), 0],
  [at(35), at(35), 0],
  [at(21 - 1e-6), at(21 + 1e-6), 0.5],
]) {
  measure('first contact', firstContact(a, b, disks, 4) - expected)
}
for (const [a, b] of [
  [at(0), at(0)],
  [at(20), at(-50)],
  [at(0, 14.001), at(50, 14.001)],
]) {
  assert.equal(firstContact(a, b, disks, 4), Infinity)
}

// Independent oracle: approach each disk until the nearest point, then
// bisect that interval. This does not reuse the solver's quadratic roots.
function intersection(a, b, hazards, guard) {
  const u = b.x - a.x,
    v = b.y - a.y
  const point = (t) => at(a.x + u * t, a.y + v * t)
  let earliest = Infinity
  for (const h of hazards) {
    const inside = (t) => dist(point(t), h) <= h.radius + guard
    if (inside(0)) return a
    if (!u && !v) continue
    let lo = 0,
      hi = max(0, min(1, ((h.x - a.x) * u + (h.y - a.y) * v) / (u * u + v * v)))
    if (!inside(hi)) continue
    for (let i = 0; i < 54; i++) {
      const mid = (hi + lo) * 0.5
      if (inside(mid)) hi = mid
      else lo = mid
    }
    earliest = min(earliest, hi)
  }
  return Number.isFinite(earliest) ? point(earliest) : undefined
}

const home = at(216, 27),
  goal = at(497, -24)
let cut = 0,
  accepted = 0
assert.equal(initial.branches, 12)
function checkPlan(scene, spread, reverse = false) {
  const { branches, obstacles, guard } = scene
  const seeds = Array.from({ length: branches }, (_, i) => 0.5 + 0.45 * sin(i * 7.88))
  const [a, b] = reverse ? [goal, home] : [home, goal]
  const heading = reverse ? at(-0.8, 0.6) : at(1)
  const solve = (hazards) => samplePolicy(a, b, hazards, guard, seeds, spread, heading)
  const uncut = solve([]).choices
  const { choices, best } = solve(obstacles)
  assert.equal(choices.length, branches)
  assert.equal(new Set(uncut.map((c) => JSON.stringify(c.path))).size, branches)
  let winner
  for (let j = 0; j < branches; j++) {
    const path = uncut[j].path,
      c = choices[j]
    assert.equal(path.length, 37)
    measure('rollout start', dist(c.path[0], a))
    let hit = false,
      cost = 0
    for (let k = 1; k < path.length; k++) {
      const prev = path[k - 1],
        q = path[k]
      const point = intersection(prev, q, obstacles, guard)
      if (point) {
        hit = true
        assert.equal(c.path.length, k + 1)
        measure('clipping position', dist(c.path[k], point))
        break
      }
      measure('rollout prefix', dist(c.path[k], q))
      const length = dist(prev, q)
      const margin = min(...obstacles.map((h) => dist(q, h) - h.radius - guard))
      cost += length * (1 + 2 * exp(-margin / 13))
      if (k === 1 && length > 0)
        cost += 17 * (1 - ((q.x - prev.x) * heading.x + (q.y - prev.y) * heading.y) / length)
    }
    assert.equal(c.cut, hit)
    if (hit) {
      cut++
      continue
    }
    accepted++
    measure('rollout goal', dist(c.path.at(-1), b))
    measure('ranking cost', cost - c.cost)
    if (!winner || cost < winner.cost) winner = c
  }
  assert.equal(best, winner)
  return { choices, best }
}
const normal = checkPlan(initial, 1)
assert.ok(normal.best && normal.choices[0].cut)
for (const branches of [4, 12, 36]) {
  for (const spread of [0.5, 1, 1.6]) {
    checkPlan({ ...initial, branches }, spread)
    checkPlan({ ...initial, branches }, spread, true)
  }
}
for (const center of [goal, home]) {
  const blocked = checkPlan({ ...initial, obstacles: [{ ...center, radius: 15 }] }, 1)
  assert.equal(blocked.best, undefined)
  assert.ok(blocked.choices.every((c) => c.cut))
}
console.log('VLA rollouts:', cut, 'clipped and', accepted, 'feasible')

const { walker, fitPlane, ground, coxa, femur, tibia } = loadSolvers(
  '23-procedural-hexapod-gait/ProceduralHexapodGait.tsx',
  ['walker', 'fitPlane', 'ground', 'coxa', 'femur', 'tibia'],
)

// Noisy support heights at asymmetric positions. The fitted residual must
// be orthogonal to all three columns of the least-squares design matrix.
const cloud = [
  { x: 91, y: 7, z: 24 },
  { x: -70, y: -70, z: 2 },
  { x: 9, y: -80, z: -14 },
  { x: 55, y: 62, z: 7 },
  { x: -18, y: 91, z: -5 },
  { x: -45, y: 33, z: 22 },
]
const plane = fitPlane(cloud)
for (const weight of [() => 1, (p) => p.x, (p) => p.y]) {
  const residual = (p) => p.z - plane.a * p.x - plane.b * p.y - plane.c
  measure(
    'plane orthogonality',
    cloud.reduce((sum, p) => sum + weight(p) * residual(p), 0),
  )
}

let poses = 0,
  locks = 0,
  touchdowns = 0
function gait(params, steer, dt = 1 / 120, seconds = 30) {
  const { duty = 0.62, cadence = 1.15, terrain = 19, lift = 23 } = params
  const model = walker()
  const prev = Array(6).fill(null)
  let nextTripod = 0,
    swaps = 0,
    cycles = 0
  let slopeX = 0,
    slopeY = 0
  for (let frame = 0; frame < Math.round(seconds / dt); frame++) {
    const state = model.advance(dt, params, steer(frame * dt))
    const { legs, chains, theta, mount } = state
    cycles += cadence * dt
    const stance = legs.map((l) => (l.planted ? '1' : '0')).join('')
    assert.ok(['101010', '010101', '111111'].includes(stance), 'invalid tripod ' + stance)
    if (stance !== '111111') {
      const lifted = legs[0].planted ? 1 : 0
      if (lifted === nextTripod) {
        swaps++
        nextTripod = 1 - nextTripod
      }
    }
    const contacts = []
    for (let i = 0; i < 6; i++) {
      const leg = legs[i]
      const { root, hip, knee, foot } = chains[i]
      const phase = (cycles + (i % 2) * 0.5) % 1
      measure('phase', leg.phase - phase)
      assert.equal(leg.planted, phase < duty)
      measure('mount', dist(root, mount((1 - (i % 3)) * 36, (i < 3 ? -1 : 1) * 17, 0)))
      measure('coxa', dist(root, hip) - coxa)
      measure('femur', dist(hip, knee) - femur)
      measure('tibia', dist(knee, foot) - tibia)
      measure('IK target', dist(leg.foot, foot))
      const height = ground(foot.x, foot.y, terrain)
      if (leg.planted) {
        contacts.push(foot)
        measure('terrain contact', foot.z - height)
        if (prev[i]?.planted) {
          // Compare a saved copy, not a possibly mutated anchor reference.
          assert.equal(dist(foot, prev[i].foot), 0, 'world-space foot slip')
          locks++
        } else if (prev[i]) {
          measure('landing point', dist(foot, prev[i].end))
          touchdowns++
        }
      } else {
        const s = (phase - leg.at) / (1 - leg.at)
        const base = leg.start.z + (leg.end.z - leg.start.z) * s * s * (3 - 2 * s)
        measure('swing clearance', foot.z - max(base, height) - 4 * s * (1 - s) * lift)
      }
      prev[i] = { planted: leg.planted, foot: { ...foot }, end: { ...leg.end } }
    }
    // Compare the actual body normal against the filtered contact plane.
    const fit = fitPlane(contacts)
    const blend = frame === 0 ? 1 : 1 - exp(-13 * dt)
    slopeX += (fit.a - slopeX) * blend
    slopeY += (fit.b - slopeY) * blend
    const body = mount(0, 0, 0),
      up = mount(0, 0, 1)
    measure('slope x', (body.x - up.x) / (up.z - body.z) - slopeX)
    measure('slope y', (body.y - up.y) / (up.z - body.z) - slopeY)
    measure('pitch', Math.tan(state.pitch) - slopeX * Math.cos(theta) - slopeY * sin(theta))
    const side = mount(0, 1, 0)
    measure('roll', state.roll - Math.atan2(side.z - body.z, hypot(side.x - body.x, side.y - body.y)))
    poses++
  }
  assert.ok(swaps >= Math.floor(seconds * cadence * 2) - 2, 'missing tripod alternation')
}
const cruise = (t) => 0.28 * sin(0.51 * t)
const sharp = (t) => 1.22 * sign(sin(1.4 * t))
for (const p of [
  {},
  { duty: 0.5, cadence: 0.7, terrain: 13 },
  { lift: 33, terrain: 27, duty: 0.69, cadence: 1.3 },
  { duty: 0.78, cadence: 2.1, terrain: 28, stride: 56, lift: 34 },
  { duty: 0.78, cadence: 0.35, terrain: 28, stride: 56, lift: 34 },
  { duty: 0.5, cadence: 0.35, stride: 56, lift: 34, terrain: 28 },
  { duty: 0.5, cadence: 0.35, stride: 18, lift: 7, terrain: 0 },
]) {
  gait(p, cruise)
  gait(p, sharp)
}
gait({}, sharp, 0.2 / 60, 6)
console.log('Hexapod:', poses, 'poses,', locks, 'zero-slip stance samples and', touchdowns, 'touchdowns')
console.table(peaks)
