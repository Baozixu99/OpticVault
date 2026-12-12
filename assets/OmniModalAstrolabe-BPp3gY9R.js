const n=`'use client'
import { useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'

export type ModalityEvent = {
  label: string
  track: 'audio' | 'video' | 'spatial' | 'text' | 'agent'
  strength: number
}
export type OmniModalAstrolabeProps = {
  theme?: 'light' | 'dark'
  runState?: 'active' | 'ambient' | 'paused'
  lang?: 'zh' | 'en'
  timeScale?: number
  maxDpr?: number
  onReady?: () => void
  onTelemetry?: (stats: { fps: number; metric: string }) => void
  data?: ModalityEvent[]
  action?: number
  zoom?: number
  onZoomChange?: (level: number) => void
  spin?: number
  amplitude?: number
  facets?: number
  coreColor?: string
}
const defaults: ModalityEvent[] = [
  { label: 'Vox 01', track: 'audio', strength: 0.9 },
  { label: 'Frame 02', track: 'video', strength: 0.91 },
  { label: 'Pose 03', track: 'spatial', strength: 0.84 },
  { label: 'Token 04', track: 'text', strength: 0.82 },
  { label: 'Agent 05', track: 'agent', strength: 0.97 },
  { label: 'Wave 06', track: 'audio', strength: 0.56 },
  { label: 'Frame 07', track: 'video', strength: 0.7 },
  { label: 'Map 08', track: 'spatial', strength: 0.54 },
  { label: 'OCR 09', track: 'text', strength: 0.65 },
  { label: 'Agent 10', track: 'agent', strength: 0.72 },
]

export default function OmniModalAstrolabe(props: OmniModalAstrolabeProps = {}) {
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
    let target = props.zoom ?? 1,
      level = target,
      lastZoom = target,
      lastWheel = -Infinity
    function wheel(e: WheelEvent) {
      if (!(e.ctrlKey || e.metaKey) || e.deltaY === 0) return
      e.preventDefault()
      if (e.timeStamp - lastWheel < 180 || input.current.runState === 'paused') return
      lastWheel = e.timeStamp
      target = clamp(target - Math.sign(e.deltaY), 1, 3)
      input.current.onZoomChange?.(target)
    }
    canvas.addEventListener('wheel', wheel, { passive: false })
    const ink = (hex: string) => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace)
    const tones = [
      '#00aca4',
      '#175cff',
      '#7938ef',
      '#029bdc',
      '#fa6324',
      '#e23386',
      '#4354e5',
      '#00bd78',
    ].map(ink)
    const luminous = [
      '#13e5c3',
      '#4293ff',
      '#af68ff',
      '#2ccafa',
      '#ff7927',
      '#fa4293',
      '#808aff',
      '#36ef8a',
    ].map(ink)
    // A polar strip per modality. Analytic coverage keeps divisions sharp at every tilt.
    const wave = { value: 1 },
      orbitOpacity = { value: 1 }
    function orbit(parent: THREE.Object3D, index: number, radius: number) {
      const geometry = new THREE.PlaneGeometry(tau, 0.48, 384, 1)
      const material = shade(
        \`
        uniform float time,kind,radius,wave;
        varying vec2 polar;
        void main() {
          float a=position.x;
          float r=radius+position.y;
          float h=kind<.5?wave*.12*sin(32.*a-4.*time)*(.55+.45*sin(7.*a+time)):0.;
          polar=vec2(a,position.y);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(cos(a)*r,sin(a)*r,h,1.);
        }
      \`,
        \`
        uniform float time,kind,dark,wave,orbitOpacity;
        uniform vec3 hue;
        varying vec2 polar;
        float stroke(float d,float size) {
          float w=max(fwidth(d)*.65,.0001);
          return 1.-smoothstep(size-w,size+w,abs(d));
        }
        void main() {
          float a=polar.x, r=polar.y, u=a/6.2831853;
          float energy=.52+.48*cos(4.*a-time*1.7);
          float beam=pow(energy,18.);
          float alpha=stroke(r,.0075)*(.63+.36*beam);
          vec3 col=hue;
          if(kind<.5) {
            float y=wave*.132*sin(36.*a-time*5.)*(.52+.48*cos(6.*a+2.*time));
            alpha=alpha*.55+stroke(r-y,.010)+stroke(r+y*.68,.006)*.55;
            alpha+=.14*step(abs(r),abs(y));
          }else if(kind<1.5){
            float seam=abs(r)-.061;
            float x=abs(fract(u*108.)-.5);
            alpha=.86*stroke(seam,.008)+step(x,.09)*step(seam,0.)*.78;
            alpha+=(.09+.55*beam)*step(seam,0.);
          }else if(kind<2.5){
            float ticks=abs(fract(u*144.+.5)-.5);
            float len=abs(fract(u*12.+.5)-.5)<.035?.112:.058;
            alpha+=step(ticks,.083)*step(abs(r),len)*.75+.45*stroke(r+.035,.005);
          }else if(kind<3.5){
            float d=length(vec2((fract(128.*u-.7*time)-.5)*.119,r));
            alpha=alpha*.29+stroke(d,.018+.016*beam);
            alpha+=.7*stroke(length(vec2((fract(99.*u+.28*time)-.5)*.162,r+.067)),.012);
          }else{
            col=mix(hue,vec3(1.,.09,.41),smoothstep(-.7,.7,cos(3.*a)));
            float gate=step(.048,fract(u*7.+.44));
            float len=abs(fract(44.*u+.5)-.5)<.09?.129:.068;
            float tick=step(abs(fract(u*220.+.5)-.5),.105);
            alpha=alpha*.66+step(abs(r+.068),.017)*gate+.82*tick*step(0.,r)*step(r,len);
            alpha+=.43*stroke(r+.11,.005);
          }
          alpha+=exp(-r*r*116.)*(.05+.17*beam+.12*dark);
          gl_FragColor=vec4(col*(1.+.5*beam),orbitOpacity*min(1.,alpha));
        }
      \`,
        {
          radius: { value: radius },
          kind: { value: index },
          hue: { value: tones[index] },
          wave,
          orbitOpacity,
        },
      )
      const mesh = new THREE.Mesh(geometry, material)
      mesh.frustumCulled = false
      parent.add(mesh)
      return mesh
    }
    // Facets sample a procedural studio. Refracted rays and reflected window lights
    // are evaluated separately on each face so the volume remains visible in motion.
    const core = new THREE.Group()
    rig.add(core)
    const focusColor = { value: ink('#346bff') },
      density = { value: 0.67 }
    const glass = shade(
      \`
      varying vec3 p,n;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        p=v.xyz; n=normalMatrix*normal;
        gl_Position=projectionMatrix*v;
      }
    \`,
      \`
      varying vec3 p,n;
      uniform vec3 tint;
      uniform float density,dark;
      void main(){
        vec3 v=normalize(p), N=faceforward(normalize(n),v,n);
        vec3 reflected=reflect(v,N), beam=refract(v,N,.682);
        float f=pow(1.-max(0.,dot(-v,N)),2.);
        float windowLight=pow(max(0.,dot(reflected,normalize(vec3(-.5,1.,.45)))),5.);
        float band=.5+.5*sin(7.2*beam.y-3.*beam.x+N.z*2.8);
        float sky=.5+.5*N.y;
        vec3 bounce=mix(vec3(.54,.18,1.),vec3(.09,.86,1.),sky);
        vec3 c=mix(tint,bounce,.76*band);
        c=mix(c,vec3(.88,.99,1.),min(.9,.63*sky*band+windowLight));
        float caustic=pow(.5+.5*cos(13.*beam.y-8.*beam.x+N.x),18.);
        c+=vec3(.24,.52,.8)*caustic*sky;
        c=mix(c,vec3(.015,.06,.35),f*(1.-dark));
        c+=dark*f*tint+vec3(.08,.085,.17)*sin(beam.x*34.+beam.y*19.);
        gl_FragColor=vec4(c,density*(.43+.45*f+.28*windowLight)*mix(1.,.58,dark));
      }
    \`,
      { tint: focusColor, density },
    )
    glass.forceSinglePass = false
    const solid = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1), glass)
    solid.renderOrder = 3
    core.add(solid)
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(solid.geometry),
      new THREE.LineBasicMaterial({ color: 0xf2ffff, transparent: true, depthWrite: false }),
    )
    edges.renderOrder = 4
    core.add(edges)
    blend.add(edges.material)
    const radiance = new THREE.Mesh(
      new THREE.PlaneGeometry(6, 6),
      shade(
        \`
      varying vec2 uvPos;
      void main(){uvPos=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    \`,
        \`
      varying vec2 uvPos;
      uniform vec3 tint;
      uniform float dark, density;
      void main(){
        float d=length(uvPos);
        vec3 c=mix(tint,vec3(.12,.83,1.),.5+uvPos.y);
        gl_FragColor=vec4(c,density*(.5+.27*dark)*exp(-32.*d*d));
      }
    \`,
        { tint: focusColor, density },
      ),
    )
    radiance.renderOrder = -2
    scene.add(radiance)
    let coreStyle = ''
    function updateCore(style: string, opacity: number) {
      if (coreStyle !== style) {
        coreStyle = style
        focusColor.value = ink(style)
      }
      density.value = opacity
      edges.material.opacity = Math.min(1, opacity * (dark.value ? 0.7 : 1.35))
      solid.visible = edges.visible = opacity > 0.004
    }
    // The moving endpoint is sampled every frame, including during inertial drags.
    const trail = points(scene, 96, jewel, 8)
    const ripples = Array.from({ length: 3 }, (_, i) => {
      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.96, 1, 96),
        new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }),
      )
      halo.renderOrder = 9 + i
      scene.add(halo)
      blend.add(halo.material)
      return halo
    })
    const ray = new THREE.QuadraticBezierCurve3()
    const waypoint = new V()
    function flash(
      origin: THREE.Vector3,
      destination: THREE.Vector3,
      color: THREE.Color,
      age: number,
      bend: number,
    ) {
      const progress = age / 0.97
      trail.cloud.visible = progress >= 0 && progress < 1.84
      if (trail.cloud.visible) {
        ray.v0.copy(origin)
        ray.v1.lerpVectors(origin, destination, 0.5)
        ray.v1.y += bend
        ray.v1.z += bend * 0.45
        ray.v2.copy(destination)
        for (let i = 0; i < 96; i++) {
          const fraction = i / 96
          const t = progress - 0.82 * fraction
          ray.getPoint(clamp(t, 0, 1), waypoint)
          const wobble = 0.045 * fraction * Math.sin(Math.PI * clamp(t, 0, 1))
          trail.xyz.setXYZ(
            i,
            waypoint.x + Math.sin(i * 21 + age * 9) * wobble,
            waypoint.y + Math.cos(i * 14 + age * 11) * wobble,
            waypoint.z,
          )
          trail.diameter.setX(i, t < 0 || t > 1 ? 0 : i === 0 ? 0.49 : 0.205 * (1 - fraction))
          trail.tint.setXYZ(i, color.r, color.g, color.b)
        }
        trail.update()
      }
      ripples.forEach((halo, index) => {
        const life = (age - 0.97 - index * 0.18) / 0.96
        halo.visible = life > 0 && life < 1
        if (halo.visible) {
          halo.position.copy(destination)
          halo.material.color.copy(color).convertSRGBToLinear()
          halo.material.opacity = 0.94 * (1 - life)
          halo.scale.setScalar(0.095 + 0.68 * Math.sqrt(life))
          halo.rotation.set(index * 0.46, -index * 0.36, 0)
        }
      })
    }
    function lens(p: { zoom?: number }, dt: number) {
      if (lastZoom !== (p.zoom ?? 1)) target = lastZoom = p.zoom ?? 1
      level +=
        (clamp(target, 1, 3) - level) * (input.current.runState === 'paused' ? 1 : 1 - Math.exp(-6 * dt))
      const close = THREE.MathUtils.smoothstep(level, 2, 3)
      const half = 3.17 - 1.49 * Math.min(1, level - 1) - 0.79 * close
      camera.position.z = 14.1 - 7.85 * Math.min(1, level - 1) - 5.18 * close
      camera.fov = (2 * Math.atan(half / (camera.position.z * Math.min(camera.aspect, 1))) * 180) / Math.PI
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      scale.value = (dpr * height * camera.projectionMatrix.elements[5]) / 2
      return close
    }
    const data = props.data?.length ? props.data : defaults
    const radii = [1.51, 1.89, 2.21, 2.51, 2.93]
    const speeds = [0.19, -0.12, 0.14, 0.115, -0.08]
    const rings = radii.map((r, i) => {
      const mount = new THREE.Group()
      mount.rotation.set([0.58, 0.74, 1.17, 0.94, 0.79][i], 0, [-0.57, 1.16, -0.97, -0.43, 0.37][i], 'ZXY')
      rig.add(mount)
      orbit(mount, i, r)
      return mount
    })
    const bodies = data.map((event, i) => {
      const track = Math.max(0, ['audio', 'video', 'spatial', 'text', 'agent'].indexOf(event.track))
      const local = new V()
      const world = new V()
      const phase = i * 2.002 + [0.78, 1.04, 0.51, -0.48, 0.62][track]
      return { track, local, world, phase }
    })
    const positions = bodies.map((b) => b.world)
    const tracks = ['audio', 'video', 'spatial', 'text', 'agent']
    const names = ['音频语音', '视频理解', '空间具身', '图文理解', '智能体']
    const readings = tracks.map((track) => {
      const active = data.filter((d) => d.track === track)
      const mean = active.reduce((sum, d) => sum + d.strength, 0) / Math.max(1, active.length)
      return { mean, first: data.findIndex((d) => d.track === track) }
    })
    const centers = tracks.map(() => new V())
    const nodes = points(scene, data.length, jewel, 5)
    const satellites = Array.from({ length: 7 }, (_, i) => {
      const octa = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.096)),
        new THREE.LineBasicMaterial({ color: 0x8742ed, transparent: true, opacity: 0.94 }),
      )
      octa.renderOrder = 4
      rings[2].add(octa)
      blend.add(octa.material)
      const a = (i * tau) / 7
      octa.position.set(Math.cos(a) * radii[2], Math.sin(a) * radii[2], 0)
      return octa
    })
    // Each hotspot has its own elliptic swarm and a link into an adjacent domain.
    const clusters = points(core, 5 * 48, jewel, 2)
    const anchors = tones
      .slice(0, 5)
      .map((_, i) => new V(0.48 * Math.cos(2.4 * i), 0.48 * Math.sin(2.4 * i), 0.2 * Math.cos(i * 4)))
    const wires = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([...anchors, anchors[0]]),
      new THREE.LineBasicMaterial({ color: 0x369aff, transparent: true, opacity: 0.6 }),
    )
    core.add(wires)
    blend.add(wires.material)
    for (let i = 0; i < 240; i++) {
      const k = Math.floor(i / 48),
        v = anchors[k],
        tint = tones[k],
        j = i % 48
      const radius = j ? 0.08 + 0.23 * (j / 48) : 0
      clusters.xyz.setXYZ(
        i,
        v.x + radius * Math.cos(j * 2.4),
        v.y + radius * Math.sin(j * 2.4),
        v.z + radius * Math.sin(j * 0.62),
      )
      clusters.tint.setXYZ(i, tint.r, tint.g, tint.b)
      clusters.diameter.setX(i, j ? 0.047 + 0.052 * Math.cos(j) ** 2 : 0.69)
    }
    clusters.update()
    // Parent each moving band of fine particles to its own orbital plane.
    const stars = rings.map((ring, k) => {
      const samples = k < 3 ? 154 : 153
      const field = points(ring, samples, jewel, 1)
      for (let j = 0; j < samples; j++) {
        const i = k + j * 5
        const a = i * 2.399 + 0.5 * Math.sin(i * 1.158)
        const r = radii[k] + 0.035 + 0.24 * Math.sin(i * 82.70431 + i * i * 0.83)
        field.xyz.setXYZ(j, r * Math.cos(a), r * Math.sin(a), 0.064 * Math.sin(i * 21))
        field.tint.setXYZ(j, tones[k].r, tones[k].g, tones[k].b)
        field.diameter.setX(j, 0.037 + 0.054 * Math.sin(i) ** 6)
      }
      field.update()
      return field.cloud
    })
    let internal = false
    let selected = 0,
      triggered = -20
    function fire(index: number) {
      const target = internal && index >= 0 ? readings[index].first : index
      selected = target >= 0 ? target : (selected + 1) % data.length
      triggered = time.value
    }
    const origin = new V()
    function draw(p: OmniModalAstrolabeProps, dt: number) {
      const close = lens(p, dt)
      const t = time.value
      const palette = dark.value ? luminous : tones
      updateCore(p.coreColor ?? '#346bff', (p.facets ?? 0.67) * (1 - close))
      core.rotation.set(0.62 + t * 0.24, 0.27 + t * 0.35, 0.17 + t * 0.07)
      wave.value = p.amplitude ?? 1
      internal = close > 0.54
      orbitOpacity.value = 1 - THREE.MathUtils.smoothstep(close, 0.02, 0.87)
      if (!drag) rig.rotateZ(dt * (p.spin ?? 0.055))
      rings.forEach((group, i) => {
        group.visible = orbitOpacity.value > 0.003
        stars[i].visible = close < 0.35
        group.rotation.y = 0.13 * Math.sin(0.35 * t + i * 2)
        const band = group.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
        band.material.uniforms.hue.value = palette[i]
      })
      satellites.forEach((obj, i) => obj.rotation.set(i + t * 0.7, i * 0.47 + t * 0.65, i * 1.13))
      rig.updateMatrixWorld(true)
      anchors.forEach((anchor, k) => {
        centers[k].copy(anchor).applyMatrix4(core.matrixWorld)
        const pulse = 0.9 + 0.11 * Math.sin(3.6 * t + k)
        const hit = k === bodies[selected].track ? Math.exp(-((t - triggered - 0.97) ** 2) * 60) : 0
        clusters.diameter.setX(
          48 * k,
          ((0.39 + 0.38 * readings[k].mean) * pulse + 0.35 * hit) * (internal && k === picked ? 1.24 : 1),
        )
        const color = palette[k]
        clusters.tint.setXYZ(48 * k, color.r, color.g, color.b)
      })
      clusters.tint.needsUpdate = clusters.diameter.needsUpdate = true
      bodies.forEach(({ track, local, world, phase }, i) => {
        const a = phase + speeds[track] * t
        const z =
          track === 0 ? 0.12 * wave.value * Math.sin(32 * a - 4 * t) * (0.55 + 0.45 * Math.sin(7 * a + t)) : 0
        local.set(radii[track] * Math.cos(a), radii[track] * Math.sin(a), z)
        world.copy(local).applyMatrix4(rings[track].matrixWorld)
        nodes.xyz.setXYZ(i, world.x, world.y, world.z)
        const hue = palette[track]
        nodes.tint.setXYZ(i, hue.r, hue.g, hue.b)
        nodes.diameter.setX(
          i,
          orbitOpacity.value *
            (0.36 + 0.49 * data[i].strength) *
            (1 + 0.06 * Math.sin(t * 3 + i)) *
            (i === picked ? 1.35 : 1),
        )
      })
      nodes.update()
      if (internal) {
        focus(
          centers,
          (k) => (p.lang === 'en' ? tracks[k] : names[k]) + ' · ' + Math.round(readings[k].mean * 100) + '%',
        )
      } else {
        focus(positions, (i) => data[i].label + ' · ' + Math.round(data[i].strength * 100) + '%')
      }
      const destination = bodies[selected]
      flash(
        origin,
        internal ? centers[destination.track] : destination.world,
        palette[destination.track],
        t - triggered,
        internal ? 0.12 : 0.78,
      )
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
        p.onTelemetry?.({
          fps: Math.round((frames * 1000) / (now - sampled)),
          metric: data.length + ' EVT · 5 ORB',
        })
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
      canvas.removeEventListener('wheel', wheel)
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
          obj.geometry.dispose()
          const materials = Array.isArray(obj.material) ? obj.material : [obj.material]
          materials.forEach((m) => m.dispose())
        }
      })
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
