const n=`'use client'
import { useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'
export type ScrollLayerExploderProps = {
  theme?: 'light' | 'dark'
  lang?: 'zh' | 'en'
  runState?: 'active' | 'ambient' | 'paused'
  timeScale?: number
  maxDpr?: number
  onReady?: () => void
  onTelemetry?: (stats: { fps: number; metric: string }) => void
  progress?: number
  onProgressChange?: (progress: number) => void
  speed?: number
  angle?: number
  breathe?: boolean
  data?: PhotonicLayer[]
}
const clamp = THREE.MathUtils.clamp
const tau = Math.PI * 2
export type PhotonicLayer = { name: string; nameEn?: string; throughput: string; latency: string }
const defaults: PhotonicLayer[] = [
  { name: '微透镜阵列', nameEn: 'Microlens', throughput: '9.6 Tb/s', latency: '0.2 ns' },
  { name: '神经波导', nameEn: 'Waveguide', throughput: '8.0 Tb/s', latency: '0.8 ns' },
  { name: '交叉矩阵', nameEn: 'Crossbar', throughput: '6.4 Tb/s', latency: '1.3 ns' },
  { name: '堆叠存储', nameEn: 'HBM', throughput: '4.8 Tb/s', latency: '12 ns' },
  { name: '硅基互连', nameEn: 'Interposer', throughput: '2.4 Tb/s', latency: '3.1 ns' },
]

export default function ScrollLayerExploder(props: ScrollLayerExploderProps = {}) {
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
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60)
    const layers = defaults.map(() => new THREE.Group())
    scene.add(...layers)
    const lamp = new THREE.DirectionalLight(0xfff9ee, 1.75)
    lamp.position.set(4, 7, 5)
    const back = new THREE.DirectionalLight(0x8ecfff, 2.4)
    back.position.set(-4, 5, -4)
    scene.add(new THREE.HemisphereLight(0xe8f8ff, 0x9cb4ff, 1.42), lamp, back)
    const inks = [0x1763d6, 0x008775, 0x7643dd, 0xa94408, 0x166091]
    const lights = [0x48dfff, 0x49ffc9, 0xc5a1ff, 0xffb554, 0x7fbaff]
    const recolor: Array<(night: boolean) => void> = []
    function enamel(a: number, b: number, glow = 0.1, opacity = 1) {
      const mat = new THREE.MeshPhongMaterial({
        color: a,
        shininess: 57,
        specular: 0x6c9dd3,
        transparent: opacity !== 1,
        opacity,
        depthWrite: opacity === 1,
      })
      recolor.push((night) => {
        mat.color.setHex(night ? b : a)
        mat.emissive.copy(mat.color).multiplyScalar(night ? glow : 0)
      })
      return mat
    }
    const chip = enamel(0x122754, 0x183772)
    const ceramic = enamel(0xc8deff, 0x193572)
    const rim = enamel(0x4e78b3, 0x3061ad)
    const gold = enamel(0xf79c1b, 0xff912b, 0.59)
    const channels = inks.map((c, i) => enamel(c, lights[i], 0.67))
    const PCB = new THREE.BoxGeometry()
    const peg = new THREE.CylinderGeometry(0.5, 0.5, 1, 12)
    const die = new THREE.Object3D()
    type Stamp = [
      x: number,
      y: number,
      z: number,
      width: number,
      height: number,
      depth: number,
      rotation?: number,
    ]
    function batch(i: number, material: THREE.Material, shapes: Stamp[], geo: THREE.BufferGeometry = PCB) {
      const group = new THREE.InstancedMesh(geo, material, shapes.length)
      shapes.forEach(([x, y, z, a, b, c, r], index) => {
        die.position.set(x, y, z)
        die.rotation.y = r ?? 0
        die.scale.set(a, b, c)
        die.updateMatrix()
        group.setMatrixAt(index, die.matrix)
      })
      layers[i].add(group)
    }
    function array(
      nx: number,
      nz: number,
      sx: number,
      sz: number,
      shape: (x: number, z: number, index: number) => Stamp,
    ): Stamp[] {
      return Array.from({ length: nx * nz }, (_, j) =>
        shape(((j % nx) - (nx - 1) / 2) * sx, (Math.floor(j / nx) - (nz - 1) / 2) * sz, j),
      )
    }
    const ports = array(4, 2, 0.9, 2.34, (x, z) => [x, 0.08, z, 0.1, 0.045, 0.1])
    layers.forEach((_, i) => {
      // Microvias, copper fingers, ceramic substrate and a thin color-coded edge bus.
      batch(i, i === 0 ? enamel(0xabddff, 0x227cd7, 0.31, 0.56) : i % 2 ? ceramic : chip, [
        [0, 0, 0, 3.56, 0.115, 2.67],
      ])
      batch(i, channels[i], [[0, -0.067, 0, 3.58, 0.032, 2.69]])
      batch(i, chip, [[0, -0.109, 0, 3.49, 0.052, 2.6]])
      batch(i, gold, [
        ...array(33, 2, 0.096, 2.635, (x, z) => [x, 0.018, z, 0.038, 0.069, 0.061]),
        ...array(2, 22, 3.535, 0.106, (x, z) => [x, 0.018, z, 0.05, 0.069, 0.046]),
      ])
      batch(i, channels[i], ports, peg)
      batch(
        i,
        gold,
        array(2, 2, 3.31, 2.39, (x, z) => [x, 0.069, z, 0.122, 0.046, 0.122]),
        peg,
      )
      batch(
        i,
        chip,
        array(2, 2, 3.31, 2.39, (x, z) => [x, 0.095, z, 0.068, 0.009, 0.068]),
        peg,
      )
    })
    const night = { value: 0 }
    const glass = new THREE.ShaderMaterial({
      uniforms: { night },
      vertexShader: \`varying vec3 v;
 void main(){
 v=normalize(normalMatrix*mat3(instanceMatrix)*normal);
 gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
 }\`,
      fragmentShader: \`varying vec3 v;uniform float night;
 void main(){
 vec3 n=normalize(v);float f=pow(1.-abs(n.z),2.);
 float key=smoothstep(.83,.97,dot(n,normalize(vec3(-.4,.5,.8))));
 float edge=smoothstep(.6,.98,dot(n,normalize(vec3(.8,.4,.38))));
 vec3 c=exp(-vec3(3.9,1.27,.05)*(.55+f*2.3));
 c=mix(c,vec3(.008,.042,.14)+f*vec3(.03,.95,1.),night);
 gl_FragColor=vec4(c+vec3(key)+edge*vec3(.03,.65,.98),1.);
 #include <colorspace_fragment>
 }\`,
    })
    const sockets = array(12, 8, 0.252, 0.252, (x, z) => [x, 0.078, z, 0.233, 0.043, 0.233])
    batch(0, channels[0], sockets, peg)
    batch(
      0,
      glass,
      sockets.map(([x, , z]) => [x, 0.09, z, 0.107, 0.092, 0.107]),
      new THREE.SphereGeometry(1, 16, 10, 0, tau, 0, Math.PI / 2),
    )
    // Fan out both bundles through paired mitred tapers into the neural router.
    const wave: Stamp[] = []
    for (const sign of [-1, 1])
      for (let j = -5; j <= 5; j++) {
        const d = j * 0.098
        wave.push(
          [sign * 1.31, 0.083, d * 2, 0.61, 0.04, 0.038],
          [sign * 0.695, 0.084, d * 1.5, Math.hypot(0.64, d), 0.04, 0.039, -Math.atan2(d * sign, 0.64)],
        )
      }
    batch(1, channels[1], wave)
    batch(1, chip, [[0, 0.123, 0, 0.85, 0.13, 1.31]])
    batch(
      1,
      channels[1],
      array(3, 5, 0.231, 0.231, (x, z) => [x, 0.2, z, 0.202, 0.022, 0.202]),
    )
    batch(
      1,
      gold,
      array(2, 11, 3.13, 0.196, (x, z) => [x, 0.095, z, 0.17, 0.034, 0.077]),
    )
    const cross: Stamp[] = [],
      switches: Stamp[] = []
    for (let i = 0; i < 6; i++) {
      const x = ((i % 3) - 1) * 1.01,
        z = i < 3 ? -0.525 : 0.525
      for (let k = -3; k <= 3; k++)
        cross.push(
          [x + k * 0.124, 0.11, z, 0.026, 0.03, 0.909],
          [x, 0.135, z + k * 0.124, 0.91, 0.026, 0.023],
        )
      for (let k = 0; k < 7; k++)
        switches.push([
          x + (k - 3) * 0.124,
          0.157,
          z + (((k * 3 + i * 4) % 7) - 3) * 0.124,
          0.075,
          0.042,
          0.075,
        ])
    }
    batch(2, channels[2], cross)
    batch(2, gold, switches)
    batch(
      2,
      rim,
      array(3, 2, 1.01, 1.05, (x, z) => [x, 0.076, z, 0.946, 0.038, 0.946]),
    )
    // Four alternating metal and dielectric strata form each of eight HBM stacks.
    for (let j = 0; j < 4; j++)
      batch(
        3,
        j === 3 ? chip : j === 1 ? channels[3] : rim,
        array(4, 2, 0.775, 1.018, (x, z) => [x, 0.092 + j * 0.055, z, 0.676, 0.052, 0.879]),
      )
    batch(
      3,
      gold,
      array(4, 2, 0.775, 1.018, (x, z) => [x - 0.222, 0.29, z - 0.281, 0.117, 0.015, 0.142]),
    )
    batch(
      3,
      channels[3],
      array(4, 2, 0.775, 1.018, (x, z) => [x, 0.29, z + 0.196, 0.451, 0.016, 0.055]),
    )
    batch(4, rim, [[0, -0.168, 0, 3.63, 0.13, 2.744]])
    batch(
      4,
      ceramic,
      array(31, 1, 0.106, 1, (x, z) => [x, 0.122, z, 0.057, 0.13, 2.145]),
    )
    const pins = array(22, 16, 0.15, 0.15, (x, z) => [x, -0.338, z, 0.077, 0.221, 0.077])
    batch(4, gold, pins, peg)
    const pulse = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { night, phase: { value: 0 }, open: { value: 0 } },
      vertexShader: \`varying vec2 v;varying float offset;
 void main(){v=uv;offset=float(gl_InstanceID)*.381966;
 gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}\`,
      fragmentShader: \`varying vec2 v;varying float offset;uniform float phase,open,night;
 void main(){
 float q=fract(v.y+offset-phase);
 float core=exp(-q*8.);
 vec3 c=mix(vec3(.002,.23,.84),vec3(.015,.87,1.),night)+core*vec3(.65,.72,.44);
 gl_FragColor=vec4(c,open*(.235+core*.96));
 #include <colorspace_fragment>
 }\`,
    })
    const links = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.027, 0.027, 1, 8, 1, true),
      pulse,
      ports.length * 4,
    )
    links.frustumCulled = false
    scene.add(links)

    // Anchors live in 3D. Their HTML labels stay horizontal under camera motion.
    const panel = document.createElement('div')
    Object.assign(panel.style, {
      position: 'absolute',
      inset: '0',
      pointerEvents: 'none',
      font: '600 11px/1.3 ui-sans-serif,system-ui,sans-serif',
    })
    host.append(panel)
    const labels = layers.map((_, i) => {
      const tag = document.createElement('div')
      tag.dataset.ovLabel = ''
      const name = document.createElement('div'),
        value = document.createElement('div'),
        line = document.createElement('div')
      Object.assign(tag.style, {
        position: 'absolute',
        padding: '4px 6px',
        borderRadius: '6px',
        boxSizing: 'border-box',
        whiteSpace: 'nowrap',
        border: '1px solid',
        backdropFilter: 'blur(8px)',
        textAlign: i % 2 ? 'left' : 'right',
      })
      for (const o of [name, value]) Object.assign(o.style, { overflow: 'hidden', textOverflow: 'ellipsis' })
      Object.assign(value.style, { font: '500 9px/1.45 ui-monospace,monospace', letterSpacing: '-.22px' })
      Object.assign(line.style, {
        position: 'absolute',
        height: '1px',
        background: 'currentColor',
        top: '50%',
        [i % 2 ? 'right' : 'left']: '100%',
      })
      const point = document.createElement('span')
      Object.assign(point.style, {
        position: 'absolute',
        top: '-2px',
        [i % 2 ? 'left' : 'right']: '-2px',
        width: '5px',
        height: '5px',
        borderRadius: '50%',
        background: 'currentColor',
      })
      line.append(point)
      tag.append(name, value, line)
      panel.append(tag)
      return { tag, name, value, line }
    })
    const slider = document.createElement('div')
    slider.tabIndex = 0
    slider.setAttribute('role', 'slider')
    slider.setAttribute('aria-orientation', 'vertical')
    slider.setAttribute('aria-valuemin', '0')
    slider.setAttribute('aria-valuemax', '100')
    Object.assign(slider.style, {
      position: 'absolute',
      right: '5px',
      width: '32px',
      top: '24%',
      height: '52%',
      touchAction: 'none',
      cursor: 'ns-resize',
      pointerEvents: 'auto',
      borderRadius: '20px',
      userSelect: 'none',
      outlineOffset: '2px',
    })
    const rule = document.createElement('div'),
      fill = document.createElement('div'),
      thumb = document.createElement('div'),
      readout = document.createElement('div')
    Object.assign(rule.style, {
      position: 'absolute',
      left: '15px',
      width: '2px',
      background: 'currentColor',
      opacity: '.24',
      insetBlock: '0',
    })
    Object.assign(fill.style, {
      position: 'absolute',
      left: '15px',
      width: '2px',
      bottom: '0',
      background: 'currentColor',
    })
    for (let i = 0; i <= 20; i++) {
      const tick = document.createElement('div')
      Object.assign(tick.style, {
        position: 'absolute',
        right: '5px',
        width: i % 5 ? '4px' : '9px',
        height: '1px',
        background: 'currentColor',
        opacity: i % 5 ? '.28' : '.7',
        top: i * 5 + '%',
      })
      slider.append(tick)
    }
    Object.assign(thumb.style, {
      position: 'absolute',
      left: '5px',
      width: '22px',
      height: '10px',
      borderRadius: '8px',
      background: 'currentColor',
      border: '2px solid #ffffffd9',
      boxSizing: 'border-box',
      transform: 'translateY(50%)',
      boxShadow: '0 1px 9px #1378fc66',
    })
    Object.assign(readout.style, {
      position: 'absolute',
      top: 'calc(100% + 12px)',
      width: '100%',
      textAlign: 'center',
      font: 'bold 10px monospace',
    })
    slider.append(rule, fill, thumb, readout)
    panel.append(slider)
    let external = input.current.progress ?? 0.8,
      target = clamp(external, 0, 1),
      open = target,
      manual = false,
      phase = 0
    function set(v: number) {
      manual = true
      target = Math.round(clamp(v, 0, 1) * 100) / 100
      input.current.onProgressChange?.(target)
      requestDraw()
    }
    const scrub = (e: PointerEvent) => {
      const rect = slider.getBoundingClientRect()
      set(1 - (e.clientY - rect.top) / rect.height)
    }
    slider.addEventListener(
      'pointerdown',
      (e) => {
        slider.setPointerCapture(e.pointerId)
        scrub(e)
      },
      { signal },
    )
    slider.addEventListener(
      'pointermove',
      (e) => {
        if (slider.hasPointerCapture(e.pointerId)) scrub(e)
      },
      { signal },
    )
    slider.addEventListener(
      'keydown',
      (e) => {
        const step = e.shiftKey ? 0.1 : 0.01
        const keys: Record<string, number> = {
          Home: 0,
          End: 1,
          ArrowUp: target + step,
          ArrowRight: target + step,
          ArrowLeft: target - step,
          ArrowDown: target - step,
          PageUp: target + 0.1,
          PageDown: target - 0.1,
        }
        if (Object.hasOwn(keys, e.key)) {
          e.preventDefault()
          set(keys[e.key])
        }
      },
      { signal },
    )
    host.addEventListener(
      'wheel',
      (e) => {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault()
          set(target - clamp(e.deltaY * (e.deltaMode ? 0.03 : 0.001), -0.22, 0.22))
        }
      },
      { passive: false, signal },
    )
    const anchor = new THREE.Vector3()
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
      const requested = p.progress ?? 0.8
      if (requested !== external) {
        external = requested
        target = clamp(requested, 0, 1)
        manual = true
      }
      const cruise = (p.breathe ?? true) && (!manual || ambient)
      const desired = target + (cruise ? Math.sin(0.83 * t) * Math.min(0.11, target, 1 - target) : 0)
      open = paused ? target : THREE.MathUtils.damp(open, desired, 10, dt)
      phase += dt * 1.8 * (p.speed ?? 1)
      if (mode !== dark) {
        mode = dark
        for (const f of recolor) f(dark)
        night.value = +dark
        slider.style.color = dark ? '#75deff' : '#1057c6'
        slider.style.background = dark ? '#08234b61' : '#deeeff73'
        pulse.blending = dark ? THREE.AdditiveBlending : THREE.NormalBlending
      }
      const gap = 0.43 + open * 0.968,
        az = 0.516 + Math.sin(t * 0.32) * 0.085,
        tilt = THREE.MathUtils.degToRad(p.angle ?? 22)
      const sw = w - 36,
        compact = sw < 435
      const wide = compact ? Math.max(60, sw * 0.226) : Math.min(129, sw * 0.225)
      const px = Math.max(
        2,
        Math.min(
          (sw - wide * 2.05 - 11) / 4.44,
          (h - 102) / (4 * gap * Math.cos(tilt) + 4.32 * Math.sin(tilt) + 0.64),
        ),
      )
      camera.left = -(w * 0.5 - 16) / px
      camera.right = (w * 0.5 + 16) / px
      camera.top = (h * 0.5 + 3) / px
      camera.bottom = -(h * 0.5 - 3) / px
      camera.position.set(
        Math.sin(az) * Math.cos(tilt) * 14,
        Math.sin(tilt) * 14,
        Math.cos(az) * Math.cos(tilt) * 14,
      )
      camera.lookAt(0, -0.16, 0)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      const records = p.data?.length === 5 ? p.data : defaults
      const pct = Math.round(open * 100) + '%'
      thumb.style.bottom = fill.style.height = pct
      readout.textContent = pct
      slider.setAttribute('aria-valuenow', String(Math.round(target * 100)))
      slider.setAttribute('aria-label', en ? 'Layer separation' : '拆解进度')
      const visible =
        THREE.MathUtils.smoothstep(open, 0.08, 0.42) *
        THREE.MathUtils.smoothstep(2 * gap * px * Math.cos(tilt), compact ? 40 : 36, compact ? 46 : 40)
      layers.forEach((layer, i) => {
        layer.position.y = gap * (2 - i)
        if (i < 4)
          ports.forEach(([x, , z], j) => {
            die.position.set(x, layer.position.y - gap * 0.5, z)
            die.rotation.y = 0
            die.scale.set(1, gap, 1)
            die.updateMatrix()
            links.setMatrixAt(i * ports.length + j, die.matrix)
          })
        const { tag, name, value, line } = labels[i]
        const record = records[i]
        const text =
          (compact ? '' : '0' + (i + 1) + ' ') + (en ? (record.nameEn ?? record.name) : record.name)
        if (name.textContent !== text) name.textContent = text
        const stats = compact
          ? record.throughput + '\\n' + record.latency
          : record.throughput + ' · ' + record.latency
        value.style.whiteSpace = compact ? 'pre' : 'nowrap'
        if (value.textContent !== stats) value.textContent = stats
        const right = i % 2 === 1,
          side = right ? 1 : -1
        anchor.set(side * 1.74, layer.position.y, side * -1.23).project(camera)
        const ax = ((anchor.x + 1) * w) / 2,
          ay = ((1 - anchor.y) * h) / 2
        const x = right ? sw - wide - 4 : 6
        const y = clamp(ay, Math.min(70, h * 0.225), Math.max(h - 59, h * 0.75))
        tag.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) translateY(-50%)'
        tag.style.width = wide + 'px'
        tag.style.padding = compact ? '3px 2px' : '4px 6px'
        tag.style.fontSize = compact ? '9px' : '11px'
        tag.style.color = '#' + (dark ? lights : inks)[i].toString(16).padStart(6, '0')
        tag.style.borderColor = tag.style.color.replace('rgb(', 'rgba(').replace(')', ',.28)')
        tag.style.background = dark ? '#09172bdd' : '#ffffffe0'
        tag.style.opacity = String(visible)
        tag.style.visibility = visible ? 'visible' : 'hidden'
        const dx = right ? x - ax : ax - x - wide
        line.style.width = Math.hypot(dx, y - ay) + 'px'
        line.style.transformOrigin = right ? '100%' : '0%'
        line.style.transform = 'rotate(' + Math.atan2((y - ay) * side, dx) + 'rad)'
      })

      links.instanceMatrix.needsUpdate = true
      pulse.uniforms.phase.value = phase
      pulse.uniforms.open.value = THREE.MathUtils.smoothstep(open, 0.08, 0.42)
      metric = sockets.length + (en ? ' lenses' : ' 透镜') + ' · ' + links.count + (en ? ' links' : ' 通道')
      canvas.dataset.separation = open.toFixed(3)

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
`;export{n as default};
