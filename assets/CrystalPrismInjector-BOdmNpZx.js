const n=`'use client'
import { useRef, useLayoutEffect } from 'react'
import * as THREE from 'three'

export type PrismSignal = { label: string; strength: number }
export type CrystalPrismInjectorProps = {
  theme?: 'light' | 'dark'
  runState?: 'active' | 'ambient' | 'paused'
  lang?: 'zh' | 'en'
  timeScale?: number
  maxDpr?: number
  onReady?: () => void
  onTelemetry?: (stats: { fps: number; metric: string }) => void
  data?: PrismSignal[]
  action?: number
  zoom?: number
  onZoomChange?: (level: number) => void
  spin?: number
  scanTime?: number
  spread?: number
  facets?: number
  coreColor?: string
  autoScan?: boolean
}
const defaults: PrismSignal[] = [
  { label: 'Audio', strength: 0.82 },
  { label: 'Vision', strength: 0.91 },
  { label: 'Spatial', strength: 0.69 },
  { label: 'Text', strength: 0.74 },
  { label: 'Agent', strength: 0.97 },
  { label: 'Motion', strength: 0.72 },
  { label: 'Reason', strength: 0.93 },
  { label: 'Sensor', strength: 0.73 },
]
const colors = ['#00aca4', '#175cff', '#7938ef', '#029bdc', '#fa6324', '#e23386', '#4354e5', '#00bd78']
const luminousColors = [
  '#13e5c3',
  '#4293ff',
  '#af68ff',
  '#2ccafa',
  '#ff7927',
  '#fa4293',
  '#808aff',
  '#36ef8a',
]

const domains: Record<string, string> = {
  Audio: '音频',
  Vision: '视觉',
  Spatial: '空间',
  Text: '文本',
  Agent: '智能体',
  Motion: '运动',
  Reason: '推理',
  Sensor: '传感',
}
function displayName(label: string, lang?: string) {
  return lang === 'en' || !Object.hasOwn(domains, label) ? label : domains[label]
}
export default function CrystalPrismInjector(props: CrystalPrismInjectorProps = {}) {
  const scanner = useRef<HTMLDivElement>(null)
  const labels = useRef<HTMLDivElement>(null)
  const choose = useRef<(increment: number) => void>(() => {})
  const night = props.theme === 'dark'
  const en = props.lang === 'en'
  const stepStyle = {
    font: '500 18px/1 system-ui',
    cursor: 'pointer',
    background: 'none',
    border: 0,
    color: 'inherit',
    padding: '4px 7px',
  }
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
    scanner.current!.hidden = !context
    labels.current!.hidden = !context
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
        float halo=exp(-5.*r*r)*(.28+.08*dark);
        vec3 color=ink*(1.07-.44*d+.18*dark-.64*p.y)+vec3(.14,.17,.23)*(1.-d)+glint;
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
      tipBounds = undefined
      if (picked < 0) return
      const { x, y } = project(candidates[picked])
      const text = label(picked)
      if (tip.textContent !== text) tip.textContent = text
      const w = tip.offsetWidth,
        h = tip.offsetHeight
      let left = clamp(x + w + 20 > width ? x - w - 13 : x + 13, 5, Math.max(5, width - w - 5))
      let top = clamp(y - h - 7 < 5 ? y + 11 : y - h - 7, 5, Math.max(5, height - h - 5))
      if (left + w + 7 > cardLeft && top < cardBottom + 7) {
        const leftSide = cardLeft - w - 9
        if (leftSide >= 5) left = leftSide
        else if (cardBottom + h + 12 <= height) top = cardBottom + 8
        else {
          tip.hidden = true
          return
        }
      }
      tipBounds = { left, top, w, h }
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
    const tones = colors.map(ink),
      luminous = luminousColors.map(ink)
    // All eight domains share a screen-aligned polar coordinate system.
    // Equal angle sectors carry different physical readouts.
    const fade = { value: 1 },
      selectedDomain = { value: 0 },
      activity = { value: 0 }
    const ringPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(6.1, 6.1),
      shade(
        \`
      varying vec2 coord;
      void main(){
        coord=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    \`,
        \`
      varying vec2 coord;
      uniform float time,fade,dark,selectedDomain,activity;
      uniform vec3 palette[8];
      float line(float d,float size){
        float aa=max(fwidth(d)*.65,.0005);
        return 1.-smoothstep(size-aa,size+aa,abs(d));
      }
      void main(){
        float r=length(coord);
        if(r<1.88 || r>3.)discard;
        float a=fract(atan(coord.y,coord.x)/6.2831853+.04)*8.;
        int k=int(floor(a));
        float v=fract(a);
        float selected=float(k==int(selectedDomain));
        float fadeEnd=smoothstep(.009,.03,v)*smoothstep(.009,.03,1.-v);
        float scanning=selected*exp(-120.*(v-activity)*(v-activity));
        float alpha=line(r-2.01,.004)*.43+line(r-2.95,.006)*.31;
        float rail=line(r-2.68,.023)+.66*line(r-2.73,.006);
        float pattern=0.;
        float gap=abs(fract(v*32.)-.5);
        if(k==0||k==5){
          float wave=.13*sin(54.*v-4.*time)*(.57+.41*cos(22.*v-1.8*time));
          pattern=line(r-2.37-wave,.011)+.51*line(r-2.37+wave,.008);
          pattern+=.16*step(abs(r-2.37),abs(wave));
        }else if(k==1||k==4){
          float d=abs(r-2.37);
          pattern=line(d-.104,.008)+step(d,.103)*(.19+.7*step(gap,.105));
        }else if(k==3||k==6){
          vec2 p=vec2((fract(v*18.-time*.9)-.5)*.098,r-2.41);
          vec2 q=vec2((fract(v*12.+time*.51)-.5)*.136,r-2.31);
          pattern=line(length(p),.024)+.67*line(length(q),.017);
        }else{
          float height=.08+.24*pow(.5+.5*cos(v*13.+time*1.7),3.);
          pattern=step(gap,.22)*step(abs(r-2.37),.5*height)+.42*line(r-2.37,.006);
        }
        float h=mod(v*32.,8.)<1.?.112:.058;
        float ticks=step(gap,.095)*line(r-2.8,h*.5);
        float accent=rail+ticks*.86+pattern;
        alpha+=fadeEnd*(accent*(.84+.16*selected)+line(r-2.13,.011)*.45);
        alpha+=(.06+.24*scanning)*exp(-14.*pow(abs(r-2.58),2.));
        gl_FragColor=vec4(palette[k]*(1.+scanning*.69),fade*min(1.,alpha));
      }
    \`,
        { palette: { value: tones }, fade, selectedDomain, activity },
      ),
    )
    ringPanel.renderOrder = -1
    scene.add(ringPanel)
    // Alternating crown, girdle and pavilion cuts. Offset each ring by half a
    // division so neighboring triangles present distinct refractive normals.
    function cutCrystal() {
      const cuts = new THREE.BufferGeometry()
      const levels = [
        [-1.88, 0.04],
        [-0.87, 1.18],
        [-0.23, 1.72],
        [0.2, 1.83],
        [1.14, 1.19],
        [1.66, 0.63],
      ]
      const faces: number[] = []
      function section(index: number, j: number) {
        const [y, r] = levels[index],
          a = ((j + 0.5 * (index % 2)) * tau) / 8
        return [r * Math.cos(a), y, r * Math.sin(a)]
      }
      for (let i = 0; i < levels.length - 1; i++) {
        for (let j = 0; j < 8; j++) {
          const a = section(i, j),
            b = section(i, j + 1),
            c = section(i + 1, j),
            d = section(i + 1, j + 1)
          if (i % 2 === 0) faces.push(...a, ...c, ...b, ...c, ...d, ...b)
          else faces.push(...a, ...c, ...d, ...a, ...d, ...b)
        }
      }
      for (let j = 0; j < 8; j++) {
        faces.push(0, 1.66, 0, ...section(5, j + 1), ...section(5, j))
        faces.push(0, -1.88, 0, ...section(0, j), ...section(0, j + 1))
      }
      cuts.setAttribute('position', new THREE.Float32BufferAttribute(faces, 3))
      cuts.computeVertexNormals()
      return cuts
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
        vec3 c=mix(tint,bounce,.94*band);
        c=mix(c,vec3(.88,.99,1.),.63*sky*band+windowLight);
        c=mix(c,vec3(.06,.24,.83),f*(1.-dark));
        c+=dark*f*tint+vec3(.14,.09,.26)*cos(8.1*beam.y-18.8*beam.x)+vec3(.08,.085,.17)*sin(beam.x*34.+beam.y*19.);
        gl_FragColor=vec4(c,density*(.61+.34*f+.28*windowLight)*mix(1.,.58,dark));
      }
    \`,
      { tint: focusColor, density },
    )
    glass.forceSinglePass = false
    const solid = new THREE.Mesh(cutCrystal(), glass)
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
    // The sphere gives the strike a continuous silhouette from any angle.
    // Expansion is normal to the incoming beam, centred on the moving anchor.
    const impact = { value: new THREE.Color() },
      energy = { value: 0 }
    const shock = new THREE.Mesh(
      new THREE.SphereGeometry(1, 48, 28),
      shade(
        'varying vec3 norm,eye;void main(){vec4 p=modelViewMatrix*vec4(position,1.);norm=normalMatrix*normal;eye=-p.xyz;gl_Position=projectionMatrix*p;}',
        'varying vec3 norm,eye;uniform vec3 impact;uniform float energy;void main(){float rim=pow(1.-abs(dot(normalize(norm),normalize(eye))),2.5);gl_FragColor=vec4(mix(impact,vec3(1.),.58*rim),energy*(.064+rim));}',
        { impact, energy },
      ),
    )
    shock.material.side = THREE.FrontSide
    shock.renderOrder = 12
    scene.add(shock)
    const aim = new V(),
      front = new V(0, 0, 1)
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
      const ageAfterHit = age - 0.97
      shock.visible = ageAfterHit >= 0 && ageAfterHit < 0.91
      if (shock.visible) {
        const u = ageAfterHit / 0.91
        impact.value.copy(color)
        energy.value = (1 - u) ** 1.4
        shock.position.copy(destination)
        shock.scale.setScalar(0.1 + 0.83 * Math.sqrt(u))
      }
      ripples.forEach((halo, index) => {
        const life = (age - 0.97 - index * 0.18) / 0.96
        halo.visible = life > 0 && life < 1
        if (halo.visible) {
          halo.position.copy(destination)
          halo.material.color.copy(color).convertSRGBToLinear()
          halo.material.opacity = 0.94 * (1 - life)
          halo.scale.setScalar(0.095 + 0.68 * Math.sqrt(life))
          aim.subVectors(destination, ray.v1).normalize()
          halo.quaternion.setFromUnitVectors(front, aim)
          halo.rotateX((index - 1) * 0.72)
          halo.rotateY((index - 1) * 0.38)
        }
      })
    }
    function lens(p: { zoom?: number }, dt: number) {
      if (lastZoom !== (p.zoom ?? 1)) target = lastZoom = p.zoom ?? 1
      level +=
        (clamp(target, 1, 3) - level) * (input.current.runState === 'paused' ? 1 : 1 - Math.exp(-6 * dt))
      const close = THREE.MathUtils.smoothstep(level, 2, 3)
      const half = 3.17 - 1.15 * Math.min(1, level - 1) - 0.35 * close
      camera.position.z = 11 - 5.18 * Math.min(1, level - 1) - 4.25 * close
      // Tilt the principal ray downward on compact viewports. A projected
      // dial at overview depth must clear the scanner's bottom-left corner.
      const nearestX = Math.max(0, cardLeft - width / 2 - 12)
      const above = height / 2 - cardBottom - 9
      const dialRadius = 0.472 * Math.min(width, height)
      const needed =
        nearestX < dialRadius ? Math.max(0, Math.sqrt(dialRadius ** 2 - nearestX ** 2) - above) : 0
      const topInset =
        Math.min(height * 0.42, cardBottom + 9, 1.14 * needed) * (1 - THREE.MathUtils.smoothstep(level, 1, 2))
      camera.fov =
        (2 * Math.atan(half / (camera.position.z * Math.min(camera.aspect, 1 - topInset / height))) * 180) /
        Math.PI
      camera.setViewOffset(width, height, 0, -topInset / 2, width, height)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      scale.value = (dpr * height * camera.projectionMatrix.elements[5]) / 2
      return close
    }
    const data = props.data?.length === 8 ? props.data : defaults
    const chips = Array.from(labels.current!.children) as HTMLElement[]
    const card = scanner.current!
    const summary = card.querySelector('strong')!
    const readout = card.querySelector('small')!
    const beam = card.querySelector('i')!
    let active = 0,
      fired = -10,
      hit = 0,
      selection = '',
      phase = 0.16,
      started = false
    function fire(index: number) {
      if (index >= 0) active = index
      hit = active
      fired = time.value
      phase = 0
      started = true
    }
    choose.current = (increment) => {
      if (input.current.runState === 'paused') return
      if (increment === 0) fire(active)
      else {
        active = (active + increment + 8) % 8
        phase = 0
        started = false
      }
    }
    const vertical = [0.46, -0.52, 0.57, -0.4, 0.54, -0.56, 0.45, -0.44]
    const anchors = vertical.map(
      (y, k) => new V(0.77 * Math.cos((k * tau) / 8), y, 0.77 * Math.sin((k * tau) / 8)),
    )
    const world = anchors.map(() => new V())
    const spheres = points(core, 8, jewel, 4)
    const count = 24 * 8
    const particleMaterial = shade(
      \`
      varying vec3 ink,n;
      void main(){
        n=normalize(normalMatrix*mat3(instanceMatrix)*normal);
        ink=instanceColor;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }
    \`,
      \`
      varying vec3 ink,n;
      uniform float dark;
      void main(){
        float spec=pow(max(0.,dot(n,normalize(vec3(-.37,.58,.72)))),4.);
        gl_FragColor=vec4(ink*(.75+.35*n.y)+.44*spec,.92-.17*dark);
      }
    \`,
    )
    particleMaterial.side = THREE.FrontSide
    const nebula = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1), particleMaterial, count)
    nebula.frustumCulled = false
    nebula.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    nebula.renderOrder = 2
    core.add(nebula)
    blend.add(particleMaterial)
    const links = new THREE.BufferGeometry()
    const pieces = 28
    const wires = new THREE.BufferAttribute(new Float32Array(6 * 16 * pieces), 3)
    const wireTint = new THREE.BufferAttribute(new Float32Array(6 * 16 * pieces), 3)
    links.setAttribute('position', wires)
    links.setAttribute('color', wireTint)
    const filaments = new THREE.LineSegments(
      links,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
      }),
    )
    filaments.frustumCulled = false
    blend.add(filaments.material)
    filaments.renderOrder = 2
    core.add(filaments)
    const dot = new THREE.Object3D(),
      q = new V(),
      orthogonal = new V()
    function constellation(close: number, spread: number) {
      const t = time.value
      const palette = dark.value ? luminous : tones
      const focus = 1 + 0.06 * close
      // Each event samples one local spiral; separation rises with the lens depth.
      for (let k = 0; k < 8; k++) {
        const hitAge = Math.max(0, t - fired - 0.97)
        const kick = k === hit ? 0.23 * Math.sin(hitAge * 13) * Math.exp(-hitAge * 4) : 0
        const anchor = anchors[k],
          ink = palette[k],
          a = (k * tau) / 8
        const beat = 0.07 * Math.sin(t * 1.8 + k)
        const radius = (0.77 + beat) * focus
        anchor.set(radius * Math.cos(a), vertical[k] + beat, radius * Math.sin(a))
        const strike = k === hit ? Math.exp(-((time.value - fired - 0.97) ** 2) * 80) : 0
        const glow = (k === picked || k === active ? 0.24 : 0) + strike * 0.34
        spheres.xyz.setXYZ(k, anchor.x, anchor.y, anchor.z)
        spheres.diameter.setX(k, (0.84 + 0.32 * data[k].strength + glow + beat) * (1 - 0.13 * dark.value))
        spheres.tint.setXYZ(k, ink.r + 0.65 * strike, ink.g + 0.65 * strike, ink.b + 0.65 * strike)
        world[k].copy(anchor).applyMatrix4(core.matrixWorld)
        const tint = ink
        for (let j = 0; j < 24; j++) {
          const i = k * 24 + j
          const phi = 2.399 * j + t * 0.31 + a
          const z = 1 - (j + 0.5) / 12,
            r = Math.sqrt(1 - z * z)
          const expansion = (0.17 + 0.24 * (0.5 + 0.5 * Math.cos(i * 47.1))) * (1 + spread * close) + kick
          dot.position
            .set(r * Math.cos(phi), z, r * Math.sin(phi))
            .multiplyScalar(expansion)
            .add(anchor)
          dot.rotation.set(phi, j * 0.24, z)
          dot.scale.setScalar((0.017 + 0.026 * Math.sin(2.9 * i + t) ** 2) * (1 - 0.18 * close))
          dot.updateMatrix()
          nebula.setMatrixAt(i, dot.matrix)
          nebula.setColorAt(i, tint)
        }
      }
      nebula.instanceMatrix.needsUpdate = true
      nebula.instanceColor!.needsUpdate = true
      spheres.update()
      for (let k = 0; k < 16; k++) {
        const a = anchors[k % 8],
          b = anchors[(k + (k < 8 ? 1 : 3)) % 8],
          ink = palette[k % 8]
        orthogonal.crossVectors(a, b).normalize()
        for (let j = 0; j < pieces * 2; j++) {
          const u = Math.floor((j + 1) / 2) / pieces
          const wave = Math.sin(Math.PI * u) * (0.11 + 0.047 * Math.sin(t * 3 - u * 17 + k))
          q.lerpVectors(a, b, u).addScaledVector(orthogonal, wave)
          const i = k * pieces * 2 + j
          wires.setXYZ(i, q.x, q.y, q.z)
          wireTint.setXYZ(i, ink.r, ink.g, ink.b)
        }
      }
      wires.needsUpdate = wireTint.needsUpdate = true
    }
    type Box = { left: number; top: number; w: number; h: number }
    let tipBounds: Box | undefined
    let cardLeft = 0,
      cardBottom = 0,
      cardY = 0
    // The scanner and live tooltip have priority. Project each event into
    // client space, then choose a free quadrant or suppress its label.
    function annotate(close: number) {
      const occupied: Box[] = [{ left: cardLeft - 5, top: 0, w: width - cardLeft + 5, h: cardBottom }]
      if (tipBounds) occupied.push(tipBounds)
      const w = 98,
        h = 24
      chips.forEach((chip, k) => {
        const { x, y, z } = project(world[k])
        if (close < 0.42 || k === picked || Math.abs(z) > 1 || x < 0 || x > width || y < 0 || y > height) {
          chip.hidden = true
          return
        }
        for (const [left, top] of [
          [x + 15, y - 43],
          [x - w - 15, y - 43],
          [x + 15, y + 15],
          [x - w - 15, y + 15],
        ]) {
          if (left < 6 || left + w > width - 6 || top < 6 || top + h > height - 6) continue
          if (
            occupied.some(
              (r) =>
                left < r.left + r.w + 6 &&
                left + w + 6 > r.left &&
                top < r.top + r.h + 6 &&
                top + h + 6 > r.top,
            )
          )
            continue
          chip.hidden = false
          chip.style.transform = 'translate(' + left + 'px,' + top + 'px)'
          occupied.push({ left, top, w, h })
          return
        }
        chip.hidden = true
      })
    }
    const origin = new V()
    function draw(p: CrystalPrismInjectorProps, dt: number) {
      // Read before mutating any styles, including on text zoom or resize.
      cardLeft = card.offsetLeft
      cardBottom = card.offsetTop + card.offsetHeight
      cardY = card.offsetTop + card.offsetHeight * 0.5
      const close = lens(p, dt)
      if (!drag) rig.rotateY((p.spin ?? 0.23) * dt)
      core.rotation.set(0.21 * Math.sin(time.value * 0.51) + 0.1, 0.23, -0.17)
      rig.updateMatrixWorld(true)
      const palette = dark.value ? luminous : tones
      ringPanel.material.uniforms.palette.value = palette
      fade.value = 1 - close
      updateCore(p.coreColor ?? '#456eff', (p.facets ?? 0.47) * (1 - close))
      constellation(close, p.spread ?? 1.32)
      focus(
        world,
        (i) => displayName(data[i].label, p.lang) + ' · ' + Math.round(data[i].strength * 100) + '%',
      )
      annotate(close)
      if (p.autoScan ?? true) {
        phase += dt / (p.scanTime ?? 3.8)
        if (phase >= 1) {
          if (started) active = (active + 1) % 8
          fire(active)
        }
      }
      selectedDomain.value = active
      activity.value = phase
      const key = active + '-' + dark.value + '-' + p.lang
      if (selection !== key) {
        selection = key
        summary.textContent = displayName(data[active].label, p.lang)
        readout.textContent =
          '0' + (active + 1) + ' / 08   ·   ' + Math.round(data[active].strength * 100) + '%'
        card.style.setProperty('--signal', (dark.value ? luminousColors : colors)[active])
      }
      beam.style.transform = 'scaleX(' + phase + ')'
      // Back-project the left midpoint of the HTML emitter to the world z=0 plane.
      origin.set((cardLeft / width) * 2 - 1, 1 - (cardY / height) * 2, 0).unproject(camera)
      origin
        .sub(camera.position)
        .multiplyScalar(camera.position.z / -origin.z)
        .add(camera.position)
      flash(origin, world[hit], palette[hit], time.value - fired, 0.08)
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
        p.onTelemetry?.({ fps: Math.round((frames * 1000) / (now - sampled)), metric: '8 HUB · 192 EVT' })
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
      nebula.dispose()
      choose.current = () => {}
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
      <div ref={labels} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        {(props.data?.length === 8 ? props.data : defaults).map((item, i) => (
          <div
            key={i}
            data-ov-label=""
            hidden
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              maxWidth: 98,
              boxSizing: 'border-box',
              backdropFilter: 'blur(9px)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              font: '600 11px/1.4 system-ui',
              color: night ? '#ecfaff' : '#15284c',
              background: night ? '#0e1934dd' : '#ffffffec',
              borderRadius: 6,
              padding: '4px 8px',
              borderLeft: '2px solid ' + (night ? luminousColors : colors)[i],
            }}
          >
            {displayName(item.label, props.lang)} · {String(i * 24 + 1).padStart(3, '0')}
          </div>
        ))}
      </div>
      <div
        ref={scanner}
        data-scanner=""
        style={{
          position: 'absolute',
          right: 12,
          top: 8,
          width: 'min(calc(100% - 24px),clamp(138px,25%,156px))',
          zIndex: 4,
          padding: '5px 8px 9px',
          borderRadius: 15,
          background: night ? '#0e1e39d6' : '#ffffffd6',
          boxShadow: '0 7px 19px rgba(10,59,133,.14),inset 0 0 0 1px ' + (night ? '#5b88be4d' : '#fff'),
          backdropFilter: 'blur(13px)',
          color: night ? '#edf5ff' : '#163060',
          textAlign: 'center',
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: '50%',
            left: 0,
            transform: 'translate(-50%,-50%)',
            width: 7,
            height: 7,
            borderRadius: 9,
            background: 'var(--signal)',
            boxShadow: '0 0 12px var(--signal)',
            pointerEvents: 'none',
          }}
        />
        <div style={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <button
            type="button"
            style={stepStyle}
            aria-label={en ? 'Previous domain' : '上一领域'}
            onClick={() => choose.current(-1)}
          >
            ‹
          </button>
          <button
            type="button"
            style={{ ...stepStyle, flex: '1 1 0%', minWidth: 0, padding: '3px 0' }}
            aria-label={en ? 'Fire beam' : '发射光束'}
            onClick={() => choose.current(0)}
          >
            <strong
              style={{
                display: 'block',
                overflow: 'hidden',
                whiteSpace: 'nowrap',
                textOverflow: 'ellipsis',
                font: '650 13px/1.4 system-ui',
              }}
            />
          </button>
          <button
            type="button"
            style={stepStyle}
            aria-label={en ? 'Next domain' : '下一领域'}
            onClick={() => choose.current(1)}
          >
            ›
          </button>
        </div>
        <button
          style={{ ...stepStyle, width: '100%', padding: 0, display: 'block' }}
          type="button"
          aria-label={en ? 'Inject selected signal' : '注入选定信号'}
          onClick={() => choose.current(0)}
        >
          <small
            style={{ display: 'block', font: '600 10px/1.5 monospace', whiteSpace: 'nowrap', opacity: 0.74 }}
          />
          <span
            style={{
              display: 'block',
              margin: '6px 5px 0',
              height: 3,
              borderRadius: 8,
              background: '#89a6c638',
            }}
          >
            <i
              style={{
                display: 'block',
                height: '100%',
                borderRadius: 8,
                background: 'var(--signal)',
                boxShadow: '0 0 7px var(--signal)',
                transformOrigin: 'left',
              }}
            />
          </span>
        </button>
      </div>
    </div>
  )
}
`;export{n as default};
