'use client'
import { useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'

export type IpcLane = { lane: 'rt' | 'bulk'; slots: number; transitUs: number }
export type CrossDomainIpcRingProps = {
  theme?: 'light' | 'dark'
  lang?: 'zh' | 'en'
  runState?: 'active' | 'ambient' | 'paused'
  timeScale?: number
  maxDpr?: number
  onReady?: () => void
  onTelemetry?: (stats: { fps: number; metric: string }) => void
  data?: IpcLane[]
  zoom?: number
  onZoomChange?: (level: number) => void
  rtPeriod?: number
  bulkRate?: number
  flood?: boolean
  action?: number
}
const defaults: IpcLane[] = [
  { lane: 'rt', slots: 32, transitUs: 4 },
  { lane: 'bulk', slots: 24, transitUs: 8 },
]
const clamp = THREE.MathUtils.clamp
const tau = Math.PI * 2

// Time is in simulated microseconds. Monotonic cursors disambiguate empty
// and full even when both pointers refer to the same physical address.
type Message = { sent: number; irq: number; due: number; from: number; urgent: boolean }
class Ring {
  atomic_head = 0
  atomic_tail = 0
  blocked = 0
  slots: Message[]
  transit: number
  constructor(config: IpcLane) {
    this.slots = new Array(clamp(Math.round(config.slots), 12, 64))
    this.transit = clamp(config.transitUs, 1, 16)
  }
  get depth() {
    return this.atomic_head - this.atomic_tail
  }
  post(item: Message) {
    if (this.depth === this.slots.length) {
      this.blocked++
      return false
    }
    this.slots[this.atomic_head % this.slots.length] = item
    this.atomic_head++
    return true
  }
  take(now: number) {
    if (!this.depth) return
    const item = this.slots[this.atomic_tail % this.slots.length]
    if (now < item.due) return
    this.atomic_tail++
    return item
  }
}

class Fabric {
  rt: Ring
  bulk: Ring
  now = 0
  nextRT = 0
  fraction = 0
  urgent = 0
  acks = 0
  batch = 1
  lastUrgent = -Infinity
  credit = [0, 0]
  samples: number[] = []
  pulses: Message[] = []
  constructor(topology: IpcLane[]) {
    this.rt = new Ring(topology.find((r) => r.lane === 'rt') ?? defaults[0])
    this.bulk = new Ring(topology.find((r) => r.lane === 'bulk') ?? defaults[1])
  }
  doorbell(urgent: boolean) {
    const sent = this.now
    // A deterministic crossing phase followed by a reserved 0.5 µs IRQ
    // slot and the acknowledgement leg. DMA never consumes IRQ capacity.
    const phase = ((this.rt.atomic_head * 13) % 11) / 32
    const slot = Math.ceil((sent + this.rt.transit * 0.65 + phase) * 2) / 2
    const irq = Math.max(slot, (this.pulses.at(-1)?.irq ?? 0) + 0.5)
    // Return synchronizers run on 5- and 7-tick cycles. Their relative
    // phases vary between messages without borrowing time from the bulk lane.
    const seq = this.rt.atomic_head
    const sync = (((seq * 3) % 5) + ((seq * 5) % 7)) / 16
    const due = irq + 0.75 + this.rt.transit * 0.35 + sync
    const item = { sent, irq, due, from: -1, urgent }
    if (!this.rt.post(item)) return
    this.pulses.push(item)
    if (urgent) {
      this.urgent++
      this.lastUrgent = sent
    }
  }
  advance(us: number, p: CrossDomainIpcRingProps) {
    const period = clamp(p.rtPeriod ?? 4, 2, 8)
    const rate = clamp(p.bulkRate ?? 1, 0.4, 2)
    const bulk = this.bulk
    this.fraction += us * 16
    // One fixed clock for both lanes, independent of display cadence.
    while (this.fraction >= 1) {
      this.fraction--
      this.now += 1 / 16
      const now = this.now
      if (now >= this.nextRT) {
        this.doorbell(false)
        this.nextRT = now + period
      }
      const ack = this.rt.take(now)
      if (ack) {
        this.samples[this.rt.atomic_tail % 128] = now - ack.sent
        if (ack.urgent) {
          this.acks++
        }
      }
      while (this.pulses.length && this.pulses[0].irq < now - 16) this.pulses.shift()

      // Two DMA ports share the data ring. Alternate arbitration at each
      // service boundary. Retry a held descriptor when space becomes free.
      if (Number.isInteger(now)) {
        const occupancy = bulk.depth / bulk.slots.length
        this.batch = occupancy > 0.72 ? 4 : occupancy > 0.4 ? 2 : 1
        for (let j = 0; j < this.batch; j++) if (!bulk.take(now)) break
      }
      for (let i = 0; i < 2; i++) {
        const port = (i + Math.floor(now)) % 2
        this.credit[port] += (rate * (port ? 0.4 : 0.6) + (p.flood ? 3 : 0)) / 16
        if (this.credit[port] < 1) continue
        const from = port ? 1 : -1
        const due = now + bulk.transit
        if (bulk.post({ sent: now, irq: due, due, from, urgent: false })) this.credit[port]--
        else this.credit[port] = 1
      }
    }
  }
}

// A unit chamfered package. Reuse the same geometry for the chip carriers,
// core tiles and board layers. The narrow top bevel catches a rim highlight.
function packageShape() {
  const outline = [
    [-0.42, -0.5],
    [0.42, -0.5],
    [0.5, -0.42],
    [0.5, 0.42],
    [0.42, 0.5],
    [-0.42, 0.5],
    [-0.5, 0.42],
    [-0.5, -0.42],
  ]
  const points: number[] = []
  const indices: number[] = []
  for (const [width, y] of [
    [0.97, -0.5],
    [1, -0.33],
    [1, 0.32],
    [0.96, 0.5],
  ]) {
    for (const [x, z] of outline) points.push(width * x, y, width * z)
  }
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8
    for (let k = 0; k < 24; k += 8) indices.push(i + k, i + k + 8, j + k, j + k, i + k + 8, j + k + 8)
    if (i > 0 && i < 7) indices.push(24, 24 + j, 24 + i, 0, i, j)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  geo.setIndex(indices)
  const flat = geo.toNonIndexed()
  flat.computeVertexNormals()
  return flat
}

type Ink = [number, number]
const ink: Ink = [0x193661, 0x11294b]
const mid: Ink = [0x7393bc, 0x254971]
const metal: Ink = [0xc6d9ec, 0x315c82]
const ceramic: Ink = [0xeaf5ff, 0x102742]
const white: Ink = [0xffffff, 0xd9fcff]
const cobalt: Ink = [0x1953cb, 0x3473ff]
const sky: Ink = [0x389fff, 0x67e7ff]
const mint: Ink = [0x00998c, 0x00f3cb]
const ice: Ink = [0x6ffbde, 0xadffe4]
const gold: Ink = [0xf88712, 0xffbb39]
const pink: Ink = [0xde1967, 0xff598e]
const violet: Ink = [0x7540e7, 0xab85ff]

function optics() {
  // Input palette values stay in display space for exact HUD / die matching.
  return new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 col, p;
      void main() {
        vec3 n = normalize(mat3(instanceMatrix) * normal);
        float key = max(0.,dot(n,normalize(vec3(-.55,.8,.32))));
        float bevel = step(.002,n.y) * (1.-step(.999,n.y));
        float light = .54 + .23*key + .29*max(n.y,0.);
        col = instanceColor * light + vec3(.24,.26,.28) * bevel;
        p = (instanceMatrix*vec4(position,1.)).xyz;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 col, p;
      void main() {
        float strip = max(0.,1.-abs(p.x+.62*p.z+1.25)*.33);
        vec3 c = mix(col,vec3(.82,.91,1.),.09*strip*strip);
        if (p.y < .08) {
          vec2 d = abs(vec2(abs(p.x)-5.17,p.z))-vec2(1.72,2.12);
          float die = 1.-smoothstep(.0,.55,length(max(vec2(0.),d)));
          float stage = 1.-smoothstep(2.5,3.38,length(p.xz));
          c *= 1.-(.30*die+.24*stage);
        }
        gl_FragColor=vec4(c,1.);
      }`,
  })
}

class Batch {
  mesh: THREE.InstancedMesh
  item = new THREE.Object3D()
  tint = new THREE.Color()
  dark = false
  constructor(scene: THREE.Scene, geo: THREE.BufferGeometry, surface: THREE.Material, count: number) {
    const mesh = new THREE.InstancedMesh(geo, surface, count)
    mesh.frustumCulled = false
    mesh.count = 0
    this.mesh = mesh
    scene.add(mesh)
  }
  begin(dark: boolean) {
    this.dark = dark
    this.mesh.count = 0
  }
  add(tint: Ink, x: number, y: number, z: number, w: number, h: number, d: number, angle = 0, lean = 0) {
    const { item, mesh } = this
    // Cap visual overdraw on repeated manual events. Simulation keeps every ACK.
    if (mesh.count >= mesh.instanceMatrix.count) return
    item.position.set(x, y, z)
    item.rotation.set(0, angle, lean, 'YXZ')
    item.scale.set(w, h, d)
    item.updateMatrix()
    const id = mesh.count++
    mesh.setMatrixAt(id, item.matrix)
    mesh.setColorAt(id, this.tint.setHex(tint[+this.dark], THREE.LinearSRGBColorSpace))
  }
  commit() {
    this.mesh.instanceMatrix.needsUpdate = true
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
  }
}

// A board drawn once per palette. Each of the two partitions has its own
// ground plane, package, power rails and DMA pins.
function buildBoard(fixed: Batch, tile: Batch, disks: Batch, loops: Batch, dark: boolean) {
  const box = fixed.add.bind(fixed)
  const chip = tile.add.bind(tile)
  const disk = disks.add.bind(disks)
  const loop = loops.add.bind(loops)
  for (const b of [fixed, tile, disks, loops]) b.begin(dark)
  const wire: Ink = [0x98b5d4, 0x205082]
  chip(ink, 0, -0.53, 0, 14.6, 0.26, 7.5)
  chip(metal, 0, -0.34, 0, 14.72, 0.15, 7.57)
  chip(mid, 0, -0.2, 0, 14.45, 0.2, 7.39)
  for (const side of [-1, 1]) {
    const x = side * 5.17
    const led = side < 0 ? sky : mint
    const base = side < 0 ? cobalt : mint
    chip(ceramic, side * 3.63, -0.07, 0, 7.12, 0.16, 7.37)
    for (const sign of [-1, 1]) {
      for (let j = 0; j < 8; j++) {
        // Matched traces turn through 45° before fanning out to the cores.
        const z = sign * (2.36 + j * 0.135)
        const dx = 2.1 + j * 0.19
        const track = j === 2 || j === 6 ? base : wire
        box(track, (side * (dx + 6.55)) / 2, 0.025, z, 6.55 - dx, 0.018, 0.034)
        box(
          track,
          side * (dx - 0.41),
          0.025,
          z - 0.41 * sign,
          1.18,
          0.018,
          0.034,
          (-side * sign * Math.PI) / 4,
        )
        box(track, (side * (dx - 1.76)) / 2, 0.025, z - 0.82 * sign, dx - 0.12, 0.018, 0.034)
        disk(j % 3 ? mid : led, side * 6.55, 0.04, z, 0.092, 0.045, 0.092)
        box(mid, side * (1.74 + j * 0.26), -0.34, 3.75 * sign, 0.115, 0.14, 0.15)
      }
      for (let i = 0; i < 6; i++) {
        const px = side * (4.23 + i * 0.33)
        box(ink, px, 0.09, sign * 2.69, 0.23, 0.146, 0.46)
        box(i % 3 ? metal : led, px, 0.18, sign * 2.69, 0.195, 0.068, 0.25)
      }
      for (let j = 0; j < 18; j++) {
        const px = side * (0.18 + j * 0.37)
        const pz = 3.55 * sign
        box(mid, px, 0.034, pz, 0.21, 0.028, 0.043)
        box(j % 4 === 0 ? led : ink, px, -0.52, pz + sign * 0.2, 0.235, 0.08, 0.06)
      }
      for (let j = 0; j < 22; j++) {
        const px = side * 7.06
        const pz = (j - 10.5) * 0.266
        box(j % 4 === 0 ? base : mid, px, 0.03, pz, 0.21, 0.03, 0.09)
        box(j % 3 ? metal : led, px + side * 0.24, -0.31, pz, 0.11, 0.09, 0.1)
      }
      for (let j = 0; j < 3; j++) {
        box(wire, side * 2.75, 0.02, sign * (0.74 + j * 0.26), 5.2, 0.025, 0.06)
      }
    }
    for (let i = -6; i <= 6; i++) {
      box(i % 3 ? mid : base, side * 2.61, 0.05, i * 0.245, 4.41, 0.036, 0.057)
    }

    chip(mid, x, 0.09, 0, 3.68, 0.16, 4.52)
    chip(ink, x, 0.28, 0, 3.51, 0.3, 4.22)
    for (const edge of [-1, 1]) {
      for (let j = 0; j < 16; j++) {
        const offset = (j - 7.5) * 0.185
        box(j % 5 === 0 ? base : metal, x + offset, 0.28, edge * 2.16, 0.094, 0.08, 0.25)
        box(j % 5 === 0 ? led : metal, x + edge * 1.8, 0.28, offset, 0.23, 0.08, 0.094)
      }
    }
    chip(led, x, 0.46, 0, 3.43, 0.08, 4.13)
    chip([0x25477c, 0x081832], x, 0.54, 0, 3.32, 0.14, 4.02)
    for (let j = -5; j <= 5; j++) {
      for (const edge of [-1, 1]) {
        box(j % 3 ? metal : led, x + j * 0.22, 0.646, edge * 1.78, 0.145, 0.05, 0.066)
      }
    }
    if (side < 0) {
      for (const dx of [-0.733, 0.733])
        for (const dz of [-0.792, 0.792]) {
          chip(cobalt, x + dx, 0.74, dz, 1.36, 0.28, 1.49)
          chip(sky, x + dx, 0.92, dz, 1.3, 0.12, 1.38)
          chip([0x1540a5, 0x103792], x + dx, 0.99, dz, 1.2, 0.08, 1.27)
          for (let j = -2; j <= 2; j++) {
            box(j === 0 ? white : sky, x + dx + j * 0.17, 1.05, dz, 0.077, 0.04, 0.92)
            box(cobalt, x + dx + 0.01, 1.08, dz + j * 0.17, 0.9, 0.018, 0.04)
          }
        }
    } else {
      chip(mint, x, 0.72, 0, 2.79, 0.24, 2.91)
      chip([0x005263, 0x06404a], x, 0.86, 0, 2.64, 0.11, 2.76)
      for (const r of [0.55, 0.81, 1.12]) {
        loop(ice, x, 0.94, 0, r, 0.8, r)
      }
      for (let j = 0; j < 40; j++) {
        const a = (tau * j) / 40
        box(
          j % 5 ? mint : white,
          x + Math.sin(a) * 0.974,
          0.95,
          Math.cos(a) * 0.974,
          0.051,
          0.04,
          j % 5 ? 0.116 : 0.25,
          a,
        )
      }
      disk(ink, x, 0.98, 0, 0.49, 0.18, 0.49)
      disk(mint, x, 1.13, 0, 0.44, 0.16, 0.44)
      disk(ice, x, 1.24, 0, 0.32, 0.08, 0.32)
    }
  }
  // Circular socket and two suspended read/write tracks.
  disk(metal, 0, 0.085, 0, 2.72, 0.12, 2.72)
  disk(ink, 0, 0.19, 0, 2.57, 0.17, 2.57)
  disk(mid, 0, 0.31, 0, 2.38, 0.14, 2.38)
  disk(ceramic, 0, 0.42, 0, 2.26, 0.13, 2.26)
  for (const r of [1.18, 1.89, 2.35, 2.63, 2.81])
    loop(r > 2 ? sky : mint, 0, r > 2.6 ? 0.177 : 0.54, 0, r, 1, r)
  for (let j = 0; j < 72; j++) {
    const a = (j * tau) / 72
    box(j % 6 ? mid : mint, Math.sin(a) * 2.99, 0.06, Math.cos(a) * 2.99, 0.04, 0.06, j % 6 ? 0.16 : 0.38, a)
  }
  for (const [r, y] of [
    [2.52, 1.72],
    [1.53, 2.18],
  ]) {
    for (const edge of [-1, 1]) {
      const rad = r + edge * 0.32
      loop(ink, 0, y - 0.23, 0, rad, 2.25, rad)
      loop(r > 2 ? mint : sky, 0, y - 0.15, 0, rad, 1.6, rad)
      loop(r > 2 ? mint : sky, 0, y - 0.57, 0, rad, 1.15, rad)
    }
    for (let j = 0; j < 12; j++) {
      const a = (tau * (j + 0.5)) / 12
      box(mid, Math.sin(a) * r, y - 0.36, Math.cos(a) * r, 0.118, 0.47, 0.57, a)
    }
  }
  for (const b of [fixed, tile, disks, loops]) b.commit()
}

function makeStage(scene: THREE.Scene) {
  const surface = optics()
  const block = new THREE.BoxGeometry()
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 48)
  const torus = new THREE.TorusGeometry(1, 0.012, 5, 96).rotateX(-Math.PI / 2)
  const fixed = new Batch(scene, block, surface, 1024)
  const tiles = new Batch(scene, packageShape(), surface, 48)
  const disks = new Batch(scene, cylinder, surface, 64)
  const loops = new Batch(scene, torus, surface, 24)
  const dynamic = new Batch(scene, block, surface, 768)
  const waves = new Batch(scene, torus, surface, 32)
  const pointers = new Batch(scene, new THREE.ConeGeometry(1, 1, 4).rotateZ(Math.PI), surface, 4)
  const night = { value: 0 }
  const time = { value: 0 }
  const flash = { value: 0 }
  const uniforms = { night, time, flash }
  const vertexShader = `
    varying vec2 st;
    void main() {
      st = uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 11).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      transparent: true,
      depthWrite: false,
      fragmentShader: `
      uniform float night;
      varying vec2 st;
      void main(){
        vec2 p=abs(st-.5)*vec2(18.,11.);
        float d=length(max(vec2(0.),p-vec2(6.6,3.18)));
        gl_FragColor=vec4(.015,.10,.23,(1.-smoothstep(.1,1.65,d))*.32);
      }`,
    }),
  )
  shadow.position.y = -0.8
  shadow.renderOrder = -2
  scene.add(shadow)
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 4.76).rotateY(Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      fragmentShader: `
      uniform float night,time,flash;
      varying vec2 st;
      void main(){
        vec2 dist = min(st,1.-st);
        vec2 q=st*vec2(22.,14.);
        vec2 lattice=abs(fract(q+.5)-.5);
        vec2 grid=1.-smoothstep(vec2(.0),fwidth(q),lattice);
        float edge = 1.-smoothstep(.0,.008,min(dist.x,dist.y));
        float dotline = step(.54,fract(st.x*54.)) * (1.-smoothstep(.008,.017,dist.y));
        float scan = exp(-25.*abs(st.y-fract(time*.021)));
        float pulse = exp(-10.*abs(length((st-.5)*vec2(1.5,1.))-.25)) * flash;
        float a = .09 + .22*st.y + max(grid.x,grid.y)*.13 + grid.x*grid.y*.27
          + edge*.74 + dotline*.62 + scan*.23 + pulse*.5;
        vec3 c=mix(vec3(.08,.33,.87),vec3(.19,.75,1.),night);
        gl_FragColor=vec4(mix(c,vec3(1.,.52,.07),flash*.78),min(.97,a));
      }`,
    }),
  )
  wall.position.y = 2.39
  wall.renderOrder = 1
  scene.add(wall)

  const box = dynamic.add.bind(dynamic)
  const ring = waves.add.bind(waves)
  const outer: Ink = [0x1cc3b4, 0x00a699]
  const inner: Ink = [0x487fff, 0x3151e1]
  function drawLane(q: Ring, rt: boolean) {
    const count = q.slots.length
    const step = tau / count
    const r = rt ? 2.52 : 1.53,
      y = rt ? 1.72 : 2.18
    const pitch = 2 * (r - 0.3) * Math.tan(step / 2)
    const led = rt ? ice : sky,
      base = rt ? outer : inner
    for (let i = 0; i < count; i++) {
      const a = step * i
      const x = Math.sin(a),
        z = Math.cos(a)
      const active = (i - (q.atomic_tail % count) + count) % count < q.depth
      const h = active ? 0.62 : 0.34
      const color = active ? (rt ? ice : violet) : base
      box(color, x * r, y - 0.16 + h / 2, z * r, pitch * 0.94, h, 0.63, a)
      box(active ? white : led, x * (r + 0.23), y - 0.14 + h, z * (r + 0.23), pitch * 0.83, 0.045, 0.105, a)
      box(active ? gold : ink, x * (r - 0.092), y - 0.145 + h, z * (r - 0.092), pitch * 0.64, 0.04, 0.12, a)
      box(active ? white : led, x * (r + 0.324), y - 0.055, z * (r + 0.324), pitch * 0.7, 0.068, 0.024, a)
    }
    for (const head of [false, true]) {
      const a = (head ? q.atomic_head : q.atomic_tail) * step
      const dist = r + (head ? 0.21 : -0.21)
      const x = Math.sin(a) * dist,
        z = Math.cos(a) * dist
      const h = y + (head ? 1.21 : 0.96)
      const color = head ? gold : pink
      pointers.add(color, x, h, z, 0.2, 0.44, 0.2, a)
      glow(color, x, h + 0.07, z, 0.82)
      box(color, x, y + 0.62, z, 0.052, 0.67, 0.052, a)
      box(white, x, h + 0.234, z, 0.19, 0.046, 0.19, a)
    }
  }

  // Camera-facing radial falloff keeps the LEDs legible at grazing angles.
  const halos = new Batch(
    scene,
    new THREE.PlaneGeometry(),
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec2 st;
      varying vec3 tint;
      void main(){
        st=uv-.5;
        tint=instanceColor;
        vec4 p=modelViewMatrix * instanceMatrix[3];
        p.xy += position.xy*instanceMatrix[0][0];
        p.z+=.08;
        gl_Position=projectionMatrix*p;
      }`,
      fragmentShader: `
      uniform float night;
      varying vec2 st;
      varying vec3 tint;
      void main(){
        float d=dot(st,st);
        float a=exp(-24.*d);
        gl_FragColor=vec4(mix(tint,vec3(1.),exp(-240.*d)),a*(.48+.49*night));
      }`,
    }),
    128,
  )
  halos.mesh.renderOrder = 2
  const glow = (color: Ink, x: number, y: number, z: number, size: number) =>
    halos.add(color, x, y, z, size, 1, 1)

  const coreX = 5.17
  const beamY = (u: number) => 1.3 + 2.08 * Math.sin(Math.PI * u)
  const beamX = (u: number) => coreX * (2 * u - 1)
  function beam(from: number, to: number, width: number, color: Ink) {
    const x0 = beamX(from),
      x1 = beamX(to)
    const y0 = beamY(from),
      y1 = beamY(to)
    box(
      color,
      (x0 + x1) * 0.5,
      (y0 + y1) * 0.5,
      0,
      Math.hypot(x1 - x0, y1 - y0) + 0.024,
      width,
      width,
      0,
      Math.atan2(y1 - y0, x1 - x0),
    )
  }
  let mode: boolean | undefined
  return (fabric: Fabric, dark: boolean) => {
    if (dark !== mode) {
      mode = dark
      night.value = +dark
      buildBoard(fixed, tiles, disks, loops, dark)
    }
    const now = fabric.now
    time.value = now
    flash.value = clamp(1 - (now - fabric.lastUrgent) / 16, 0, 1)
    for (const b of [dynamic, pointers, waves, halos]) b.begin(dark)
    drawLane(fabric.rt, true)
    drawLane(fabric.bulk, false)
    for (let j = 0; j < 4; j++) {
      const phase = 0.5 + 0.5 * Math.sin(now * 1.44 + j * 2.3)
      const x = -coreX + ((j % 2) * 2 - 1) * 0.733,
        z = (j < 2 ? -1 : 1) * 0.792
      box(phase > 0.5 ? white : sky, x, 1.095, z, 0.28 + phase * 0.4, 0.065, 0.28 + phase * 0.4)
      glow(sky, x, 1.2, z, 1.07 + phase * 0.7)
    }
    const phase = (now * 0.24) % 1
    ring(mint, coreX, 1.23, 0, 0.46 + phase * 0.85, 1.8, 0.46 + phase * 0.85)
    glow(mint, coreX, 1.36, 0, 1.6 + phase * 0.9)
    // DMA descriptors retain their source port, including under backpressure.
    const q = fabric.bulk
    for (let j = q.atomic_tail; j < q.atomic_head; j++) {
      const m = q.slots[j % q.slots.length]
      const f = clamp((now - m.sent) / q.transit, 0, 1)
      const x = m.from * (1 - 2 * f) * 4.94
      const z = m.from * (2.36 + (j % 5) * 0.135)
      box(m.from < 0 ? cobalt : violet, x, 0.13, z, 0.32, 0.1, 0.09)
      if (j % 2 === 0) glow(sky, x, 0.22, z, 0.67)
    }

    const urgent = flash.value > 0
    const beamInk: Ink = urgent ? gold : [0x174fd9, 0x4fddff]
    glow(urgent ? gold : sky, 0, beamY(0.5), 0, 1.04 + phase * 0.75)
    box(urgent ? pink : sky, 0, beamY(0.5), 0, 0.22, 0.22, 0.22, Math.PI / 4, Math.PI / 4)
    for (let i = 0; i < 32; i++) beam(i / 32, (i + 1) / 32, urgent ? 0.078 : 0.047, beamInk)
    for (const m of fabric.pulses) {
      const f = (now - m.sent) / (m.irq - m.sent)
      if (f < 1) {
        for (let j = 0; j < 6; j++) {
          const end = f - 0.045 * j
          if (end <= 0) break
          beam(Math.max(0, end - 0.045), end, (6 - j) * 0.021, m.urgent ? pink : gold)
        }
        glow(gold, beamX(f), beamY(f), 0, 1.42)
        box(white, beamX(f), beamY(f), 0, 0.24, 0.18, 0.18)
      } else {
        const age = now - m.irq
        const t = age / (m.urgent ? 16 : 5.3)
        if (t < 1) {
          const r = 0.22 + t * (m.urgent ? 2.75 : 1.54)
          ring(m.urgent ? pink : gold, coreX, 1.45 + 0.36 * t, 0, r, 3, r)
          glow(m.urgent ? gold : ice, coreX, 1.49, 0, 2.4 * (1 - t))
        }
      }
    }
    for (const b of [dynamic, pointers, waves, halos]) b.commit()
  }
}

// The DOM overlay stays at device resolution even under the ambient DPR cap.
function makeReadout(host: HTMLDivElement) {
  function label(style: Partial<CSSStyleDeclaration>) {
    const el = document.createElement('div')
    Object.assign(el.style, {
      position: 'absolute',
      pointerEvents: 'none',
      whiteSpace: 'pre',
      font: '600 11px/1.6 ui-monospace, Consolas, monospace',
      fontVariantNumeric: 'tabular-nums',
      ...style,
    })
    host.append(el)
    return el
  }
  const inset = 'max(3%, var(--optic-inset-bottom, 0px))'
  const latency = label({ left: '3%', bottom: inset, display: 'flex', gap: '9px', alignItems: 'center' })
  const title = document.createElement('span')
  const histogram = document.createElement('div')
  Object.assign(histogram.style, { height: '27px', display: 'flex', alignItems: 'end', gap: '2px' })
  latency.append(title, histogram)
  const bars = Array.from({ length: 12 }, () => {
    const el = document.createElement('i')
    Object.assign(el.style, { width: '4px', minHeight: '2px', borderRadius: '1px' })
    histogram.append(el)
    return el
  })
  const load = label({ right: '3%', bottom: inset, textAlign: 'right' })
  const cursors = label({ left: '3%', top: '3%' })
  const head = document.createElement('span')
  const tail = document.createElement('span')
  cursors.append(head, document.createElement('br'), tail)
  const irq = label({ right: '3%', top: '3%', textAlign: 'right' })
  const tags = [label({}), label({})]
  const anchor = new THREE.Vector3()
  const set = (el: HTMLElement, text: string) => {
    if (el.textContent !== text) el.textContent = text
  }
  let previous = -1,
    last: Fabric | undefined
  let p99 = 0
  const bins = new Array<number>(12)
  return (sim: Fabric, camera: THREE.Camera, w: number, h: number, p: CrossDomainIpcRingProps) => {
    const dark = p.theme === 'dark',
      en = p.lang === 'en'
    const compact = w < 465 || h < 325
    const digits = (n: number) => String(n).padStart(2, '0')
    const { rt, bulk } = sim
    if (last !== sim || previous !== rt.atomic_tail) {
      previous = rt.atomic_tail
      last = sim
      const sorted = sim.samples.slice().sort((a, b) => a - b)
      p99 = sorted[Math.ceil(sorted.length * 0.99) - 1] ?? 0
      bins.fill(0)
      // Each bin spans one 62.5 ns clock tick. The final bin includes outliers.
      for (const us of sorted) bins[Math.min(11, Math.round((us - sorted[0]) * 16))]++
    }
    const fg = dark ? '#bce4ff' : '#1c416a'
    const edge = dark ? '#477aa94d' : '#578cb53d'
    const bg = dark ? '#06152bda' : '#ffffffd9'
    for (const el of [cursors, irq, latency, load]) {
      el.style.color = fg
      el.style.fontSize = compact ? '10px' : '11px'
      el.style.background = bg
      el.style.padding = compact ? '3px 5px' : '5px 9px'
      el.style.border = '1px solid ' + edge
      el.style.borderRadius = '8px'
      el.style.display =
        h < 190 && (el === cursors || el === irq) ? 'none' : el === latency ? 'flex' : 'block'
    }
    histogram.style.display = w < 290 ? 'none' : 'flex'
    const max = Math.max(...bins, 1)
    bars.forEach((el, j) => {
      el.style.height = (100 * bins[j]) / max + '%'
      el.style.background = !bins[j]
        ? edge
        : j > 9
          ? dark
            ? '#ffb353'
            : '#ce6506'
          : dark
            ? '#28f5c6'
            : '#007769'
    })
    set(title, 'RT · P99\n' + p99.toFixed(2) + ' µs')
    set(head, '◆ atomic_head  ' + digits(rt.atomic_head % rt.slots.length))
    set(tail, '◆ atomic_tail  ' + digits(rt.atomic_tail % rt.slots.length))
    head.style.color = dark ? '#ffbd4a' : '#a94a00'
    tail.style.color = dark ? '#ff89aa' : '#bd1955'
    const urgent = sim.now - sim.lastUrgent < 26
    const status = urgent
      ? sim.acks < sim.urgent
        ? 'IRQ'
        : 'ACK'
      : p.flood
        ? en
          ? 'FLOOD'
          : '洪泛'
        : 'MMIO'
    set(
      irq,
      status +
        ' · ' +
        (urgent ? 'RT ' + sim.urgent : 'IRQ ' + rt.atomic_head) +
        '\n' +
        rt.blocked +
        (en ? ' RT blocked' : ' 实时阻塞'),
    )
    irq.style.color = urgent ? tail.style.color : fg
    set(
      load,
      'RT  ' +
        digits(rt.depth) +
        ' / ' +
        rt.slots.length +
        '\nDMA ' +
        digits(bulk.depth) +
        ' / ' +
        bulk.slots.length +
        '  ×' +
        sim.batch,
    )
    for (const [i, el] of tags.entries()) {
      anchor.set(i ? 5.17 : -5.17, 1.2, -2.54).project(camera)
      const x = ((anchor.x + 1) * w) / 2,
        y = ((1 - anchor.y) * h) / 2
      const wide = w >= 550
      const margin = wide ? 67 : 44
      const visible =
        h >= 265 && x > margin && x < w - margin && y > 80 && y < h - 63 && Math.abs(anchor.x) > 0.25
      el.style.display = visible ? 'block' : 'none'
      if (!visible) continue
      el.style.transform = 'translate(-50%,-100%)'
      el.style.left = x + 'px'
      el.style.top = y + 'px'
      el.style.background = bg
      el.style.color = i ? (dark ? '#61ffde' : '#00635e') : dark ? '#76c9ff' : '#1546ad'
      el.style.borderBottom = '2px solid currentColor'
      el.style.padding = '2px 6px'
      el.style.fontSize = wide ? '11px' : '10px'
      set(
        el,
        i
          ? wide
            ? en
              ? 'RTOS Core'
              : 'RTOS 实时核'
            : 'RTOS'
          : wide
            ? en
              ? 'Rich OS × 4'
              : 'Rich OS 四核'
            : 'OS × 4',
      )
    }
    return p99
  }
}

export default function CrossDomainIpcRing(props: CrossDomainIpcRingProps = {}) {
  const box = useRef<HTMLDivElement>(null)
  const input = useRef(props)
  const refresh = useRef<() => void>(() => {})
  useLayoutEffect(() => {
    input.current = props
    refresh.current()
  })
  useLayoutEffect(() => {
    const host = box.current!
    const canvas = document.createElement('canvas')
    const options = { alpha: true, antialias: true, preserveDrawingBuffer: true }
    const context = canvas.getContext('webgl2', options) as WebGL2RenderingContext | null
    if (!context) {
      const note = document.createElement('div')
      Object.assign(note.style, {
        display: 'grid',
        placeItems: 'center',
        height: '100%',
        padding: '0 14px',
        textAlign: 'center',
      })
      refresh.current = () => {
        note.textContent =
          input.current.lang === 'en'
            ? 'Enable WebGL2 to use this instrument.'
            : '请启用 WebGL2 图形加速以查看此仪器。'
        note.style.color = input.current.theme === 'dark' ? '#d8ecff' : '#184171'
      }
      host.append(note)
      refresh.current()
      input.current.onReady?.()
      return () => {
        refresh.current = () => {}
        note.remove()
      }
    }
    const renderer = new THREE.WebGLRenderer({ canvas, context, ...options })
    const scene = new THREE.Scene()
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100)
    Object.assign(canvas.style, {
      width: '100%',
      height: '100%',
      display: 'block',
      touchAction: 'pan-y',
      cursor: 'grab',
    })
    host.append(canvas)
    const draw = makeStage(scene)
    const readout = makeReadout(host)
    const listeners = new AbortController()
    const { signal } = listeners
    let zoomInput = input.current.zoom
    let zoom = clamp(zoomInput ?? 1, 0.8, 1.8)
    let yaw = -0.36,
      pitch = 0.74
    function viewpoint(w: number, h: number) {
      const az = Math.sin(yaw),
        ax = Math.cos(yaw)
      const el = Math.sin(pitch),
        ex = Math.cos(pitch)
      const span = 14.8 * Math.abs(ax) + 7.8 * Math.abs(az)
      const depth = 14.8 * Math.abs(az) + 7.8 * Math.abs(ax)
      const height = Math.max(depth * el + 2.8 * ex, 8.8)
      const across = Math.max(span * 1.086, ((height * w) / h) * 1.11) / zoom
      camera.left = -(camera.right = across * 0.5)
      camera.bottom = -(camera.top = (across * 0.5 * h) / w)
      camera.position.set(az * ex * 32, el * 32 + 0.87, ax * ex * 32)
      camera.lookAt(0, 0.87, 0)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
    }

    let drag: { x: number; y: number; yaw: number; pitch: number; moved: boolean } | undefined
    let pending = 0
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        if (e.button !== 0 || !e.isPrimary) return
        canvas.setPointerCapture(e.pointerId)
        canvas.style.cursor = 'grabbing'
        drag = { x: e.clientX, y: e.clientY, yaw, pitch, moved: false }
      },
      { signal },
    )
    canvas.addEventListener(
      'pointermove',
      (e) => {
        if (!drag || !canvas.hasPointerCapture(e.pointerId)) return
        const dx = e.clientX - drag.x,
          dy = e.clientY - drag.y
        if (Math.hypot(dx, dy) > 4) drag.moved = true
        if (!drag.moved) return
        yaw = drag.yaw - dx * 0.009
        pitch = clamp(drag.pitch + dy * 0.007, 0.27, 1.43)
        requestDraw()
      },
      { signal },
    )
    canvas.addEventListener(
      'pointerup',
      (e) => {
        if (drag && !drag.moved && canvas.hasPointerCapture(e.pointerId)) {
          pending++
          requestDraw()
        }
      },
      { signal },
    )
    canvas.addEventListener(
      'lostpointercapture',
      () => {
        drag = undefined
        canvas.style.cursor = 'grab'
      },
      { signal },
    )
    host.addEventListener(
      'wheel',
      (e) => {
        if (!e.ctrlKey && !e.metaKey) return
        e.preventDefault()
        zoom = clamp(Math.round(zoom * 10 - Math.sign(e.deltaY)) / 10, 0.8, 1.8)
        input.current.onZoomChange?.(zoom)
        requestDraw()
      },
      { passive: false, signal },
    )
    let action = input.current.action ?? 0
    let config: IpcLane[] | undefined, sim: Fabric
    let last = 0,
      next = 0,
      raf = 0,
      frames = 0,
      sample = 0
    let ready = false,
      lost = false,
      disposed = false
    function render(now: number, force = false) {
      if (disposed || lost) return
      const p = input.current
      const ambient = p.runState === 'ambient',
        paused = p.runState === 'paused'
      if (!paused && !raf) raf = requestAnimationFrame(tick)
      if (!force && ambient && now < next - 1) return
      next = ambient ? (now - next < 35 ? next : now) + 1000 / 30 : 0
      const dt = paused || !last ? 0 : clamp((now - last) / 1000, 0, 0.08) * clamp(p.timeScale ?? 1, 0, 4)
      last = now
      const w = Math.max(host.clientWidth, 1),
        h = Math.max(host.clientHeight, 1)
      const dpr = Math.max(0.5, Math.min(devicePixelRatio || 1, p.maxDpr ?? 2, ambient ? 1.25 : 2))
      if (renderer.getPixelRatio() !== dpr) renderer.setPixelRatio(dpr)
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr))
        renderer.setSize(w, h, false)
      const records = p.data?.length ? p.data : defaults
      if (config !== records) {
        config = records
        sim = new Fabric(records)
        // Fill the percentile window by running the actual model to steady state.
        sim.advance(128 * clamp(p.rtPeriod ?? 4, 2, 8) + 22, p)
      }
      if (p.zoom !== zoomInput) {
        zoomInput = p.zoom
        zoom = clamp(p.zoom ?? 1, 0.8, 1.8)
      }
      sim.advance(dt * 24, p)
      if ((p.action ?? 0) > action) pending++
      action = p.action ?? 0
      while (pending > 0) {
        sim.doorbell(true)
        pending--
      }
      viewpoint(w, h)
      draw(sim, p.theme === 'dark')
      const p99 = readout(sim, camera, w, h, p)
      const { rt, bulk } = sim
      const data = {
        rtHead: rt.atomic_head,
        rtTail: rt.atomic_tail,
        bulkHead: bulk.atomic_head,
        bulkTail: bulk.atomic_tail,
        rtDepth: rt.depth,
        bulkDepth: bulk.depth,
        rtSlots: rt.slots.length,
        bulkSlots: bulk.slots.length,
        batch: sim.batch,
        rtBlocked: rt.blocked,
        bulkBlocked: bulk.blocked,
        p99: p99.toFixed(2),
        urgent: sim.urgent,
        acks: sim.acks,
        doorbells: rt.atomic_head,
        flood: !!p.flood,
        zoom,
        yaw: yaw.toFixed(3),
        pitch: pitch.toFixed(3),
      }
      for (const [key, value] of Object.entries(data)) {
        if (canvas.dataset[key] !== String(value)) canvas.dataset[key] = String(value)
      }
      renderer.render(scene, camera)
      if (!ready) {
        ready = true
        p.onReady?.()
      }
      if (paused) last = sample = frames = 0
      else if (!sample) sample = now
      else if (++frames && now - sample >= 500) {
        const fps = Math.round((1000 * frames) / (now - sample))
        sample = now
        frames = 0
        p.onTelemetry?.({ fps, metric: 'P99 ' + p99.toFixed(2) + ' µs' })
      }
    }
    function tick(now: number) {
      raf = 0
      render(now)
    }
    function requestDraw() {
      if (lost || disposed) return
      if (input.current.runState === 'paused') {
        cancelAnimationFrame(raf)
        raf = 0
        render(performance.now(), true)
      } else if (!raf) raf = requestAnimationFrame(tick)
    }
    refresh.current = requestDraw
    const observer = new ResizeObserver(requestDraw)
    observer.observe(host)
    function disposeGpu() {
      const resources = new Set<{ dispose: () => void }>()
      scene.traverse((item) => {
        if (item instanceof THREE.Mesh) {
          resources.add(item.geometry)
          resources.add(item.material)
          if (item instanceof THREE.InstancedMesh) resources.add(item)
        }
      })
      for (const resource of resources) resource.dispose()
    }
    canvas.addEventListener(
      'webglcontextlost',
      (e) => {
        e.preventDefault()
        lost = true
        cancelAnimationFrame(raf)
        raf = 0
        disposeGpu()
      },
      { signal },
    )
    canvas.addEventListener(
      'webglcontextrestored',
      () => {
        lost = false
        last = next = frames = sample = 0
        requestDraw()
      },
      { signal },
    )
    render(performance.now(), true)
    return () => {
      disposed = true
      refresh.current = () => {}
      observer.disconnect()
      listeners.abort()
      cancelAnimationFrame(raf)
      disposeGpu()
      renderer.dispose()
      if (!context.isContextLost()) context.getExtension('WEBGL_lose_context')?.loseContext()
      canvas.width = canvas.height = 1
      host.replaceChildren()
    }
  }, [])
  return (
    <div
      ref={box}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        isolation: 'isolate',
        overflow: 'hidden',
        background: props.theme === 'dark' ? 'var(--optic-surface,#081528)' : 'var(--optic-surface,#f5faff)',
      }}
    />
  )
}
