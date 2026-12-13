'use client'
import { useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'
export type UavLidarEsdfPlannerProps = {
  theme?: 'light' | 'dark'
  lang?: 'zh' | 'en'
  runState?: 'active' | 'ambient' | 'paused'
  timeScale?: number
  maxDpr?: number
  onReady?: () => void
  onTelemetry?: (stats: { fps: number; metric: string }) => void
  data?: FlightObstacle[]
  action?: number
  zoom?: number
  onZoomChange?: (level: number) => void
  speed?: number
  azimuths?: number
  margin?: number
  voxels?: boolean
  corridor?: boolean
}
const clamp = THREE.MathUtils.clamp
const tau = Math.PI * 2
export type FlightObstacle = { x: number; z: number; radius: number; height: number; span?: number }
const defaults: FlightObstacle[] = [
  { x: -5.4, z: -3.3, radius: 0.64, height: 3.35 },
  { x: -4.7, z: 3.7, radius: 0.72, height: 1.95 },
  { x: -1.6, z: 0.38, radius: 0.82, height: 2.83 },
  { x: 0.34, z: -4.1, radius: 0.37, height: 3.2, span: 3.65 },
  { x: 2.36, z: -0.75, radius: 0.73, height: 3.94 },
  { x: 5.83, z: -3.22, radius: 0.61, height: 2.22 },
  { x: 4.66, z: 3.19, radius: 0.78, height: 2.55 },
  { x: 0.05, z: 4.3, radius: 0.47, height: 1.28 },
]
const V = THREE.Vector3
type Vec = THREE.Vector3
type Solid = FlightObstacle & { base: number; born?: number; known: boolean; rise: number }
const hull = 0.69
// Solid cylinders for pillars, upper boxes for gate lintels. The field is in metres.
function signed(x: number, y: number, z: number, solids: Solid[]) {
  let best = Math.min(y, 5.2 - y, 8 - Math.abs(x), 6 - Math.abs(z))
  for (const o of solids) {
    if (!o.known) continue
    const dx = x - o.x,
      dz = z - o.z
    const dy = Math.max(o.base - y, y - o.height)
    let distance
    if (o.span) {
      const a = Math.abs(dx) - o.span * 0.5,
        b = Math.abs(dz) - o.radius
      distance =
        Math.min(Math.max(a, b, dy), 0) +
        Math.sqrt(Math.max(a, 0) ** 2 + Math.max(b, 0) ** 2 + Math.max(dy, 0) ** 2)
    } else {
      const radial = Math.sqrt(dx * dx + dz * dz) - o.radius
      distance =
        Math.min(Math.max(radial, dy), 0) + Math.sqrt(Math.max(radial, 0) ** 2 + Math.max(dy, 0) ** 2)
    }
    best = Math.min(best, distance)
  }
  return best
}
// Distance parameter along (dx, slope, dz), with a unit horizontal projection.
// Intersect the pillar's horizontal interval with its vertical slab to include cap hits.
function intersect(origin: Vec, dx: number, slope: number, dz: number, o: Solid) {
  const x = origin.x - o.x,
    z = origin.z - o.z
  let near: number, far: number
  if (o.span) {
    const u = 1 / (Math.abs(dx) < 1e-8 ? 1e-8 : dx),
      v = 1 / (Math.abs(dz) < 1e-8 ? 1e-8 : dz)
    const a = (-o.span * 0.5 - x) * u,
      b = (o.span * 0.5 - x) * u,
      c = (-o.radius - z) * v,
      d = (o.radius - z) * v
    near = Math.max(Math.min(a, b), Math.min(c, d))
    far = Math.min(Math.max(a, b), Math.max(c, d))
  } else {
    const proj = x * dx + z * dz,
      det = proj * proj - x * x - z * z + o.radius * o.radius
    if (det < 0) return Infinity
    const q = Math.sqrt(det)
    near = -proj - q
    far = -proj + q
  }
  if (slope === 0) {
    if (origin.y < o.base || origin.y > o.rise) return Infinity
  } else {
    const low = (o.base - origin.y) / slope,
      high = (o.rise - origin.y) / slope
    near = Math.max(near, Math.min(low, high))
    far = Math.min(far, Math.max(low, high))
  }
  return far >= near && near > 0.015 ? near : Infinity
}
// Each octant stores a branch or a leaf index. No dense 64³ voxel allocation.
class Branch {
  children: Array<Branch | number | undefined> = []
}
class Occupancy {
  root = new Branch()
  centers: Vec[] = []
  stamps: number[] = []
  touch(x: number, y: number, z: number, time: number) {
    const a = clamp(Math.floor((x + 8) * 4), 0, 63),
      b = clamp(Math.floor(y * 4), 0, 63),
      c = clamp(Math.floor((z + 8) * 4), 0, 63)
    let node = this.root
    for (let bit = 5; bit >= 0; bit--) {
      const id = ((a >> bit) & 1) | (((b >> bit) & 1) << 1) | (((c >> bit) & 1) << 2)
      if (!bit) {
        const leaf = node.children[id]
        const index =
          typeof leaf === 'number'
            ? leaf
            : this.centers.push(new V((a + 0.5) * 0.25 - 8, (b + 0.5) * 0.25, (c + 0.5) * 0.25 - 8)) - 1
        node.children[id] = index
        this.stamps[index] = time
        return
      }
      let next = node.children[id]
      if (!(next instanceof Branch)) node.children[id] = next = new Branch()
      node = next
    }
  }
}
type Route = { points: Vec[]; lengths: number[]; length: number; minimum: number }
function sampleArc(route: Route, arc: number, out: Vec) {
  const { points, lengths } = route
  let a = 0,
    b = points.length - 1
  while (b - a > 1) {
    const i = (a + b) >> 1
    if (lengths[i] < arc) a = i
    else b = i
  }
  return out.lerpVectors(
    points[a],
    points[b],
    clamp((arc - lengths[a]) / (lengths[b] - lengths[a] || 1), 0, 1),
  )
}
// Clamped uniform cubic B-spline. Repeated knots at a turn provide a conservative
// fallback if corner cutting would enter the body clearance envelope.
function spline(nodes: Vec[], world: Solid[], limit: number, repeat = false): Route | undefined {
  const ctrl: Vec[] = [nodes[0], nodes[0]]
  nodes.forEach((node, i) => {
    ctrl.push(node)
    if (i > 0 && i < nodes.length - 1 && repeat) ctrl.push(node, node)
  })
  ctrl.push(nodes[nodes.length - 1], nodes[nodes.length - 1])
  const points: Vec[] = [nodes[0]],
    lengths = [0]
  let length = 0,
    minimum = Infinity
  for (let i = 0; i + 3 < ctrl.length; i++) {
    const a = ctrl[i],
      b = ctrl[i + 1],
      c = ctrl[i + 2],
      d = ctrl[i + 3]
    const n = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(d)) / 0.065))
    for (let k = 1; k <= n; k++) {
      const u = k / n,
        u2 = u * u,
        u3 = u2 * u
      const q = new V()
        .addScaledVector(a, (1 - u) ** 3 / 6)
        .addScaledVector(b, (3 * u3 - 6 * u2 + 4) / 6)
        .addScaledVector(c, (-3 * u3 + 3 * u2 + 3 * u + 1) / 6)
        .addScaledVector(d, u3 / 6)
      const step = q.distanceTo(points[points.length - 1])
      if (step < 1e-7) continue
      const safe = signed(q.x, q.y, q.z, world) - step
      // Signed distance is 1-Lipschitz. The entire chord is safe even between samples.
      if (safe < limit) return
      minimum = Math.min(minimum, safe)
      length += step
      lengths.push(length)
      points.push(q)
    }
  }
  if (points.length >= 2) return { points, lengths, length, minimum }
}
const NX = 29,
  NZ = 21,
  NY = 7,
  N = NX * NY * NZ
function cell(id: number) {
  return new V(
    ((id % NX) - 14) * 0.5,
    0.95 + Math.floor(id / (NX * NZ)) * 0.5,
    ((Math.floor(id / NX) % NZ) - 10) * 0.5,
  )
}
class Planner {
  field = new Float32Array(N)
  grid = Array.from({ length: N }, (_, j) => cell(j))
  update(world: Solid[]) {
    this.grid.forEach((q, i) => (this.field[i] = signed(q.x, q.y, q.z, world)))
  }
  closest(p: Vec, limit: number) {
    let best = Infinity,
      index = -1
    for (let i = 0; i < N; i++) {
      if (this.field[i] < limit) continue
      const d = this.grid[i].distanceToSquared(p)
      if (d < best) {
        best = d
        index = i
      }
    }
    return index
  }
  solve(start: Vec, goal: Vec, world: Solid[], limit: number): Route | undefined {
    const begin = this.closest(start, limit + 0.07),
      end = this.closest(goal, limit + 0.14)
    if (begin === -1 || end === -1 || this.grid[end].distanceTo(start) < 1.4) return
    const costs = new Float32Array(N).fill(Infinity),
      prev = new Int32Array(N).fill(-1),
      closed = new Uint8Array(N)
    // A binary heap keeps replanning local on the 26-connected lattice.
    const heap: { key: number; f: number }[] = []
    const push = (key: number, f: number) => {
      let i = heap.length
      while (i > 0) {
        const parent = (i - 1) >> 1
        if (heap[parent].f <= f) break
        heap[i] = heap[parent]
        i = parent
      }
      heap[i] = { key, f }
    }
    const pop = () => {
      const top = heap[0].key,
        tail = heap.pop()!
      if (heap.length) {
        let i = 0
        while (2 * i + 1 < heap.length) {
          let j = 2 * i + 1
          if (j + 1 < heap.length && heap[j + 1].f < heap[j].f) j++
          if (heap[j].f >= tail.f) break
          heap[i] = heap[j]
          i = j
        }
        heap[i] = tail
      }
      return top
    }
    costs[begin] = 0
    push(begin, 0)
    while (heap.length) {
      const cur = pop()
      if (closed[cur]) continue
      closed[cur] = 1
      if (cur === end) break
      const here = this.grid[cur]
      for (let z = -1; z <= 1; z++)
        for (let y = -1; y <= 1; y++)
          for (let x = -1; x <= 1; x++) {
            const j = cur + x + NX * (z + NZ * y)
            if (j < 0 || j >= N || closed[j] || this.field[j] < limit + 0.1) continue
            const q = this.grid[j],
              step = here.distanceTo(q)
            if (step > 0.89) continue
            const risk = 1 / Math.max(0.16, this.field[j] - limit)
            const g = costs[cur] + step * (1 + 0.15 * risk) + Math.abs(y) * 0.12
            if (g < costs[j]) {
              costs[j] = g
              prev[j] = cur
              push(j, g + q.distanceTo(this.grid[end]))
            }
          }
    }
    if (!closed[end]) return
    const chain: Vec[] = []
    for (let j = end; j !== begin; j = prev[j]) chain.push(this.grid[j])
    chain.push(start)
    chain.reverse()
    // Use the ESDF to remove lattice jitter before fitting the path.
    const ctrl = chain.map((p) => p.clone())
    for (let pass = 0; pass < 4; pass++)
      for (let i = 1; i < ctrl.length - 1; i++) {
        const q = new V().lerpVectors(ctrl[i - 1], ctrl[i + 1], 0.5)
        if (signed(q.x, q.y, q.z, world) >= limit + 0.14) ctrl[i].lerp(q, 0.56)
      }
    return spline(ctrl, world, limit) ?? spline(chain, world, limit) ?? spline(chain, world, limit, true)
  }
}

export default function UavLidarEsdfPlanner(props: UavLidarEsdfPlannerProps = {}) {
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
        height: '100%',
        display: 'grid',
        placeItems: 'center',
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
    Object.assign(canvas.style, { display: 'block', width: '100%', height: '100%' })
    host.append(canvas)
    const scene = new THREE.Scene()
    let w = 1,
      h = 1,
      dark = false,
      t = 0,
      metric = ''
    const listeners = new AbortController()
    const { signal } = listeners
    const camera = new THREE.PerspectiveCamera(37, 1, 0.035, 100)
    const plan = new Planner()
    let world: Solid[] = [],
      tree = new Occupancy()
    let config: FlightObstacle[] | undefined,
      margin = -1
    const pos = new V(-5.45, 1.67, 0.2),
      vel = new V(),
      accel = new V(),
      forward = new V(1, 0, 0)
    const destinations = [
      new V(5.5, 1.6, 0.5),
      new V(-0.1, 1.7, -4),
      new V(-5.5, 2.2, -1),
      new V(2.1, 1.5, 4),
      new V(5.6, 2.2, -1.3),
      new V(-5.5, 1.5, 1.5),
    ]
    let destination = 0,
      route: Route | undefined,
      arc = 0,
      replans = 0,
      planMs = 0,
      detected = 0,
      collisions = 0,
      minClearance = Infinity,
      lastDrop = -10
    const scratch = new V(),
      axisY = new V(0, 1, 0),
      matrix = new THREE.Matrix4(),
      dummy = new THREE.Object3D()
    const night = { value: 0 },
      clock = { value: 0 },
      vehicle = { value: pos }
    const colors = new THREE.Color()
    const info = document.createElement('div'),
      read = document.createElement('div')
    for (const el of [info, read]) {
      Object.assign(el.style, {
        pointerEvents: 'none',
        position: 'absolute',
        font: '600 10px/1.55 ui-monospace,monospace',
        padding: '5px 8px',
        borderRadius: '8px',
        backdropFilter: 'blur(8px)',
        whiteSpace: 'pre',
      })
      host.append(el)
    }
    Object.assign(info.style, { left: '3%', top: '3%' })
    Object.assign(read.style, {
      right: '3%',
      bottom: 'max(3%, var(--optic-inset-bottom, 0px))',
      textAlign: 'right',
    })
    const cursor = document.createElement('div')
    Object.assign(cursor.style, {
      position: 'absolute',
      pointerEvents: 'none',
      top: '50%',
      left: '50%',
      width: '17px',
      height: '17px',
      borderRadius: '50%',
      border: '1px solid #00b99d',
      boxShadow: '0 0 0 1px #ffffffe0',
      transform: 'translate(-50%,-50%)',
    })
    host.append(cursor)
    // The horizontal ESDF slice shares the same mapped footprints as the planner.
    const ground = new THREE.PlaneGeometry(16, 12, 160, 120)
    ground.rotateX(-Math.PI * 0.5)
    const distances = new THREE.BufferAttribute(new Float32Array(ground.attributes.position.count), 1)
    ground.setAttribute('distanceField', distances)
    let mapMs = 0
    function field() {
      const start = performance.now()
      plan.update(world)
      const coords = ground.attributes.position
      for (let i = 0; i < coords.count; i++) {
        const x = coords.getX(i),
          z = coords.getZ(i)
        let d = 12
        for (const o of world)
          if (o.known && !o.span) {
            const dx = x - o.x,
              dz = z - o.z
            d = Math.min(d, Math.sqrt(dx * dx + dz * dz) - o.radius)
          }
        distances.setX(i, d)
      }
      distances.needsUpdate = true
      mapMs = performance.now() - start
    }
    const surface = new THREE.ShaderMaterial({
      uniforms: { night, clock, vehicle },
      transparent: true,
      vertexShader: `attribute float distanceField;varying vec2 p;varying float d;
 void main(){d=distanceField;p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float night,clock;uniform vec3 vehicle;varying vec2 p;varying float d;
 float iso(float x){float w=max(fwidth(x),.001);return 1.-smoothstep(.0,w,abs(fract(x+.5)-.5));}
 void main(){
 float grid=max(iso(p.x),iso(p.y));
 float contour=iso(d*2.);
 float graduations=step(.82,fract((p.x+p.y)*2.))*step(.14,abs(fract(p.x+p.y)-.5));
 float bound=min(8.-abs(p.x),6.-abs(p.y));
 float rim=1.-smoothstep(.018,.064,bound);
 float range=length(p-vehicle.xz);
 float scan=exp(-20.*abs(range-mod(3.*clock,9.)));
 float halo=exp(-max(0.,d)*.76);
 float a=clamp(.018+grid*.15+contour*.28+rim*(.56+.29*graduations)+halo*.28+scan*.34,.0,.96);
 vec3 tint=mix(vec3(.008,.27,.78),vec3(.00,.46,.91),night);
 tint=mix(tint,vec3(.6,.02,.58),1.-smoothstep(.0,.85,d));
 vec3 canvas=mix(vec3(.94,.975,1.),vec3(.004,.017,.053),night);
 vec3 col=mix(canvas,tint,night>.5?a:pow(a,.81));
 col=mix(col,mix(vec3(.02,.09,.31),vec3(.006,.055,.14),night),exp(-range*range*3.8)*.69);
 gl_FragColor=vec4(col,.98);
 #include <colorspace_fragment>
 }`,
    })
    const plane = new THREE.Mesh(ground, surface)
    plane.renderOrder = -10
    scene.add(plane)
    const walls = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { night, clock },
      vertexShader: `varying vec3 n,v,p;varying float recent;varying vec2 st;
 void main(){
 vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);
 p=world.xyz;v=cameraPosition-world.xyz;
 n=normalize(mat3(instanceMatrix)*normal);st=uv;
 recent=instanceColor.r;gl_Position=projectionMatrix*viewMatrix*world;
 }`,
      fragmentShader: `varying vec3 n,v,p;varying float recent;varying vec2 st;
 uniform float night,clock;
 void main(){
 float fres=pow(1.-abs(dot(normalize(n),normalize(v))),2.);
 float cap=abs(n.y);
 float stripe=1.-smoothstep(.0,.034,min(st.y,1.-st.y));
 float pin=1.-smoothstep(.0,.025,min(st.x,1.-st.x));
 float tick=step(.87,fract(st.x*32.))*step(.89,st.y);
 float edge=clamp(stripe+pin+tick*.8,0.,1.);
 float filament=pow(max(.0,cos(6.28*p.y*2.)),18.);
 float flash=exp(-9.*abs(st.y-fract(.88*clock)))*recent;
 vec3 tint=mix(vec3(.012,.33,.96),vec3(.01,.68,1.),night);
 tint=mix(tint,mix(vec3(.98,.15,.038),vec3(1.,.17,.015),night),recent);
 vec3 optical=mix(exp(-max(vec3(.03),1.-tint)*(1.43+3.2*fres+edge)),vec3(.0,.05,.2),fres*.7);
 vec3 color=mix(optical,tint*(.3+fres+edge),night);
 float alpha=.24+fres*.64+edge*.61+filament*.09+cap*.12+flash*.5;
 gl_FragColor=vec4(color+vec3(flash,flash*.57,.0),min(alpha,.93));
 #include <colorspace_fragment>
 }`,
    })
    const columns = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 48), walls, 48)
    const lintels = new THREE.InstancedMesh(new THREE.BoxGeometry(), walls, 16)
    for (const mesh of [columns, lintels]) {
      mesh.frustumCulled = false
      mesh.setColorAt(0, colors.setRGB(0, 0, 0))
      mesh.renderOrder = -2
      scene.add(mesh)
    }
    function placeSolids() {
      columns.count = lintels.count = 0
      for (const o of world) {
        const mesh = o.span ? lintels : columns
        matrix.makeScale(o.span ?? o.radius, o.rise - o.base, o.span ? 2 * o.radius : o.radius)
        matrix.setPosition(o.x, (o.base + o.rise) * 0.5, o.z)
        mesh.setMatrixAt(mesh.count, matrix)
        mesh.setColorAt(mesh.count++, colors.setRGB(o.born === undefined ? 0 : 1, 0, 0))
      }
      for (const mesh of [columns, lintels]) {
        mesh.instanceMatrix.needsUpdate = true
        mesh.instanceColor!.needsUpdate = true
      }
    }
    // LiDAR packets share a bounded ring. Birth times fade old returns without shifting arrays.
    const capacity = 12288,
      maxBoxes = 2200
    const cloud = new THREE.BufferGeometry(),
      xyz = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3),
      birth = new THREE.BufferAttribute(new Float32Array(capacity), 1)
    cloud.setAttribute('position', xyz)
    cloud.setAttribute('birth', birth)
    const riskColor = `vec3 risk(float r){
 vec3 distant=mix(vec3(.001,.24,.67),vec3(.015,.8,1.),night);
 vec3 warm=mix(vec3(.93,.23,.001),vec3(1.,.54,.025),night);
 vec3 nearColor=mix(vec3(.79,.002,.21),vec3(1.,.015,.56),night);
 return mix(nearColor,mix(warm,distant,smoothstep(2.1,4.8,r)),smoothstep(.87,2.28,r));
 }`
    const pixel = { value: 1 }
    const echoes = new THREE.Points(
      cloud,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { night, clock, vehicle, pixel },
        vertexShader: `attribute float birth;uniform float clock,pixel;uniform vec3 vehicle;
 varying float range,age;
 void main(){
 range=distance(position,vehicle);age=max(0.,clock-birth);
 vec4 view=modelViewMatrix*vec4(position,1.);
 gl_Position=projectionMatrix*view;
 gl_PointSize=pixel*clamp(46./max(.01,-view.z),1.5,3.8);
 }`,
        fragmentShader: `varying float range,age;uniform float night;
 ${riskColor}
 void main(){
 float r=length(gl_PointCoord-.5)*2.;
 if(r>1.)discard;
 gl_FragColor=vec4(risk(range)*(1.+night*.07),(1.-smoothstep(.24,1.,r))*mix(.87,.52,night)*exp(-age*1.36));
 #include <colorspace_fragment>
 }`,
      }),
    )
    echoes.frustumCulled = false
    echoes.renderOrder = 3
    scene.add(echoes)
    // Shade only true cube edges, excluding triangle diagonals.
    const boxes = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.247, 0.247, 0.247),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { night, vehicle },
        vertexShader: `varying vec3 local;varying float range;uniform vec3 vehicle;
 void main(){
 local=position/.247;range=distance(vehicle,instanceMatrix[3].xyz);
 gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
 }`,
        fragmentShader: `varying vec3 local;varying float range;uniform float night;
 ${riskColor}
 void main(){
 vec3 f=.5-abs(local);
 vec3 d=f/max(fwidth(local),vec3(.0001));
 float edge=min(max(d.x,d.y),min(max(d.x,d.z),max(d.z,d.y)));
 float alpha=1.-smoothstep(.0,.84,edge);
 gl_FragColor=vec4(risk(range),alpha*(.35+.19*night));
 #include <colorspace_fragment>
 }`,
      }),
      maxBoxes,
    )
    boxes.frustumCulled = false
    boxes.renderOrder = 1
    scene.add(boxes)
    const rays = new THREE.BufferGeometry(),
      segments = new THREE.BufferAttribute(new Float32Array(110 * 6), 3)
    rays.setAttribute('position', segments)
    const beamInk = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.14, depthWrite: false })
    const beams = new THREE.LineSegments(rays, beamInk)
    beams.frustumCulled = false
    beams.renderOrder = 2
    scene.add(beams)
    let count = 0,
      write = 0,
      hits = 0
    function resetCloud() {
      count = write = 0
      tree = new Occupancy()
    }
    const slopes = [-1.1, -0.67, -0.4, -0.24, -0.11, 0, 0.12, 0.25, 0.44, 0.72, 1.1]
    function scan(n: number) {
      let changed = false,
        lines = 0
      hits = 0
      for (let i = 0; i < n; i++) {
        const theta = (i * tau) / n + t * 2.65,
          dx = Math.sin(theta),
          dz = Math.cos(theta)
        for (const slope of slopes) {
          let range = 12 / Math.sqrt(1 + slope * slope),
            hit: Solid | undefined
          for (const o of world) {
            const dist = intersect(pos, dx, slope, dz, o)
            if (dist < range) {
              range = dist
              hit = o
            }
          }
          if (!hit) continue
          if (!hit.known) {
            detected++
            hit.known = true
            changed = true
          }
          const x = pos.x + range * dx,
            y = pos.y + range * slope,
            z = pos.z + range * dz
          xyz.setXYZ(write, x, y, z)
          birth.setX(write, t)
          write = (write + 1) % capacity
          count = Math.min(count + 1, capacity)
          hits++
          tree.touch(x, y, z, t)
          if ((i < 5 || (i % Math.ceil(n / 21) === 0 && Math.abs(slope) < 0.26)) && lines < 110) {
            segments.setXYZ(lines * 2, pos.x, pos.y, pos.z)
            segments.setXYZ(lines * 2 + 1, x, y, z)
            lines++
          }
        }
      }
      xyz.needsUpdate = birth.needsUpdate = segments.needsUpdate = true
      cloud.setDrawRange(0, count)
      rays.setDrawRange(0, lines * 2)
      boxes.count = 0
      for (let i = 0; i < tree.centers.length && boxes.count < maxBoxes; i++) {
        if (t - tree.stamps[i] > 1.35) continue
        const q = tree.centers[i]
        boxes.setMatrixAt(boxes.count++, matrix.makeTranslation(q.x, q.y, q.z))
      }
      boxes.instanceMatrix.needsUpdate = true
      return changed
    }

    // Flight ribbon uses a circular cross section and a parallel-transport frame.
    const curve = new THREE.BufferGeometry(),
      vertices = new THREE.BufferAttribute(new Float32Array(182 * 8 * 3), 3)
    curve.setAttribute('position', vertices)
    const triangles: number[] = []
    for (let i = 0; i < 181; i++)
      for (let j = 0; j < 8; j++) {
        const a = i * 8 + j,
          b = i * 8 + ((j + 1) % 8)
        triangles.push(a, b, a + 8, b, b + 8, a + 8)
      }
    curve.setIndex(triangles)
    const pathInk = new THREE.MeshBasicMaterial({
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
    })
    const path = new THREE.Mesh(curve, pathInk)
    path.frustumCulled = false
    path.renderOrder = 6
    scene.add(path)
    const bubbles = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 22, 14),
      new THREE.ShaderMaterial({
        uniforms: { night },
        depthWrite: false,
        transparent: true,
        vertexShader: `varying float edge;
 void main(){vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
 edge=1.-abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz)));gl_Position=projectionMatrix*p;}`,
        fragmentShader: `varying float edge;uniform float night;
 void main(){
 gl_FragColor=vec4(mix(vec3(.003,.61,.34),vec3(.046,1.,.55),night),.045+.51*edge*edge*edge);
 #include <colorspace_fragment>
 }`,
      }),
      32,
    )
    const loopInk = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.61, depthWrite: false })
    const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(1, 0.013, 5, 50), loopInk, 32)
    for (const mesh of [bubbles, rings]) {
      mesh.frustumCulled = false
      mesh.renderOrder = 4
      scene.add(mesh)
    }
    const q0 = new V(),
      q1 = new V(),
      tangent = new V(),
      uAxis = new V(),
      vAxis = new V()
    function showRoute() {
      rings.count = bubbles.count = 0
      if (!route) {
        curve.setDrawRange(0, 0)
        return
      }
      const begin = Math.min(route.length, arc + (craft.visible ? 0.19 : 1.18))
      const width = craft.visible ? 0.047 : 0.018
      if (route.length <= begin) {
        curve.setDrawRange(0, 0)
        return
      }
      const length = route.length - begin,
        steps = Math.min(181, Math.max(2, Math.ceil(length / 0.09)))
      uAxis.copy(axisY)
      for (let i = 0; i <= steps; i++) {
        const s = begin + (length * i) / steps
        sampleArc(route, s, q0)
        sampleArc(route, Math.min(route.length, s + 0.07), q1)
        if (i < steps) tangent.subVectors(q1, q0).normalize()
        vAxis.crossVectors(tangent, uAxis)
        if (vAxis.lengthSq() < 1e-6) vAxis.set(0, 0, 1)
        vAxis.normalize()
        uAxis.crossVectors(vAxis, tangent).normalize()
        for (let j = 0; j < 8; j++) {
          const a = (tau * j) / 8
          scratch
            .copy(q0)
            .addScaledVector(uAxis, width * Math.cos(a))
            .addScaledVector(vAxis, width * Math.sin(a))
          vertices.setXYZ(i * 8 + j, scratch.x, scratch.y, scratch.z)
        }
      }
      vertices.needsUpdate = true
      curve.setDrawRange(0, steps * 48)
      for (let s = route.length; s > arc + 0.44 && bubbles.count < 32; s -= 0.89) {
        sampleArc(route, s, q0)
        sampleArc(route, s - 0.14, q1)
        const radius = Math.min(0.96, signed(q0.x, q0.y, q0.z, world) - 0.035)
        dummy.position.copy(q0)
        dummy.scale.setScalar(radius)
        dummy.lookAt(q1)
        dummy.updateMatrix()
        bubbles.setMatrixAt(bubbles.count++, dummy.matrix)
        rings.setMatrixAt(rings.count++, dummy.matrix)
      }
      bubbles.instanceMatrix.needsUpdate = true
      rings.instanceMatrix.needsUpdate = true
    }
    // Quadrotor body + opposing rotor pairs, with a separate angular motion-blur disc.
    const craft = new THREE.Group()
    scene.add(craft)
    const light = new THREE.DirectionalLight(0xe5fbff, 2.4)
    light.position.set(4, 10, 5)
    scene.add(light, new THREE.HemisphereLight(0xf2fcff, 0x385899, 1.92))
    const frame = new THREE.MeshPhongMaterial({ color: 0x0d1f4a, shininess: 54, specular: 0x5599cc })
    const pearl = new THREE.MeshPhongMaterial({ color: 0xc6e3ff, shininess: 77 })
    const marker = new THREE.MeshBasicMaterial({ color: 0xff500b })
    const led = new THREE.MeshBasicMaterial({ color: 0x06fff9 })
    const beacon = new THREE.Mesh(
      new THREE.RingGeometry(0.743, 0.795, 52, 1, 0.17, tau - 0.34),
      new THREE.MeshBasicMaterial({
        color: 0x1354ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        depthTest: false,
      }),
    )
    beacon.rotation.x = -Math.PI * 0.5
    beacon.renderOrder = 7
    craft.add(beacon)
    const blur = new THREE.MeshBasicMaterial({
      color: 0x479eff,
      transparent: true,
      opacity: 0.33,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    const part = (geo: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
      const item = new THREE.Mesh(geo, material)
      item.position.set(x, y, z)
      craft.add(item)
      return item
    }
    part(new THREE.SphereGeometry(0.207, 24, 12), frame).scale.set(1, 0.63, 1.45)
    part(new THREE.SphereGeometry(0.183, 24, 12), pearl, 0, 0.058, 0).scale.set(1, 0.48, 1.46)
    part(new THREE.CylinderGeometry(0.1, 0.12, 0.066, 20), frame, 0, 0.16, 0)
    part(new THREE.CylinderGeometry(0.097, 0.097, 0.039, 20), led, 0, 0.208, 0)
    part(new THREE.SphereGeometry(0.066, 14, 8), marker, 0, -0.005, 0.27)
    const rotors: THREE.Mesh[] = []
    const disc = new THREE.RingGeometry(0.055, 0.253, 32),
      ring = new THREE.TorusGeometry(0.25, 0.014, 5, 40)
    const motor = new THREE.CylinderGeometry(0.058, 0.044, 0.148, 14),
      propeller = new THREE.BoxGeometry(0.495, 0.009, 0.036)
    for (const i of [-1, 1]) {
      const brace = part(new THREE.BoxGeometry(0.882, 0.061, 0.067), frame)
      brace.rotation.y = (i * Math.PI) / 4
      part(new THREE.BoxGeometry(0.038, 0.042, 0.312), frame, i * 0.134, -0.121, 0)
      for (const j of [-1, 1]) {
        const x = i * 0.301,
          z = j * 0.301
        part(motor, frame, x, 0.038, z)
        part(disc, blur, x, 0.111, z).rotation.x = -Math.PI * 0.5
        part(ring, j > 0 ? marker : frame, x, 0.115, z).rotation.x = -Math.PI * 0.5
        rotors.push(part(propeller, pearl, x, 0.13, z))
        part(new THREE.SphereGeometry(0.046, 8, 6), led, x, 0.148, z)
      }
    }
    const lastPos = new V(),
      oldVel = new V(),
      up = new V(),
      right = new V(),
      nose = new V(),
      quaternion = new THREE.Quaternion()
    function replan() {
      const start = performance.now()
      route = undefined
      for (let attempt = 0; attempt < destinations.length; attempt++) {
        route = plan.solve(
          pos,
          destinations[destination],
          world,
          Math.min(hull + margin, Math.max(hull + 0.01, signed(pos.x, pos.y, pos.z, world) - 0.085)),
        )
        if (route) break
        destination = (destination + 1) % destinations.length
      }
      arc = 0
      replans++
      planMs = performance.now() - start
    }
    function fly(dt: number, speed: number) {
      lastPos.copy(pos)
      oldVel.copy(vel)
      const hold = world.some((o) => !o.known)
      if (route && !hold && dt > 0) {
        const remaining = route.length - arc
        const advance = Math.min(remaining, speed * dt * clamp(Math.sqrt(remaining), 0.19, 1))
        const next = sampleArc(route, arc + advance, scratch)
        if (signed(next.x, next.y, next.z, world) > hull) {
          arc += advance
          pos.copy(next)
        } else replan()
        if (route && arc >= route.length - 0.004) {
          destination = (destination + 1) % destinations.length
          replan()
        }
      }
      const gap = signed(pos.x, pos.y, pos.z, world) - hull
      if (gap < 0) collisions++
      minClearance = Math.min(minClearance, gap)
      if (dt > 1e-6) {
        vel.subVectors(pos, lastPos).multiplyScalar(1 / dt)
        scratch
          .subVectors(vel, oldVel)
          .multiplyScalar(1 / dt)
          .clampLength(0, 9)
        accel.lerp(scratch, 1 - Math.exp(-dt * 13))
        if (route) {
          scratch.copy(sampleArc(route, arc + 0.62, q0)).sub(pos)
          scratch.y = 0
          if (scratch.lengthSq() > 0.0001)
            forward.lerp(scratch.normalize(), 1 - Math.exp(-dt * 7)).normalize()
        }
      }
      // Thrust balances gravity plus the measured translational acceleration.
      up.copy(accel)
      up.y += 9.81
      up.normalize()
      right.crossVectors(up, forward).normalize()
      nose.crossVectors(right, up).normalize()
      quaternion.setFromRotationMatrix(matrix.makeBasis(right, up, nose))
      craft.quaternion.copy(quaternion)
      craft.position.copy(pos)
      rotors.forEach((rotor, i) => (rotor.rotation.y = t * 95 * (i === 1 || i === 2 ? 1 : -1)))
      return gap
    }
    let zoom = clamp(Math.round(input.current.zoom ?? 1), 1, 3),
      zoomInput = input.current.zoom,
      cameraMix = zoom
    let yaw = 0.35,
      pitch = 0.79,
      x0 = 0,
      y0 = 0,
      az0 = 0,
      el0 = 0,
      dragged = false
    const focus = new V(),
      eye = new V()
    function viewpoint(dt: number) {
      cameraMix = dt > 0 ? THREE.MathUtils.damp(cameraMix, zoom, 6.5, dt) : zoom
      const follow = THREE.MathUtils.smoothstep(cameraMix, 1, 2)
      const cockpit = THREE.MathUtils.smoothstep(cameraMix, 2, 3)
      // Project all four floor corners onto the orbit camera basis. Account for
      // perspective at the nearest corners as well as portrait screens.
      const aspect = w / h,
        span = Math.tan(THREE.MathUtils.degToRad(37 * 0.5))
      let fit = 24
      for (const x of [-8, 8])
        for (const z of [-6, 6]) {
          const lateral = x * Math.cos(yaw) - z * Math.sin(yaw),
            depth = x * Math.sin(yaw) + z * Math.cos(yaw)
          const toward = depth * Math.cos(pitch) - 1.05 * Math.sin(pitch)
          const vertical = depth * Math.sin(pitch) + 1.05 * Math.cos(pitch)
          fit = Math.max(
            fit,
            toward + Math.abs(lateral) / (aspect * span * 0.95),
            toward + Math.abs(vertical) / (span * 0.89),
          )
        }
      const distance = THREE.MathUtils.lerp(fit, 11.5 * Math.sqrt(Math.max(1, 1 / aspect)), follow)
      focus.set(0, 1.05, 0).lerp(pos, follow)
      eye
        .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
        .multiplyScalar(distance)
        .add(focus)
      camera.position.lerpVectors(
        eye,
        scratch.copy(pos).addScaledVector(nose, 0.25).addScaledVector(up, 0.095),
        cockpit,
      )
      focus.lerp(scratch.copy(pos).addScaledVector(nose, 3.5).addScaledVector(up, -0.67), cockpit)
      camera.up.lerpVectors(axisY, up, cockpit).normalize()
      camera.aspect = w / h
      camera.fov = 37 + 43 * cockpit
      camera.lookAt(focus)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      craft.visible = cockpit < 0.94
      cursor.style.display = craft.visible ? 'none' : 'block'
    }
    function load(records: FlightObstacle[]) {
      world = []
      detected = collisions = 0
      minClearance = Infinity
      for (const row of records.slice(0, 16)) {
        const data = { ...row, base: 0, known: true, rise: row.height }
        if (row.span) {
          for (const sign of [-1, 1])
            world.push({ ...data, span: undefined, x: row.x + sign * row.span * 0.5 })
          world.push({ ...data, base: row.height - 0.38 })
        } else world.push(data)
      }
      field()
      resetCloud()
      if (signed(pos.x, pos.y, pos.z, world) < hull + margin + 0.12) {
        const i = plan.closest(pos, hull + margin + 0.16)
        if (i >= 0) pos.copy(plan.grid[i])
      }
      placeSolids()
      replan()
    }
    let pendingDrop = false,
      action = input.current.action ?? 0
    function drop() {
      if (world.some((o) => !o.known)) return
      const radius = 0.67
      // Place the cylinder in free space on the *current* spline, never over the craft.
      let found = false
      for (let attempt = 0; attempt < 3 && !found; attempt++) {
        if (!route || route.length - arc < 2.1 || attempt > 0) {
          destination = (destination + 1) % destinations.length
          replan()
        }
        if (!route) continue
        for (const delta of [3.4, 2.85, 4.25, 2.45, 5, 2.1, 5.85]) {
          sampleArc(route, arc + delta, q0)
          if (Math.hypot(q0.x - pos.x, q0.z - pos.z) < radius + hull + margin + 0.24) continue
          if (world.some((o) => !o.span && Math.hypot(o.x - q0.x, o.z - q0.z) < radius + o.radius + 0.025))
            continue
          found = true
          break
        }
      }
      if (!found) return
      const active = world.filter((o) => o.born !== undefined)
      if (active.length >= 5) {
        world.splice(world.indexOf(active[0]), 1)
        resetCloud()
        field()
      }
      world.push({ x: q0.x, z: q0.z, radius, height: 4.42, base: 0, born: t, rise: 0.02, known: false })
      lastDrop = t
    }
    canvas.style.touchAction = 'pan-y'
    canvas.style.cursor = 'grab'
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        if (e.button !== 0) return
        canvas.setPointerCapture(e.pointerId)
        x0 = e.clientX
        y0 = e.clientY
        az0 = yaw
        el0 = pitch
        dragged = false
      },
      { signal },
    )
    canvas.addEventListener(
      'pointermove',
      (e) => {
        if (!canvas.hasPointerCapture(e.pointerId)) return
        if (Math.hypot(e.clientX - x0, e.clientY - y0) > 5) dragged = true
        if (dragged) {
          yaw = az0 + (x0 - e.clientX) * 0.012
          pitch = clamp(el0 + (e.clientY - y0) * 0.006, 0.24, 1.41)
          requestDraw()
        }
      },
      { signal },
    )
    canvas.addEventListener(
      'pointerup',
      (e) => {
        if (!canvas.hasPointerCapture(e.pointerId) || dragged) return
        const rect = canvas.getBoundingClientRect(),
          ray = new THREE.Raycaster()
        ray.setFromCamera(
          new THREE.Vector2(
            ((e.clientX - rect.left) * 2) / rect.width - 1,
            1 - ((e.clientY - rect.top) * 2) / rect.height,
          ),
          camera,
        )
        if (ray.intersectObject(plane).length || zoom === 3) {
          pendingDrop = true
          requestDraw()
        }
      },
      { signal },
    )
    let wheelAt = -Infinity
    host.addEventListener(
      'wheel',
      (e) => {
        if (!e.ctrlKey && !e.metaKey) return
        e.preventDefault()
        if (e.timeStamp - wheelAt < 160) return
        wheelAt = e.timeStamp
        zoom = clamp(zoom - Math.sign(e.deltaY), 1, 3)
        input.current.onZoomChange?.(zoom)
        requestDraw()
      },
      { passive: false, signal },
    )
    let mode: boolean | undefined

    let last = 0,
      next = 0,
      frames = 0,
      sample = 0,
      raf = 0,
      ready = false,
      lost = false,
      disposed = false
    function render(now: number, force = false) {
      if (lost || disposed) return
      const p = input.current,
        ambient = p.runState === 'ambient',
        paused = p.runState === 'paused'
      if (!paused && !raf) raf = requestAnimationFrame(tick)
      if (!force && ambient && now < next - 1) return
      next = ambient ? (now - next < 35 ? next : now) + 1000 / 30 : 0
      const dt = paused || !last ? 0 : clamp((now - last) * 0.001, 0, 0.08) * clamp(p.timeScale ?? 1, 0, 4)
      last = now
      t += dt
      dark = p.theme === 'dark'
      const en = p.lang === 'en'
      w = Math.max(host.clientWidth, 1)
      h = Math.max(host.clientHeight, 1)
      const dpr = Math.max(0.5, Math.min(devicePixelRatio || 1, p.maxDpr ?? 2, ambient ? 1.25 : 2))
      if (renderer.getPixelRatio() !== dpr) renderer.setPixelRatio(dpr)
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr))
        renderer.setSize(w, h, false)
      const records = p.data?.length ? p.data : defaults
      const safety = clamp(p.margin ?? 0.15, 0.06, 0.45)
      if (config !== records) {
        config = records
        margin = safety
        load(records)
      } else if (margin !== safety) {
        margin = safety
        replan()
      }
      if (p.zoom !== zoomInput) {
        zoomInput = p.zoom
        zoom = clamp(Math.round(p.zoom ?? 1), 1, 3)
      }
      if ((p.action ?? 0) > action) pendingDrop = true
      action = p.action ?? 0
      if (pendingDrop && !world.some((o) => !o.known)) {
        drop()
        pendingDrop = false
      }
      let growing = false,
        externalMap = false
      for (const o of world) {
        if (o.born === undefined) continue
        if (o.rise < o.height) {
          o.rise = o.height * THREE.MathUtils.smoothstep(t - o.born, 0, 0.48) + 0.005
          growing = true
        }
        // A completely occluded pillar may be known only from the user's injected map.
        if (!o.known && t - o.born > 0.84) {
          o.known = true
          externalMap = true
        }
      }
      if (growing) placeSolids()
      const n = clamp(Math.round(p.azimuths ?? 96), 40, 160)
      if (((!paused || !count) && scan(n)) || externalMap) {
        // A first hit establishes the footprint. Reserve its full height while it rises.
        field()
        replan()
      }
      const clearance = fly(dt, p.speed ?? 1.65)
      clock.value = t
      pixel.value = dpr
      if (mode !== dark) {
        mode = dark
        night.value = +dark
        pathInk.color.setHex(dark ? 0x7bffae : 0x00894f)
        loopInk.color.setHex(dark ? 0x53f6a4 : 0x009e85)
        beamInk.color.setHex(dark ? 0x4cf5ff : 0x356be1)
        beamInk.opacity = dark ? 0.27 : 0.25
        for (const el of [info, read]) {
          el.style.color = dark ? '#a9e8ff' : '#104980'
          el.style.background = dark ? '#092345cc' : '#ffffffd9'
          el.style.border = '1px solid ' + (dark ? '#237a9955' : '#59a0d04a')
        }
        beacon.material.color.setHex(dark ? 0xe8ff3a : 0x002e85)
      }
      viewpoint(dt)
      showRoute()
      rings.visible = bubbles.visible = (p.corridor ?? true) && craft.visible
      boxes.visible = p.voxels ?? true
      const dynamic = world.filter((o) => o.born !== undefined).length
      const mapState = world.some((o) => !o.known)
        ? en
          ? 'SCANNING'
          : '扫描障碍'
        : t - lastDrop < 2
          ? en
            ? 'REPLANNED'
            : '已重规划'
          : zoom === 3
            ? en
              ? 'ONBOARD'
              : '机载视角'
            : en
              ? 'SURVEY'
              : '测绘巡航'
      const header =
        mapState +
        '  /  ' +
        n * slopes.length +
        (en ? ' rays' : ' 射线') +
        '\n' +
        (en ? 'Clearance ' : '净空 ') +
        clearance.toFixed(2) +
        ' m'
      if (info.textContent !== header) info.textContent = header
      const footer =
        (route ? 'B-SPLINE' : en ? 'HOLD' : '悬停') +
        '  ·  ' +
        planMs.toFixed(1) +
        ' ms\nESDF  ·  ' +
        (dynamic ? (en ? 'Added ' : '新增 ') + dynamic : en ? 'Cell 0.25 m' : '体素 0.25 m')
      if (read.textContent !== footer) read.textContent = footer
      metric = boxes.count + (en ? ' voxels' : ' 体素') + ' · ' + count + (en ? ' pts' : ' 点')
      const diagnostics = {
        replans,
        mapMs: mapMs.toFixed(2),
        planMs: planMs.toFixed(2),
        points: count,
        voxels: boxes.count,
        leaves: tree.centers.length,
        rays: n * slopes.length,
        hits,
        dynamic,
        detected,
        collisions,
        clearance: clearance.toFixed(3),
        minClearance: minClearance.toFixed(3),
        planClearance: route ? (route.minimum - hull).toFixed(3) : 'hold',
        length: route?.length.toFixed(2) ?? 0,
        arc: arc.toFixed(2),
        zoom,
        fpv: !craft.visible,
        obstacles: world.length,
        position: pos
          .toArray()
          .map((x) => x.toFixed(2))
          .join(','),
        tilt: Math.acos(clamp(up.y, -1, 1)).toFixed(3),
      }
      for (const [key, value] of Object.entries(diagnostics))
        if (canvas.dataset[key] !== String(value)) canvas.dataset[key] = String(value)

      renderer.render(scene, camera)
      if (!ready) {
        ready = true
        p.onReady?.()
      }
      if (paused) {
        last = 0
        sample = 0
        frames = 0
      } else if (!sample) sample = now
      else if (++frames && now - sample >= 500) {
        const fps = Math.round((1000 * frames) / (now - sample))
        sample = now
        frames = 0
        p.onTelemetry?.({ fps, metric })
      }
    }
    function tick(now: number) {
      raf = 0
      render(now)
    }
    const requestDraw = () => {
      if (input.current.runState === 'paused') {
        cancelAnimationFrame(raf)
        raf = 0
        render(performance.now(), true)
      } else if (!raf && !lost) raf = requestAnimationFrame(tick)
    }
    refresh.current = () => {
      requestDraw()
    }
    function disposeGpu() {
      const resources = new Set<{ dispose: () => void }>()
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Line || o instanceof THREE.Points) {
          resources.add(o.geometry)
          for (const mat of Array.isArray(o.material) ? o.material : [o.material]) resources.add(mat)
          if (o instanceof THREE.InstancedMesh) resources.add(o)
        }
      })
      for (const resource of resources) resource.dispose()
    }
    const observer = new ResizeObserver(requestDraw)
    observer.observe(host)
    canvas.addEventListener(
      'webglcontextlost',
      (e) => {
        e.preventDefault()
        lost = true
        disposeGpu()
        cancelAnimationFrame(raf)
        raf = 0
      },
      { signal },
    )
    canvas.addEventListener(
      'webglcontextrestored',
      () => {
        lost = false
        sample = last = frames = next = 0
        requestDraw()
      },
      { signal },
    )
    render(performance.now(), true)
    return () => {
      disposed = true
      refresh.current = () => {}
      cancelAnimationFrame(raf)
      observer.disconnect()
      listeners.abort()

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
