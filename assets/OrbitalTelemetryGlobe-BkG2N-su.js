const n=`'use client'
import { useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'

export type TelemetryNode = { city: string; lat: number; lon: number; load: number }
export type OrbitalTelemetryGlobeProps = {
  theme?: 'light' | 'dark'
  runState?: 'active' | 'ambient' | 'paused'
  lang?: 'zh' | 'en'
  timeScale?: number
  maxDpr?: number
  onReady?: () => void
  onTelemetry?: (stats: { fps: number; metric: string }) => void
  data?: TelemetryNode[]
  action?: number
  spin?: number
  altitude?: number
  landColor?: string
  graticule?: boolean
  packetSpeed?: number
}
const defaults: TelemetryNode[] = [
  { city: 'London', lat: 51.51, lon: -0.13, load: 82 },
  { city: 'New York', lat: 40.71, lon: -74.01, load: 70 },
  { city: 'Paris', lat: 48.86, lon: 2.35, load: 92 },
  { city: 'São Paulo', lat: -23.55, lon: -46.63, load: 66 },
  { city: 'Lagos', lat: 6.45, lon: 3.39, load: 89 },
  { city: 'Istanbul', lat: 41.01, lon: 28.98, load: 62 },
  { city: 'Singapore', lat: 1.35, lon: 103.82, load: 95 },
  { city: 'Cape Town', lat: -33.92, lon: 18.42, load: 45 },
  { city: 'Sydney', lat: -33.87, lon: 151.21, load: 56 },
  { city: 'Shanghai', lat: 31.23, lon: 121.47, load: 98 },
  { city: 'Seattle', lat: 47.61, lon: -122.32, load: 73 },
  { city: 'Tokyo', lat: 35.68, lon: 139.69, load: 64 },
  { city: 'Dubai', lat: 25.2, lon: 55.27, load: 47 },
  { city: 'Reykjavík', lat: 64.15, lon: -21.94, load: 54 },
]

// Compact coastlines, in degrees. Rings crossing the antimeridian are split at ±180.
const landmasses = [
  // Africa, Madagascar
  [
    -17, 15, -13, 27, -8, 32, -6, 36, 11, 37, 10, 33, 19, 31, 23, 33, 32, 31, 35, 22, 43, 12, 51, 11, 47, 3,
    42, -1, 38, -7, 40, -16, 35, -21, 33, -26, 27, -33, 18, -35, 12, -24, 10, -18, 13, -9, 8, 4, 2, 6, -4, 5,
    -9, 4, -16, 11,
  ],
  [49, -12, 51, -16, 48, -25, 44, -25, 43, -20, 46, -15],
  // Europe & continental Asia
  [
    -9, 36, -10, 43, -2, 44, -5, 48, 5, 53, 9, 54, 11, 57, 14, 54, 22, 55, 28, 60, 22, 60, 25, 66, 20, 64, 17,
    57, 12, 55, 10, 60, 6, 58, 4, 62, 13, 67, 28, 71, 40, 69, 39, 66, 34, 67, 38, 64, 50, 69, 59, 69, 67, 73,
    72, 69, 80, 73, 92, 77, 106, 77, 115, 73, 127, 74, 139, 72, 147, 72, 159, 70, 175, 69, 180, 68, 180, 63,
    163, 60, 161, 54, 156, 51, 157, 58, 151, 60, 136, 54, 140, 48, 132, 43, 129, 39, 129, 35, 126, 34, 124,
    40, 119, 39, 122, 37, 120, 35, 122, 31, 119, 26, 115, 22, 108, 21, 106, 15, 109, 11, 105, 9, 102, 13, 100,
    13, 100, 8, 104, 2, 101, 3, 97, 12, 94, 17, 92, 22, 86, 21, 81, 16, 79, 9, 76, 8, 72, 19, 67, 24, 60, 25,
    56, 27, 50, 30, 48, 29, 52, 24, 57, 24, 60, 21, 54, 16, 45, 12, 43, 14, 40, 20, 35, 29, 35, 33, 29, 36,
    27, 40, 37, 41, 41, 42, 35, 45, 30, 46, 28, 42, 23, 40, 23, 36, 19, 40, 13, 45, 18, 41, 16, 38, 11, 43, 9,
    44, 4, 43, -1, 38,
  ],
  // Islands
  [-8, 50, -5, 54, -7, 58, -3, 59, 0, 55, 2, 52, -1, 50],
  [-11, 51, -10, 55, -6, 55, -6, 51],
  [-25, 63, -20, 67, -14, 66, -14, 63],
  [128, 31, 131, 34, 137, 36, 141, 41, 142, 44, 146, 44, 144, 41, 141, 38, 140, 34, 134, 33, 131, 30],
  [119, 21, 121, 26, 123, 25, 122, 22],
  [120, 19, 123, 18, 126, 9, 125, 6, 121, 9, 119, 15],
  [95, 6, 101, 4, 106, -6, 102, -5, 97, 1],
  [106, -6, 115, -7, 114, -9, 106, -8],
  [109, 2, 117, 7, 119, 0, 116, -4, 110, -3],
  [120, 1, 124, 2, 123, -5, 119, -6],
  [130, 0, 142, -2, 150, -5, 152, -11, 141, -9, 139, -5],
  [80, 10, 82, 9, 81, 5, 79, 6],
  // North America & Greenland
  [
    -168, 65, -166, 70, -152, 71, -138, 69, -129, 70, -117, 68, -108, 72, -95, 73, -88, 69, -85, 64, -94, 60,
    -93, 56, -81, 52, -78, 57, -80, 62, -70, 61, -64, 57, -56, 52, -61, 48, -70, 46, -67, 44, -71, 42, -74,
    40, -75, 35, -81, 31, -80, 25, -83, 26, -84, 30, -90, 29, -95, 29, -98, 24, -96, 19, -91, 18, -87, 22,
    -86, 18, -89, 16, -83, 15, -82, 9, -78, 8, -78, 6, -85, 10, -88, 13, -95, 16, -104, 19, -109, 23, -114,
    29, -116, 32, -122, 38, -125, 47, -129, 52, -136, 57, -143, 60, -151, 60, -160, 56, -165, 55, -160, 59,
    -166, 61,
  ],
  [-85, 74, -79, 79, -69, 79, -61, 68, -69, 64, -77, 70],
  [-73, 79, -62, 82, -35, 84, -13, 81, -19, 73, -25, 68, -42, 60, -49, 61, -56, 68, -57, 74],
  [-85, 22, -78, 22, -73, 19, -81, 20],
  [-74, 20, -68, 19, -70, 17, -74, 18],
  // South America
  [
    -80, 8, -74, 12, -66, 10, -60, 8, -53, 4, -49, -1, -43, -3, -35, -6, -38, -15, -41, -21, -47, -24, -53,
    -33, -57, -37, -62, -41, -66, -50, -65, -55, -70, -56, -75, -50, -74, -41, -71, -30, -70, -18, -77, -12,
    -81, -5, -79, 1,
  ],
  // Australia & New Zealand
  [
    113, -22, 122, -18, 128, -14, 132, -12, 136, -13, 139, -18, 142, -11, 147, -18, 153, -25, 151, -31, 149,
    -37, 143, -39, 136, -35, 130, -32, 125, -33, 117, -35, 114, -30,
  ],
  [144, -40, 149, -41, 147, -44, 145, -43],
  [173, -34, 179, -38, 174, -42, 166, -47, 167, -44, 174, -40],
]
function onLand(x: number, y: number) {
  if (y < -71 + 4 * Math.sin(x * 0.1)) return true
  if (x > 47 && x < 53 && y > 37 && y < 46) return false
  return landmasses.some((ring) => {
    let inside = false
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const yi = ring[i + 1],
        yj = ring[j + 1]
      if (yi > y !== yj > y && x < ring[i] + ((ring[j] - ring[i]) * (y - yi)) / (yj - yi)) inside = !inside
    }
    return inside
  })
}

export default function OrbitalTelemetryGlobe(props: OrbitalTelemetryGlobeProps = {}) {
  const container = useRef<HTMLDivElement>(null)
  const tooltip = useRef<HTMLDivElement>(null)
  const input = useRef(props)
  const refresh = useRef<() => void>(() => {})
  useLayoutEffect(() => {
    input.current = props
    refresh.current()
  })

  useLayoutEffect(() => {
    const host = container.current!
    const tip = tooltip.current!
    const canvas = document.createElement('canvas')
    const options = { alpha: true, antialias: true, preserveDrawingBuffer: true }
    const context = canvas.getContext('webgl2', options) as WebGL2RenderingContext | null
    if (!context) {
      const note = document.createElement('div')
      note.setAttribute('role', 'status')
      Object.assign(note.style, {
        height: '100%',
        display: 'grid',
        placeItems: 'center',
        textAlign: 'center',
        padding: '0 16px',
        color: props.theme === 'dark' ? '#c7e0ff' : '#2a4271',
      })
      host.prepend(note)
      refresh.current = () => {
        note.textContent =
          input.current.lang === 'en'
            ? 'WebGL2 is unavailable. Enable graphics acceleration to use this instrument.'
            : 'WebGL2 不可用，请启用图形加速后重试。'
        note.style.color = input.current.theme === 'dark' ? '#c7e0ff' : '#2a4271'
      }
      refresh.current()
      input.current.onReady?.()
      return () => {
        refresh.current = () => {}
        note.remove()
      }
    }
    const renderer = new THREE.WebGLRenderer({ canvas, context, ...options })
    Object.assign(canvas.style, {
      display: 'block',
      width: '100%',
      height: '100%',
      cursor: 'grab',
      touchAction: 'pan-y',
    })
    host.prepend(canvas)
    const scene = new THREE.Scene()
    const rig = new THREE.Group()
    scene.add(rig)
    const camera = new THREE.PerspectiveCamera(30, 1, 0.025, 70)
    const tau = Math.PI * 2
    const clamp = THREE.MathUtils.clamp
    const V = THREE.Vector3
    const time = { value: 0 }
    const dark = { value: 0 }
    const scale = { value: 1 }
    const blend = new Set<THREE.Material>()
    function shade(vertexShader: string, fragmentShader: string, extra: Record<string, THREE.IUniform> = {}) {
      const material = new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        uniforms: { time, dark, scale, ...extra },
        vertexShader,
        fragmentShader,
      })
      material.forceSinglePass = true
      blend.add(material)
      return material
    }
    // Point diameters are in world units, scaled by focal length for correct perspective.
    function points(parent: THREE.Object3D, count: number, fragmentShader: string, order: number) {
      const geo = new THREE.BufferGeometry()
      const xyz = new THREE.BufferAttribute(new Float32Array(count * 3), 3)
      const tint = new THREE.BufferAttribute(new Float32Array(count * 3), 3)
      const diameter = new THREE.BufferAttribute(new Float32Array(count), 1)
      geo.setAttribute('position', xyz)
      geo.setAttribute('tint', tint)
      geo.setAttribute('diameter', diameter)
      const cloud = new THREE.Points(
        geo,
        shade(
          \`
        uniform float scale;
        attribute float diameter;
        attribute vec3 tint;
        varying vec3 ink;
        void main(){
          ink=tint;
          if(diameter<=0.){gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; return;}
          vec4 mv=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp(diameter*scale/max(.01,-mv.z),1.,300.);
        }
      \`,
          'uniform float dark; varying vec3 ink;\\n' + fragmentShader,
        ),
      )
      cloud.frustumCulled = false
      cloud.renderOrder = order
      parent.add(cloud)
      return {
        cloud,
        xyz,
        tint,
        diameter,
        update() {
          xyz.needsUpdate = tint.needsUpdate = diameter.needsUpdate = true
        },
      }
    }
    const jewel = \`
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float r=length(p);
        if(r>1.)discard;
        float d=clamp(3.7*r,0.,1.);
        float surface=1.-smoothstep(.23,.285,r);
        float glint=exp(-260.*dot(p+vec2(.075,.09),p+vec2(.075,.09)));
        float halo=exp(-5.*r*r)*(.32+.34*dark);
        vec3 color=ink*(1.07-.44*d+.57*dark-.64*p.y)+vec3(.14,.17,.23)*(1.-d)+glint;
        color+=.62*smoothstep(.76,.98,d)*surface;
        gl_FragColor=vec4(mix(ink,color,surface),max(surface,halo));
      }
    \`
    // Projection is shared by DOM callouts and picking, independent of device pixel ratio.
    let width = 1,
      height = 1,
      dpr = 0
    let px = -1000,
      py = -1000,
      drag = false,
      velocityX = 0,
      velocityY = 0
    let action = props.action ?? 0
    const projection = new V()
    function project(v: THREE.Vector3) {
      projection.copy(v).project(camera)
      return { x: ((projection.x + 1) * width) / 2, y: ((1 - projection.y) * height) / 2, z: projection.z }
    }
    let picked = -1,
      pressed = -1,
      pointer = -1
    let candidates: THREE.Vector3[] = []
    // Resolve the press against the projected frame. Hover state is cleared
    // during a drag, and touch pointers can press before the first hover.
    function pick() {
      let distance = 18,
        winner = -1
      for (let i = 0; i < candidates.length; i++) {
        const { x, y, z } = project(candidates[i])
        const d = Math.hypot(px - x, py - y)
        if (Math.abs(z) < 1 && d < distance) {
          distance = d
          winner = i
        }
      }
      return winner
    }
    function focus(positions: THREE.Vector3[], label: (i: number) => string) {
      candidates = positions
      picked = !drag && px >= 0 && (input.current.runState ?? 'active') === 'active' ? pick() : -1
      canvas.style.cursor = drag ? 'grabbing' : picked >= 0 ? 'pointer' : 'grab'
      tip.hidden = picked < 0
      if (picked < 0) return
      const { x, y } = project(candidates[picked])
      const text = label(picked)
      if (tip.textContent !== text) tip.textContent = text
      const w = tip.offsetWidth,
        h = tip.offsetHeight
      let left = clamp(x + w + 20 > width ? x - w - 13 : x + 13, 5, Math.max(5, width - w - 5))
      let top = clamp(y - h - 7 < 5 ? y + 11 : y - h - 7, 5, Math.max(5, height - h - 5))
      tip.style.transform = 'translate(' + left + 'px,' + top + 'px)'
    }
    function rotate(x: number, y: number) {
      rig.rotateOnWorldAxis(new V(0, 1, 0), x)
      rig.rotateOnWorldAxis(new V(1, 0, 0), y)
    }
    let travel = 0
    function move(e: PointerEvent) {
      if (input.current.runState === 'paused' || (drag && pointer !== e.pointerId)) return
      const rect = canvas.getBoundingClientRect()
      const x = e.clientX - rect.left,
        y = e.clientY - rect.top
      if (drag) {
        const dx = x - px,
          dy = y - py
        travel += Math.hypot(dx, dy)
        const ratio = 4 / Math.min(width, height)
        rotate(dx * ratio, dy * ratio)
        velocityX = clamp(dx * ratio * 46, -6, 6)
        velocityY = clamp(dy * ratio * 46, -6, 6)
      }
      px = x
      py = y
    }
    function down(e: PointerEvent) {
      if (drag || e.button !== 0 || input.current.runState === 'paused') return
      move(e)
      pointer = e.pointerId
      pressed = pick()
      drag = true
      travel = velocityX = velocityY = 0
      canvas.setPointerCapture(e.pointerId)
    }
    function up(e: PointerEvent) {
      if (pointer !== e.pointerId) return
      if (
        drag &&
        e.type === 'pointerup' &&
        travel < 5 &&
        Math.hypot(
          e.clientX - canvas.getBoundingClientRect().left - px,
          e.clientY - canvas.getBoundingClientRect().top - py,
        ) < 5 &&
        input.current.runState !== 'paused'
      )
        fire(pressed)
      drag = false
      pointer = pressed = -1
    }
    function leave() {
      px = py = -1000
      tip.hidden = true
    }
    const events = {
      pointermove: move,
      pointerdown: down,
      pointerup: up,
      pointercancel: up,
      lostpointercapture: up,
      pointerleave: leave,
    }
    for (const [key, fn] of Object.entries(events)) canvas.addEventListener(key, fn as EventListener)
    const ink = (hex: string) => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace)
    const data = props.data?.length ? props.data : defaults
    const radius = 1.83
    const samples = 4608
    const surface = new THREE.Group()
    rig.add(surface)
    rig.rotation.set(0.53, -0.49, -0.13, 'ZXY')
    const land = { value: ink('#1855d8') },
      grid = { value: 1 }
    const source = { value: new V() },
      pulse = { value: 10 }
    // Bake the same coastlines used for the discrete samples onto a faint
    // continuous plate. Canvas coverage preserves islands smaller than one dot.
    const plate = document.createElement('canvas')
    plate.width = 1024
    plate.height = 512
    const pen = plate.getContext('2d')!
    pen.setTransform(plate.width / 360, 0, 0, -plate.height / 180, plate.width / 2, plate.height / 2)
    pen.fillStyle = 'white'
    for (const ring of landmasses) {
      pen.beginPath()
      for (let i = 0; i < ring.length; i += 2) pen.lineTo(ring[i], ring[i + 1])
      pen.closePath()
      pen.fill('evenodd')
    }
    pen.beginPath()
    pen.moveTo(-180, -90)
    for (let lon = -180; lon <= 180; lon++) pen.lineTo(lon, -71 + 4 * Math.sin(lon * 0.1))
    pen.lineTo(180, -90)
    pen.fill()
    pen.clearRect(47, 37, 6, 9)
    const coastline = new THREE.CanvasTexture(plate)
    coastline.wrapS = THREE.RepeatWrapping
    // A depth-writing transparent sphere hides far-side samples and trajectories.
    const ocean = shade(
      \`
      varying vec3 normalEye,axis,eye;
      void main(){
        vec4 pos=modelViewMatrix*vec4(position,1.);
        eye=normalize(-pos.xyz);
        normalEye=normalMatrix*normal;
        axis=normal;
        gl_Position=projectionMatrix*pos;
      }
    \`,
      \`
      varying vec3 normalEye,axis,eye;
      uniform float dark,grid,pulse;
      uniform sampler2D coastline;
      uniform vec3 source,land;
      void main(){
        vec3 n=normalize(normalEye);
        float rim=pow(1.-clamp(dot(n,normalize(eye)),0.,1.),2.);
        float light=.5+.5*dot(n,normalize(vec3(-.45,.86,.37)));
        vec3 p=normalize(axis);
        vec2 degrees=vec2(atan(p.x,p.z),asin(clamp(p.y,-1.,1.)));
        vec2 coord=degrees*2.86479;
        float mask=texture2D(coastline,degrees*vec2(.15915494,.31830989)+.5).a;
        vec2 lines=abs(fract(coord+.5)-.5)/max(fwidth(coord),vec2(.0001));
        float meridian=grid*(1.-smoothstep(.1,.83,min(lines.x,lines.y)));
        vec3 refracted=mix(land,vec3(.07,.85,1.),light);
        vec3 base=mix(vec3(.85,.95,1.),vec3(.01,.065,.18),dark);
        vec3 tint=mix(base,refracted,.105*(1.-light)+.16*meridian+.68*rim);
        tint=mix(tint,mix(land,vec3(.06,.68,.92),light*.42),mask*mix(.24,.35,dark));
        float angle=acos(clamp(dot(p,source),-1.,1.));
        float band=angle-pulse;
        tint+=vec3(1.,.18,.39)*(.76*exp(-140.*band*band));
        gl_FragColor=vec4(tint,.7+.26*rim);
      }
    \`,
      { grid, source, pulse, land, coastline: { value: coastline } },
    )
    ocean.side = THREE.FrontSide
    ocean.depthWrite = true
    blend.delete(ocean)
    const sea = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.989, 80, 52), ocean)
    sea.renderOrder = -5
    surface.add(sea)

    const goldenAngle = Math.PI * (3 - Math.sqrt(5))
    const xyz = new Float32Array(samples * 3),
      isLand = new Float32Array(samples)
    for (let i = 0; i < samples; i++) {
      const y = 1 - (2 * (i + 0.5)) / samples,
        horizontal = Math.sqrt(1 - y * y)
      const lon = ((goldenAngle * i) % tau) - Math.PI
      xyz[i * 3] = radius * horizontal * Math.sin(lon)
      xyz[i * 3 + 1] = radius * y
      xyz[i * 3 + 2] = radius * horizontal * Math.cos(lon)
      isLand[i] = Number(onLand((lon * 360) / tau, (Math.asin(y) * 360) / tau))
    }
    const dots = new THREE.BufferGeometry()
    dots.setAttribute('position', new THREE.BufferAttribute(xyz, 3))
    dots.setAttribute('solid', new THREE.BufferAttribute(isLand, 1))
    const distribution = shade(
      \`
      attribute float solid;
      uniform float scale;
      varying float continental,shade,front;
      void main(){
        continental=solid;
        vec4 pos=modelViewMatrix*vec4(position,1.);
        vec3 n=normalize(normalMatrix*position);
        shade=clamp(.5+.55*dot(n,normalize(vec3(.65,.8,.2))),0.,1.);
        gl_Position=projectionMatrix*pos;
        front=dot(n,normalize(-pos.xyz));gl_PointSize=max(1.,scale*(.029+.046*solid)*(.46+.54*smoothstep(.0,.67,front))/-pos.z);
      }
    \`,
      \`
      varying float continental,shade,front;
      uniform vec3 land;
      uniform float dark;
      void main(){
        float d=length(gl_PointCoord-.5);
        if(d>.5 || front<-.055)discard;
        vec3 city=mix(land,vec3(.08,.89,.84),shade*shade*.73);
        float a=.21+.79*continental;
        gl_FragColor=vec4(city+dark*vec3(.08,.14,.21),a*(1.-smoothstep(.29,.52,d)));
      }
    \`,
      { land },
    )
    distribution.depthTest = false
    surface.add(new THREE.Points(dots, distribution))

    // Two inclined orbital tracks. Break the outer strip into degree ticks at source.
    const satellites = points(scene, 2, jewel, 7)
    const orbits = [2.35, 2.59].map((r, i) => {
      const group = new THREE.Group()
      group.rotation.set(i === 0 ? 1.12 : 1.32, 0, i === 0 ? -0.42 : 0.58, 'ZXY')
      scene.add(group)
      const vertices: THREE.Vector3[] = []
      function polar(a: number, r: number) {
        return new V(Math.cos(a) * r, Math.sin(a) * r, 0)
      }
      for (let k = 0; k < 240; k++) {
        const a = (tau * k) / 240
        vertices.push(polar(a, r), polar(a + tau / 240, r))
        if (k % 2 === 0) vertices.push(polar(a, r + 0.02), polar(a, r + (k % 10 === 0 ? 0.115 : 0.066)))
      }
      const track = new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(vertices),
        new THREE.LineBasicMaterial({
          color: i === 0 ? 0x306fff : 0x04b5c9,
          transparent: true,
          opacity: 0.62,
        }),
      )
      group.add(track)
      blend.add(track.material)
      return { group, r, polar }
    })

    const palette = ['#ff4f24', '#ec2a83', '#8230fa'].map(ink)
    const sensors = points(surface, data.length, jewel, 6)
    const halos = points(
      surface,
      data.length,
      \`
      void main(){
        float d=length(gl_PointCoord-.5);
        if(d>.5)discard;
        float wave=1.-smoothstep(.006,.045,abs(d-.445));
        float core=1.-smoothstep(.002,.039,abs(d-.25));
        gl_FragColor=vec4(ink,.9*wave+.47*core+.12*exp(-18.*d*d));
      }
    \`,
      5,
    )
    const nodes = data.map((item, i) => {
      const lon = (item.lon * tau) / 360,
        lat = (item.lat * tau) / 360
      const v = new V(Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat))
      const tint = palette[i % 3]
      for (const field of [sensors, halos]) {
        field.xyz.setXYZ(i, v.x * (radius + 0.022), v.y * (radius + 0.022), v.z * (radius + 0.022))
        field.tint.setXYZ(i, tint.r, tint.g, tint.b)
      }
      return v
    })
    const locations = nodes.map(() => new V())
    const segments = 64,
      tail = 24
    // One batched ribbon mesh, two vertices per distance sample. Extrude
    // perpendicular to the projected path for consistent subpixel coverage.
    const paths = new THREE.BufferGeometry()
    const vertices = 2 * (segments + 1) * nodes.length
    const coords = new THREE.BufferAttribute(new Float32Array(vertices * 3), 3)
    const tangent = new THREE.BufferAttribute(new Float32Array(vertices * 3), 3)
    const lanes = new THREE.BufferAttribute(new Float32Array(vertices * 3), 3)
    const hue = new THREE.BufferAttribute(new Float32Array(vertices * 3), 3)
    const indices: number[] = []
    const offsets = nodes.map((_, i) => (i * 0.61803399 + 0.17) % 1)
    for (let i = 0; i < nodes.length; i++)
      for (let j = 0; j <= segments; j++) {
        const index = 2 * (i * (segments + 1) + j)
        const color = palette[i % palette.length]
        for (let side = 0; side < 2; side++) {
          hue.setXYZ(index + side, color.r, color.g, color.b)
          lanes.setXYZ(index + side, j / segments, offsets[i], side * 2 - 1)
        }
        if (j < segments) indices.push(index, index + 1, index + 2, index + 1, index + 2, index + 3)
      }
    paths.setIndex(indices)
    paths.setAttribute('position', coords)
    paths.setAttribute('direction', tangent)
    paths.setAttribute('lane', lanes)
    paths.setAttribute('routeInk', hue)
    const resolution = { value: new THREE.Vector2() }
    const transit = { value: 0 }
    const links = new THREE.Mesh(
      paths,
      shade(
        \`
      attribute vec3 direction,lane,routeInk;
      varying vec3 along,ink;
      uniform vec2 resolution;
      void main(){
        vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
        vec4 v=projectionMatrix*modelViewMatrix*vec4(direction,0.);
        vec2 tangent=(v.xy*p.w-p.xy*v.w)*resolution;
        vec2 normal=vec2(-tangent.y,tangent.x)/max(.00001,length(tangent));
        p.xy+=lane.z*normal*(2.95+resolution.y*.004)*p.w/resolution;
        along=lane;
        ink=routeInk;
        gl_Position=p;
      }
    \`,
        \`
      uniform float dark,transit;
      varying vec3 along,ink;
      void main(){
        float head=fract(transit+along.y);
        float d=head-along.x;
        float activeTrail=smoothstep(-.005,.006,d)*(1.-smoothstep(.05,.65,d));
        float core=1.-smoothstep(.14,.49,abs(along.z));
        float halo=.29*exp(-3.*along.z*along.z);
        float light=exp(-2600.*d*d);
        float a=core*(.095+.83*activeTrail)+(activeTrail+light)*halo;
        gl_FragColor=vec4(mix(ink,vec3(1.),light*.45*dark),min(1.,a));
      }
    \`,
        { resolution, transit },
      ),
    )
    links.renderOrder = 2
    surface.add(links)
    const traffic = points(surface, nodes.length * tail, jewel, 4)
    let altitude = -1
    // Subdivide in the great-circle plane, then fit the two Bézier halves through
    // their exact quarter points. This handles routes approaching antipodal length.
    function route(a: THREE.Vector3, b: THREE.Vector3, lift: number) {
      const angle = a.angleTo(b)
      const normal = new V().crossVectors(a, b)
      if (normal.lengthSq() < 1e-10)
        normal.crossVectors(a, Math.abs(a.y) < 0.9 ? new V(0, 1, 0) : new V(1, 0, 0))
      normal.normalize()
      function sample(u: number) {
        return a
          .clone()
          .applyAxisAngle(normal, angle * u)
          .multiplyScalar(radius + 0.025 + lift * Math.sin(Math.PI * u) * Math.sin(angle * 0.5))
      }
      function span(t: number) {
        const start = sample(t),
          end = sample(t + 0.5)
        const midpoint = sample(t + 0.25)
          .multiplyScalar(2)
          .addScaledVector(start, -0.5)
          .addScaledVector(end, -0.5)
        return new THREE.QuadraticBezierCurve3(start, midpoint, end)
      }
      const first = span(0),
        second = span(0.5)
      return (u: number, out: THREE.Vector3) =>
        u < 0.5 ? first.getPoint(u * 2, out) : second.getPoint(u * 2 - 1, out)
    }
    let routes: ReturnType<typeof route>[] = []
    const cursor = new V()
    function rebuild(lift: number) {
      altitude = lift
      routes = nodes.map((v, i) => route(v, nodes[(i + 1) % nodes.length], lift))
      const ahead = new V(),
        behind = new V()
      routes.forEach((path, i) => {
        for (let j = 0; j <= segments; j++) {
          const index = 2 * (i * (segments + 1) + j)
          path(j / segments, cursor)
          path(Math.max(0, j - 1) / segments, behind)
          path(Math.min(segments, j + 1) / segments, ahead)
            .sub(behind)
            .normalize()
          for (let k = index; k <= index + 1; k++) {
            coords.setXYZ(k, cursor.x, cursor.y, cursor.z)
            tangent.setXYZ(k, ahead.x, ahead.y, ahead.z)
          }
        }
      })
      coords.needsUpdate = tangent.needsUpdate = true
      paths.computeBoundingSphere()
    }
    let issued = -100,
      clock = 0
    function fire(index: number) {
      source.value.copy(nodes[index < 0 ? 0 : index])
      issued = time.value
    }
    let style = ''
    function draw(p: OrbitalTelemetryGlobeProps, dt: number) {
      const t = time.value
      if (style !== (p.landColor ?? '#1855d8')) {
        style = p.landColor ?? '#1855d8'
        land.value = ink(style)
      }
      pulse.value = (t - issued) * 1.8
      camera.position.z = 11.8
      // Keep the highest projected routes within the viewport at every tilt.
      const verticalRadius = 2.25 + 0.35 * (p.altitude ?? 0.65)
      camera.fov =
        (2 *
          Math.atan(
            verticalRadius / (camera.position.z * Math.min((camera.aspect * verticalRadius) / 2.78, 1)),
          ) *
          180) /
        Math.PI
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      scale.value = (dpr * height * camera.projectionMatrix.elements[5]) / 2
      grid.value = p.graticule === false ? 0 : 1
      if (!drag) surface.rotateY(-(p.spin ?? 0.088) * dt)
      rig.updateMatrixWorld(true)
      orbits.forEach(({ group, r, polar }, i) => {
        const a = t * (i === 0 ? 0.35 : -0.28) + i * 2.9
        const v = polar(a, r).applyQuaternion(group.quaternion)
        satellites.xyz.setXYZ(i, v.x, v.y, v.z)
        satellites.diameter.setX(i, 0.51)
        satellites.tint.setXYZ(i, 0.12, 0.56 + 0.24 * i, 1)
      })
      satellites.update()
      if (altitude !== (p.altitude ?? 0.65)) rebuild(p.altitude ?? 0.65)
      clock = (clock + dt * (p.packetSpeed ?? 0.35)) % 1
      transit.value = clock
      resolution.value.set(width, height)
      nodes.forEach((v, i) => {
        const pos = locations[i]
        pos.copy(v).multiplyScalar(radius).applyMatrix4(surface.matrixWorld)
        if (pos.z < (radius * radius) / camera.position.z) pos.set(1e4, 1e4, 1e4)
        const beat = (1 + Math.sin(3.8 * t + i)) * 0.5
        const distance = source.value.angleTo(v) - pulse.value
        const burst = 12 * Math.exp(-9 * distance * distance)
        sensors.diameter.setX(
          i,
          (0.28 + data[i].load * 0.0019 + 0.08 * beat) * (picked === i ? 1.5 : 1) + burst * 0.015,
        )
        halos.diameter.setX(i, 0.225 + 0.21 * ((t * 0.63 + offsets[i]) % 1) + 0.043 * burst)
        const hue = palette[i % 3]
        for (let k = 0; k < tail; k++) {
          const position = ((offsets[i] + clock) % 1) - k * 0.0034
          routes[i](Math.max(0, position), cursor)
          const j = i * tail + k
          traffic.xyz.setXYZ(j, cursor.x, cursor.y, cursor.z)
          traffic.tint.setXYZ(j, hue.r, hue.g, hue.b)
          traffic.diameter.setX(j, position < 0 ? 0 : k === 0 ? 0.31 : 0.132 * (1 - k / tail))
        }
      })
      traffic.update()
      sensors.update()
      halos.update()
      focus(locations, (i) => data[i].city + ' · ' + data[i].load + '%')
    }
    let contextLost = false,
      ready = false
    let previousState = props.runState
    let last = 0,
      sampled = 0,
      frames = 0,
      raf = 0
    function tick(now: number, force = false) {
      raf = 0
      if (contextLost) return
      const p = input.current
      const idle = p.runState === 'ambient',
        paused = p.runState === 'paused'
      if (!paused) raf = requestAnimationFrame(tick)
      const interval = idle ? 1000 / 30 : 0
      if (!force && interval && now - last < interval - 0.8) return
      const dt = paused || !last ? 0 : clamp((now - last) * 0.001, 0, 0.07) * (p.timeScale ?? 1)
      last = now
      time.value += dt
      const ratio = Math.min(window.devicePixelRatio, Math.max(0.5, p.maxDpr ?? 2), idle ? 1.25 : 2)
      if (dpr !== ratio || width !== host.clientWidth || height !== host.clientHeight) {
        width = Math.max(1, host.clientWidth)
        height = Math.max(1, host.clientHeight)
        dpr = ratio
        renderer.setPixelRatio(dpr)
        renderer.setSize(width, height, false)
        camera.aspect = width / height
      }
      dark.value = p.theme === 'dark' ? 1 : 0
      const mode = dark.value ? THREE.AdditiveBlending : THREE.NormalBlending
      for (const material of blend) material.blending = mode
      if (!drag) {
        rotate(velocityX * dt, velocityY * dt)
        velocityX *= Math.exp(-4.3 * dt)
        velocityY *= Math.exp(-4.3 * dt)
      }
      draw(p, dt)
      if (action !== (p.action ?? 0)) {
        action = p.action ?? 0
        fire(-1)
      }
      renderer.render(scene, camera)
      if (!ready && !renderer.getContext().isContextLost()) {
        ready = true
        p.onReady?.()
      }
      if (paused) return
      if (!sampled) sampled = now
      else frames++
      if (now - sampled >= 500) {
        p.onTelemetry?.({ fps: Math.round((frames * 1000) / (now - sampled)), metric: '4.6k PTS' })
        frames = 0
        sampled = now
      }
    }
    function resize() {
      cancelAnimationFrame(raf)
      last = 0
      tick(performance.now(), true)
    }
    refresh.current = () => {
      if (previousState !== input.current.runState) {
        if (previousState === 'paused' || input.current.runState === 'paused') {
          sampled = frames = 0
        }
        if (input.current.runState === 'paused') {
          if (pointer >= 0 && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer)
          drag = false
          pointer = pressed = -1
          leave()
        }
        previousState = input.current.runState
      }
      if (input.current.runState === 'paused' || !raf) resize()
    }
    // Three restores its GPU state first. Resume with a zero time step, even
    // for paused canvases that would otherwise remain blank until the next input.
    function lost(event: Event) {
      event.preventDefault()
      contextLost = true
      cancelAnimationFrame(raf)
      raf = sampled = frames = 0
      leave()
    }
    function restored() {
      contextLost = false
      dpr = 0
      resize()
    }
    canvas.addEventListener('webglcontextlost', lost)
    canvas.addEventListener('webglcontextrestored', restored)
    const observer = new ResizeObserver(resize)
    observer.observe(host)
    resize()
    return () => {
      refresh.current = () => {}
      observer.disconnect()
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', restored)
      cancelAnimationFrame(raf)
      for (const [key, fn] of Object.entries(events)) canvas.removeEventListener(key, fn as EventListener)

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
          obj.geometry.dispose()
          const materials = Array.isArray(obj.material) ? obj.material : [obj.material]
          materials.forEach((m) => m.dispose())
        }
      })
      coastline.dispose()
      renderer.dispose()
      context.getExtension('WEBGL_lose_context')?.loseContext()
      canvas.remove()
    }
  }, [props.data])
  return (
    <div
      ref={container}
      style={{
        background:
          props.theme === 'dark' ? 'var(--optic-surface, #0c1424)' : 'var(--optic-surface, #f6faff)',
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
      }}
    >
      <div
        ref={tooltip}
        data-ov-label=""
        hidden
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          zIndex: 3,
          pointerEvents: 'none',
          background: props.theme === 'dark' ? '#111e34ed' : '#ffffffee',
          color: props.theme === 'dark' ? '#ecfaff' : '#102952',
          padding: '6px 10px',
          borderRadius: 8,
          boxShadow: '0 3px 16px rgba(20,67,150,.2)',
          font: '600 12px/1.4 system-ui',
          maxWidth: '94%',
          boxSizing: 'border-box',
          whiteSpace: 'nowrap',
          textOverflow: 'ellipsis',
          overflow: 'hidden',
          backdropFilter: 'blur(12px)',
          border: '1px solid #99b8e440',
        }}
      />
    </div>
  )
}
`;export{n as default};
