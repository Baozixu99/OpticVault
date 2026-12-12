import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { compileFunction } from 'node:vm'
import ts from 'typescript'

// Read the vertices actually sent to Canvas without installing a native renderer.
class Polygon {
  vertices = []
  lineTo(x, y) {
    this.vertices.push({ x, y })
  }
  closePath() {}
}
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
  // Seed only this solver's RNG so a fracture is exactly reproducible.
  let seed = 34831
  const math = Object.create(Math)
  math.random = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const api = {}
  compileFunction(outputText, ['exports', 'require', 'Path2D', 'Math'], { filename })(
    api,
    createRequire(url),
    Polygon,
    math,
  )
  for (const name of names) assert.ok(api[name] !== undefined, file + ' missing ' + name)
  return api
}

const { abs, hypot, max, sqrt } = Math
function checkFlock() {
  const { swarm, keyAt, cell, offsets, count } = loadSolvers('12-spatial-boids-swarm/SpatialBoidsSwarm.tsx', [
    'swarm',
    'keyAt',
    'cell',
    'offsets',
    'count',
  ])
  const birds = swarm()
  assert.ok(count >= 1200)
  assert.equal(new Set(offsets).size, 27)
  const { x, y, z } = birds
  const keys = Array.from(x, (_, i) => keyAt(x[i], y[i], z[i]))
  const observed = new Set()
  let pairs = 0
  // A quadratic reference search is acceptable in this test. Require every
  // qualifying pair in the real 3D seed to be reachable by the spatial hash.
  for (let i = 0; i < count; i++) {
    for (let j = 0; j < i; j++) {
      if ((x[i] - x[j]) ** 2 + (y[i] - y[j]) ** 2 + (z[i] - z[j]) ** 2 >= cell ** 2) continue
      const delta = keys[j] - keys[i]
      assert.ok(offsets.includes(delta) && offsets.includes(-delta))
      observed.add(delta)
      observed.add(-delta)
      pairs++
    }
  }
  assert.equal(observed.size, 27)
  // Place two birds across a diagonal cell boundary, then isolate them
  // along z alone. Every steering term must respond only to a nearby bird.
  function probe(distance, control) {
    const f = swarm()
    for (const a of [f.x, f.y, f.z]) {
      a[0] = -0.008
      a[1] = 0.008
    }
    f.z[1] = distance
    for (const a of [f.u, f.v, f.s]) {
      a[0] = 0
      a[1] = 0
    }
    f.u[0] = 0.46
    f.v[1] = 0.46
    f.step(1 / 60, { alignment: 0, separation: 0, cohesion: 0, ...control }, 0, 0, 0)
    return f.v[0]
  }
  const baseline = probe(0.008, {})
  assert.ok(probe(0.008, { alignment: 1 }) > baseline)
  assert.ok(probe(0.008, { cohesion: 1 }) > baseline)
  assert.ok(probe(0.008, { separation: 1 }) < baseline)
  assert.equal(probe(1, { alignment: 1, separation: 1, cohesion: 1 }), probe(1, {}))
  for (let i = 0; i < 72; i++) birds.step(1 / 36, {}, 0.68, 0, i < 24 ? 1 : 0)
  for (let i = 0; i < count; i++) {
    assert.ok(Number.isFinite(x[i] + y[i] + z[i]))
    const speed = hypot(birds.u[i], birds.v[i], birds.s[i])
    assert.ok(speed > 0.19 && speed < 0.78)
  }
  console.log(count, 'birds,', pairs, 'neighbor pairs across', observed.size, 'hash offsets')
}

function checkShards() {
  const { fracture, advance, girdle } = loadSolvers('16-voronoi-crystal-shatter/VoronoiCrystalShatter.tsx', [
    'fracture',
    'advance',
    'girdle',
  ])
  const edge = (a, b, p) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)
  const onBoundary = (p, q) =>
    girdle.some((v, i) => {
      const w = girdle[(i + 1) % girdle.length]
      return abs(edge(v, w, p)) < 1e-9 && abs(edge(v, w, q)) < 1e-9
    })
  const key = (v) => Math.round(v.x * 1e8) + ',' + Math.round(v.y * 1e8)
  let count = 0,
    totalEdges = 0
  for (const [x, y, n] of [
    [0, 0, 62],
    [0.61, -0.38, 112],
    [-0.94, -0.2, 24],
    [2, -1.7, 96],
  ]) {
    const shards = fracture({ x, y }, n, 1)
    assert.equal(shards.length, n)
    const edges = new Set()
    let area = 0
    for (const shard of shards) {
      const vertices = shard.shape.vertices
      assert.ok(vertices.length >= 3)
      let a = vertices.at(-1)
      for (const b of vertices) {
        // The centroid lies inside each convex cell. Every interior edge
        // must have exactly one oppositely directed mate.
        assert.ok(edge(a, b, shard) >= -1e-10)
        area += (a.x * b.y - b.x * a.y) * 0.5
        if (!onBoundary(a, b)) {
          const id = key(a) + '/' + key(b)
          assert.ok(!edges.has(id), 'duplicate edge ' + id)
          edges.add(id)
        }
        a = b
      }
      for (let step = 0; step < 286; step++) {
        advance(shard, 1 / 120, step >= 101, 1)
        if (step === 90) assert.ok(hypot(shard.dx, shard.dy) > 0.1)
      }
      assert.ok(hypot(shard.dx, shard.dy, shard.angle) < 0.005, 'shard did not heal')
      count++
    }
    for (const id of edges) {
      const [a, b] = id.split('/')
      assert.ok(edges.has(b + '/' + a), 'unpaired edge ' + id)
    }
    totalEdges += edges.size / 2
    // A unit circumradius dodecagon consists of 12 triangles of area 1/4.
    assert.ok(abs(area - 3) < 1e-10, 'incomplete tessellation')
  }
  console.log(count, 'shards,', totalEdges, 'paired seams, four restored crystals')
}

function checkCloth() {
  const { loom, cols, rows, pitch } = loadSolvers('17-aerodynamic-verlet-cloth/AerodynamicVerletCloth.tsx', [
    'loom',
    'cols',
    'rows',
    'pitch',
  ])
  assert.deepEqual([cols, rows], [45, 22])
  const { x, y, z, step } = loom()
  const anchors = Array.from({ length: rows }, (_, r) => y[r * cols])
  const pin = 10 * cols + 21
  let peak = 0
  for (let t = 0; t < 330; t++) {
    const drag = t >= 60 && t < 105
    const amount = Math.min(1, (t - 60) / 25)
    const tx = 20 - 6 * amount,
      ty = 8 * amount
    step(1 / 60, {}, drag ? pin : -1, tx, ty)
    if (drag) assert.ok(hypot(x[pin] - tx, y[pin] - ty) < 1e-5)
    if (t >= 105) peak = max(peak, 8 - y[pin])
    for (let r = 0; r < rows; r++) {
      const i = r * cols
      assert.equal(x[i], 0)
      assert.equal(y[i], anchors[r])
      assert.equal(z[i], 0)
    }
  }
  assert.ok(peak > 8, 'no rebound past the centerline')
  // Measure settled structural and diagonal shear constraints independently.
  const samples = [[], []]
  function sample(i, j, length, kind) {
    const strain = hypot(x[i] - x[j], y[i] - y[j], z[i] - z[j]) / length - 1
    samples[kind].push(strain ** 2)
  }
  for (let i = 0; i < rows * cols; i++) {
    if (i % cols) sample(i, i - 1, 1, 0)
    if (i >= cols) sample(i, i - cols, pitch, 0)
    if (i >= cols && i % cols) {
      sample(i, i - cols - 1, hypot(1, pitch), 1)
      sample(i - 1, i - cols, hypot(1, pitch), 1)
    }
  }
  const rms = samples.map((values) => sqrt(values.reduce((a, b) => a + b) / values.length))
  assert.ok(
    rms.every((v) => v < 0.03),
    'excess RMS strain ' + rms,
  )
  console.log('Silk rebound', peak.toFixed(3), 'structural and shear RMS strain', rms)
}

function checkMorph() {
  const { count, curl, defaults } = loadSolvers('18-kinetic-pointcloud-morph/KineticPointcloudMorph.tsx', [
    'count',
    'curl',
    'defaults',
  ])
  assert.ok(count >= 3500)
  assert.deepEqual(defaults, ['OPTIC', 'PHYSICS', 'EMBODIED', '60 FPS'])
  let peak = 0,
    power = 0
  const h = 1e-5
  for (let i = -32; i < 32; i++)
    for (let j = -16; j < 16; j++) {
      const x = (i + 0.3) / 8,
        y = (j + 0.7) / 8
      const dx = curl(x + h, y).x - curl(x - h, y).x
      const dy = curl(x, y + h).y - curl(x, y - h).y
      peak = max(peak, abs(dx + dy) / (2 * h))
      const v = curl(x, y)
      power += v.x * v.x + v.y * v.y
    }
  assert.ok(power > 100 && peak < 1e-6, 'invalid curl impulse')
  console.log(count, 'glyph particles, peak curl divergence', peak)
}

checkFlock()
checkShards()
checkCloth()
checkMorph()
