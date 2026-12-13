'use client'
import { useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'
export type FftAcousticTerrainProps = {
  theme?: 'light' | 'dark'
  lang?: 'zh' | 'en'
  runState?: 'active' | 'ambient' | 'paused'
  timeScale?: number
  maxDpr?: number
  onReady?: () => void
  onTelemetry?: (stats: { fps: number; metric: string }) => void
  action?: number
  gain?: number
  rate?: number
  bpm?: number
  elevation?: number
  palette?: 'opal' | 'flame' | 'jade'
}
const clamp = THREE.MathUtils.clamp
const tau = Math.PI * 2
const bands = 144,
  rows = 48,
  fftSize = 4096
const frequency = (band: number) => 55 * Math.pow(2, (8 * band) / (bands - 1))
const palettes = {
  opal: [
    [0x094bdc, 0x00adaf, 0xa621d1],
    [0x349bff, 0x31ffd9, 0xfc46ff],
  ],
  flame: [
    [0x632ee6, 0xed2160, 0xff8d09],
    [0x8556ff, 0xff2093, 0xffb020],
  ],
  jade: [
    [0x087ea6, 0x00ae76, 0x3938eb],
    [0x05d9c2, 0x97ffa8, 0x2186ff],
  ],
}
// Broad lines are Gaussian kernels in octaves. The partials track each moving fundamental.
function synth(row: Float32Array, seconds: number, bpm: number) {
  const beat = (seconds * bpm) / 60
  const kick = Math.exp(-5.4 * (beat - Math.floor(beat)))
  const hat = Math.exp(-8 * (beat + 0.5 - Math.floor(beat + 0.5)))
  const voices = [
    [1.2 + 0.62 * Math.sin(0.96 * seconds), 0.72 + 0.77 * kick, 0.3],
    [3.18 + 0.69 * Math.cos(seconds * 1.3), 0.82 + 0.4 * Math.sin(beat * tau * 0.5), 0.22],
    [5.4 + 0.86 * Math.sin(seconds * 0.8), 0.44 + 0.62 * hat, 0.19],
  ]
  for (let k = 0; k < bands; k++) {
    const x = k / (bands - 1)
    row[k] = 0.047 + 0.022 * Math.sin(x * 72 + seconds * 2) + 0.027 * Math.cos(x * 26 + seconds * 4.2)
  }
  for (const [f0, amp, width] of voices)
    for (let n = 1; n <= 7; n++) {
      const peak = ((f0 + Math.log2(n)) * (bands - 1)) / 8
      const sigma = ((width * (bands - 1)) / 8) * (1 + 0.06 * n)
      const weight = (amp / n ** 1.24) * (0.76 + 0.24 * Math.sin(seconds * 2.8 + n * 2.92))
      for (
        let i = Math.max(0, Math.floor(peak - 3.5 * sigma));
        i <= Math.min(bands - 1, peak + 3.5 * sigma);
        i++
      ) {
        const q = (i - peak) / sigma
        row[i] += weight * Math.exp(-0.5 * q * q)
      }
    }
}

export default function FftAcousticTerrain(props: FftAcousticTerrainProps = {}) {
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
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 50)
    const source = document.createElement('span')
    source.setAttribute('role', 'status')
    Object.assign(source.style, {
      position: 'absolute',
      top: '3%',
      left: '4%',
      pointerEvents: 'none',
      font: '600 10px/1.5 ui-monospace,monospace',
      letterSpacing: '.03em',
      borderRadius: '5px',
      padding: '2px 5px',
    })
    host.append(source)
    const micLabels = {
      synth: ['合成', 'SYNTH'],
      live: ['麦克风', 'LIVE MIC'],
      quiet: ['麦克风静音 · 合成', 'MIC QUIET · SYNTH'],
      pending: ['请求麦克风', 'MIC REQUEST'],
      unavailable: ['麦克风不可用 · 合成', 'MIC UNAVAILABLE · SYNTH'],
    }
    let state: keyof typeof micLabels = 'synth'
    let capture: MediaStream | undefined,
      audio: AudioContext | undefined,
      analyser: AnalyserNode | undefined,
      node: MediaStreamAudioSourceNode | undefined
    let action = input.current.action ?? 0,
      generation = 0,
      mix = 0
    const spectrum = new Float32Array(fftSize / 2),
      live = new Float32Array(bands)
    function stopMic(status: keyof typeof micLabels = 'synth') {
      generation++
      state = status
      node?.disconnect()
      analyser?.disconnect()
      capture?.getTracks().forEach((track) => track.stop())
      if (audio && audio.state !== 'closed') void audio.close().catch(() => {})
      capture = undefined
      node = undefined
      analyser = undefined
      audio = undefined
    }
    async function startMic() {
      // Never request audio on mount, on a prop replay, or after a tab switch.
      if (!navigator.userActivation?.isActive || !navigator.mediaDevices?.getUserMedia || document.hidden) {
        state = 'unavailable'
        return
      }
      const token = ++generation
      state = 'pending'
      try {
        const ctx = (audio = new AudioContext())
        void ctx.resume().catch(() => {
          if (token === generation) stopMic('unavailable')
        })
        const stream = await navigator.mediaDevices.getUserMedia({
          video: false,
          audio: { echoCancellation: false, autoGainControl: false, noiseSuppression: false },
        })
        if (token !== generation) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        capture = stream
        const track = stream.getAudioTracks()[0]
        if (!track || track.readyState === 'ended') throw Error('No input')
        track.addEventListener(
          'ended',
          () => {
            if (token === generation) stopMic('unavailable')
          },
          { once: true },
        )
        node = ctx.createMediaStreamSource(stream)
        analyser = ctx.createAnalyser()
        analyser.fftSize = fftSize
        analyser.smoothingTimeConstant = 0.53
        // No connection to destination or encoder. Process only this local frequency buffer.
        node.connect(analyser)
        state = 'quiet'
      } catch {
        if (token === generation) stopMic('unavailable')
      }
    }
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) stopMic()
      },
      { signal },
    )
    window.addEventListener('pagehide', () => stopMic(), { signal })
    canvas.addEventListener('webglcontextlost', () => stopMic(), { signal })
    function listen() {
      if (!analyser || !audio) return false
      analyser.getFloatFrequencyData(spectrum)
      const ratio = fftSize / audio.sampleRate
      let peak = -Infinity
      for (let i = 0; i < bands; i++) {
        const lo = Math.max(1, Math.floor(frequency(i - 0.5) * ratio))
        const hi = Math.min(spectrum.length, Math.ceil(frequency(i + 0.5) * ratio))
        let power = 0
        for (let j = lo; j < hi; j++) {
          const db = spectrum[j]
          peak = Math.max(peak, db)
          power += Math.pow(10, db * 0.1)
        }
        const energy = 10 * Math.log10(power / Math.max(1, hi - lo))
        live[i] = clamp((energy + 84) / 48, 0, 1.55)
      }
      const audible = audio.state === 'running' && peak > -76 && !capture?.getAudioTracks()[0]?.muted
      state = audible ? 'live' : 'quiet'
      return audible
    }
    // A circular history advances at a fixed row rate independent of the frame rate.
    const history = Array.from({ length: rows }, () => new Float32Array(bands))
    for (let j = 0; j < rows; j++) synth(history[j], -j / (input.current.rate ?? 14), input.current.bpm ?? 94)
    let head = 0,
      fraction = 0,
      orbit = 0.51,
      previousX = 0
    canvas.style.touchAction = 'pan-y'
    canvas.style.cursor = 'grab'
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        canvas.setPointerCapture(e.pointerId)
        previousX = e.clientX
      },
      { signal },
    )
    canvas.addEventListener(
      'pointermove',
      (e) => {
        if (canvas.hasPointerCapture(e.pointerId)) {
          orbit = clamp(orbit + (previousX - e.clientX) * 0.009, -0.99, 0.99)
          previousX = e.clientX
          requestDraw()
        }
      },
      { signal },
    )
    // Batch the 48 separate two-sided strips into a single indexed geometry, far to near.
    const geometry = new THREE.BufferGeometry()
    const vertices = new Float32Array(rows * bands * 2 * 3)
    const attributes = new Float32Array(rows * bands * 2 * 3)
    const index: number[] = []
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < bands; i++) {
        const k = (j * bands + i) * 2
        for (let side = 0; side < 2; side++) {
          const x = i / (bands - 1),
            age = (rows - 1 - j) / rows
          vertices[(k + side) * 3] = (x - 0.5) * 6.6
          attributes.set([x, age, side], (k + side) * 3)
        }
        if (i !== bands - 1) index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
      }
    geometry.setIndex(index)
    const positions = new THREE.BufferAttribute(vertices, 3).setUsage(THREE.DynamicDrawUsage)
    geometry.setAttribute('position', positions)
    geometry.setAttribute('band', new THREE.BufferAttribute(attributes, 3))
    const uniforms = {
      a: { value: new THREE.Color() },
      b: { value: new THREE.Color() },
      c: { value: new THREE.Color() },
      night: { value: 0 },
    }
    const material = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      uniforms,
      vertexShader: `attribute vec3 band;varying vec3 coord;varying float energy;
 void main(){
 coord=band;energy=position.y;vec3 pos=position;
 pos.y*=band.z;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
 }`,
      fragmentShader: `varying vec3 coord;varying float energy;
 uniform vec3 a,b,c;uniform float night;
 void main(){
 float x=coord.x,age=coord.y,v=coord.z;
 float ridge=1.-smoothstep(0.,max(.021,fwidth(v)*1.2),1.-v);
 float glow=exp(-9.*(1.-v));
 vec3 ink=mix(mix(a,b,smoothstep(.04,.53,x)),c,smoothstep(.48,.97,x));
 ink=mix(ink,c,.31*smoothstep(.72,1.6,energy));
 float alpha=(.087+.11*v+.31*glow+.56*ridge)*(1.-age*.47);
 // Normalize absorption per band so overlapping sheets retain a clear transmission window.
 vec3 pass=ink/max(.001,max(ink.r,max(ink.g,ink.b)));
 vec3 pigment=exp(-max(vec3(.035),1.-pass)*vec3(4.7,3.,2.85)*(1.+ridge*.67));
 pigment*=mix(vec3(.88,.95,.98),vec3(.33,.54,.78),ridge);
 vec3 luminous=ink*(.5+1.7*glow)+ridge*vec3(.17);
 gl_FragColor=vec4(mix(pigment,luminous,night),alpha);
 #include <colorspace_fragment>
 }`,
    })
    material.forceSinglePass = true
    const terrain = new THREE.Mesh(geometry, material)
    terrain.frustumCulled = false
    terrain.renderOrder = 1
    scene.add(terrain)
    const ticks: number[] = []
    for (let i = 0; i <= 64; i++) {
      const x = 6.6 * (i / 64 - 0.5)
      ticks.push(x, 0, 2.25, x, 0, i % 8 ? 2.31 : -2.25)
    }
    for (let i = 0; i <= rows; i++) {
      const z = 4.5 * (i / rows - 0.5)
      ticks.push(-3.36, 0, z, i % 8 ? -3.3 : 3.3, 0, z)
    }
    const grid = new THREE.BufferGeometry()
    grid.setAttribute('position', new THREE.Float32BufferAttribute(ticks, 3))
    const gridInk = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.23, depthWrite: false })
    scene.add(new THREE.LineSegments(grid, gridInk))
    const tickLabels = ['55 Hz', '880 Hz', '14 kHz'].map((text) => {
      const span = document.createElement('span')
      Object.assign(span.style, {
        position: 'absolute',
        font: '500 10px/1.2 ui-monospace,monospace',
        pointerEvents: 'none',
        whiteSpace: 'nowrap',
      })
      span.textContent = text
      host.append(span)
      return span
    })
    const point = new THREE.Vector3()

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
      const rate = p.rate ?? 14
      const audible = listen()
      mix = THREE.MathUtils.damp(mix, audible ? 1 : 0, audible ? 9 : 5, dt)
      fraction += dt * rate
      while (fraction >= 1) {
        fraction--
        head = (head + rows - 1) % rows
        const row = history[head]
        synth(row, t - fraction / rate, p.bpm ?? 94)
        for (let i = 0; i < bands; i++) {
          const smooth = (live[Math.max(i - 1, 0)] + live[i] * 2 + live[Math.min(i + 1, bands - 1)]) * 0.25
          row[i] += (smooth - row[i]) * mix
        }
      }
      for (let j = 0; j < rows; j++) {
        const age = rows - 1 - j,
          row = history[(age + head) % rows]
        const z = 4.5 * (0.5 - (age + fraction) / rows)
        for (let i = 0; i < bands; i++) {
          const k = (j * bands + i) * 6
          const height = 0.045 + 2.24 * Math.tanh(row[i] * (p.gain ?? 1) * 1.23)
          vertices[k + 1] = vertices[k + 4] = height
          vertices[k + 2] = vertices[k + 5] = z
        }
      }
      positions.needsUpdate = true
      const palette = palettes[p.palette ?? 'opal'][+dark]
      uniforms.a.value.setHex(palette[0])
      uniforms.b.value.setHex(palette[1])
      uniforms.c.value.setHex(palette[2])
      uniforms.night.value = +dark
      gridInk.color.setHex(dark ? 0x5fbbff : 0x1758a7)
      const tilt = THREE.MathUtils.degToRad(p.elevation ?? 31)
      const depth = 6.6 * Math.abs(Math.sin(orbit)) + 4.5 * Math.cos(orbit)
      const span = 6.6 * Math.cos(orbit) + 4.5 * Math.abs(Math.sin(orbit))
      const fit = Math.min(w / (span + 1.06), h / (depth * Math.sin(tilt) + 2.4 * Math.cos(tilt) + 0.97))
      camera.left = (-w * 0.5) / fit
      camera.right = -camera.left
      camera.top = (h * 0.5) / fit
      camera.bottom = -camera.top
      camera.position.set(
        12 * Math.sin(orbit) * Math.cos(tilt),
        0.64 + 12 * Math.sin(tilt),
        12 * Math.cos(orbit) * Math.cos(tilt),
      )
      camera.lookAt(0, 0.64, 0)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      source.style.color = dark ? '#baf5ff' : '#0d428a'
      source.style.background = dark ? '#143854a6' : '#ffffffbb'
      const status = micLabels[state][+en]
      if (source.textContent !== status) source.textContent = status
      tickLabels.forEach((label, i) => {
        point.set((i - 1) * 3.3, 0, 2.34).project(camera)
        const x = clamp(((point.x + 1) * w) / 2, 21, Math.max(21, w - 21)),
          y = clamp(((1 - point.y) * h) / 2 + 4, 4, Math.max(4, h - 16))
        label.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) translateX(-50%)'
        label.style.top = label.style.left = '0'
        label.style.color = dark ? '#9acaf5' : '#205399'
      })
      canvas.dataset.audio = state
      canvas.dataset.rows = String(rows)
      metric = rows + ' × ' + bands + (en ? ' bands' : ' 频带')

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
      const nextAction = input.current.action ?? 0
      if (input.current.runState === 'paused' || nextAction < action) stopMic()
      else if (nextAction > action) {
        if (state === 'pending' || capture) stopMic()
        else void startMic()
      }
      action = nextAction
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
      stopMic()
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
