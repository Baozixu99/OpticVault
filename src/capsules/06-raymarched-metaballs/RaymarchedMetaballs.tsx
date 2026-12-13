'use client'
import { useRef, useLayoutEffect } from 'react'

export type RaymarchedMetaballsProps = {
  theme?: 'light' | 'dark'
  runState?: 'active' | 'ambient' | 'paused'
  timeScale?: number
  maxDpr?: number
  lang?: 'zh' | 'en'
  onReady?: () => void
  onTelemetry?: (stats: { fps: number; metric: string }) => void
  excursion?: number
  fusion?: number
  ior?: number
  dispersion?: number
  tint?: string
}

const vertex = `#version 300 es
void main(){
  vec2 corners = vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(2.*corners-1.,0.,1.);
}`

const fragment = `#version 300 es
precision highp float;
uniform vec4 spheres[8];
uniform bool dark;
uniform float fusion,ior,dispersion;
uniform vec3 tint;
uniform vec2 resolution;
out vec4 frag;

float smin(float a,float b,float k){
  float h=max(k-abs(a-b),0.)/k;
  return min(a,b)-h*h*k*.25;
}
float field(vec3 p){
  float d=length(p-spheres[0].xyz)-spheres[0].w;
  for(int i=1;i<5;i++){
    d=smin(d,length(p-spheres[i].xyz)-spheres[i].w,fusion);
  }
  for(int i=5;i<8;i++){
    d=smin(d,length(p-spheres[i].xyz)-spheres[i].w,.07);
  }
  return d;
}

vec3 normal(vec3 p){
  const vec2 e=vec2(1.,-1.)*.0009;
  return normalize(e.xyy*field(p+e.xyy)+e.yyx*field(p+e.yyx)
                  +e.yxy*field(p+e.yxy)+e.xxx*field(p+e.xxx));
}

// Rectangular softboxes in a directional environment. A black flag just below
// the horizon defines a fine contrast edge even on the light studio backdrop.
float panel(vec2 q,vec2 size,float blur){
  vec2 d=abs(q)-size;
  return 1.-smoothstep(-blur,blur,max(d.x,d.y));
}
vec3 studio(vec3 d){
  float h=d.y+.28*d.x-.24*d.z;
  vec3 ice=mix(vec3(.005,.07,.32),tint,.62);
  vec3 violet=vec3(.5,.19,1.);
  vec3 foil=mix(ice,violet,smoothstep(-.6,.9,d.x));
  vec3 c;
  if(dark){
    c=mix(vec3(.009,.017,.055),foil*.65,smoothstep(-.2,.8,h));
    c+=vec3(.05,.85,1.)*exp(-13.*abs(h+.36))*smoothstep(-.5,.8,-d.x);
    c+=vec3(1.,.09,.55)*exp(-9.*abs(h-.45))*smoothstep(.05,.75,d.x);
    c+=foil*exp(-8.*abs(h+.72));
  }else{
    c=mix(vec3(.95,.97,1.),foil*.92,smoothstep(-.82,-.15,h));
    c=mix(c,vec3(.04,.08,.24),smoothstep(-.22,-.065,h));
    c=mix(c,vec3(.99,1.,1.),smoothstep(-.07,.28,h));
    c=mix(c,vec3(.29,.48,.93),smoothstep(.53,1.,h));
    c+=vec3(.09,.44,.52)*exp(-8.*abs(h+.33))*smoothstep(-.6,.85,-d.x);
    c+=vec3(.56,.22,.11)*exp(-11.*abs(h-.02))*smoothstep(-.3,.7,d.x);
  }
  vec2 left=vec2(.78*d.x+.63*d.y,.63*d.x-.78*d.y);
  float key=panel(left-vec2(-.05,-.78),vec2(.42,.08),.048);
  float strip=panel(left-vec2(-.05,-.63),vec2(.415,.017),.019);
  float rim=panel(vec2(d.z+.015,d.y+.09*d.x),vec2(.11,.59),.024)*smoothstep(.25,.68,d.x);
  float sheen=panel(vec2(d.x+.2,d.y+.86),vec2(.34,.029),.024);
  // The barn doors cut dark lines into the broad key. A pair of opposing
  // gel lights creates cyan and violet catchlights across the curved edges.
  float door=panel(left-vec2(-.05,-.675),vec2(.43,.022),.018);
  float edge=panel(vec2(d.z-.17,d.y+.09*d.x),vec2(.025,.58),.014)*smoothstep(.25,.68,d.x);
  float rail=panel(vec2(d.z+.27,d.y-.18*d.x),vec2(.095,.37),.035)*smoothstep(.3,.72,-d.x);
  c=mix(c,vec3(.009,.024,.13),door*.93);
  c+=vec3(.88,.96,1.)*(2.65*key+.96*strip+1.95*rim+1.15*sheen);
  c+=vec3(.27,.07,1.2)*edge+vec3(.04,.92,1.15)*rail;
  return c;
}

// Trace to the air interface along this specific wavelength. The signed
// distance inside is negative; use its magnitude as a conservative step.
float exitSurface(vec3 p,vec3 rd) {
  float distanceInside=.003;
  for(int i=0;i<22;i++){
    float d=-field(p+distanceInside*rd);
    if(d<.0004)break;
    distanceInside+=d;
  }
  return distanceInside;
}
vec3 transmit(vec3 ray,vec3 p,vec3 n,float index){
  vec3 inside=refract(ray,n,1./index);
  float travel=exitSurface(p,inside);
  vec3 exitP=p+inside*travel;
  vec3 exitN=normal(exitP);
  vec3 outside=refract(inside,-exitN,index);
  // Follow one total internal reflection to a second exit point. The tint
  // depends on the total optical path, including the reflected leg.
  if(dot(outside,outside)<.001) {
    inside=reflect(inside,exitN);
    float second=exitSurface(exitP,inside);
    travel+=second;
    exitN=normal(exitP+second*inside);
    outside=refract(inside,-exitN,index);
    if(dot(outside,outside)<.001)outside=reflect(inside,exitN);
  }
  return min(studio(outside),vec3(1.55))*exp(-travel*(1.-tint)*.55);
}

vec3 surface(vec3 ray,vec3 p,vec3 n){
  float facing=clamp(dot(n,-ray),0.,1.);
  float f0=(ior-1.)/(ior+1.);
  float fresnel=f0*f0+(1.-f0*f0)*pow(1.-facing,5.);
  vec3 reflected=reflect(ray,n);
  vec3 light=studio(reflected);
  if(dark){
    vec3 phase=vec3(0.,2.1,4.2);
    vec3 interference=.5+.5*cos((4.+180.*dispersion)*facing+2.*n.x+phase);
    vec3 coat=mix(tint,interference,.74);
    vec3 c=light*mix(coat,vec3(1.),.58+fresnel*.42);
    c+=coat*pow(1.-facing,2.)*1.2+tint*.075;
    return c;
  }
  // Separate Snell paths (red to blue) resolve curved entry and exit faces.
  vec3 body = transmit(ray,p,n,ior);
  if(dispersion>0.){
    body.r=transmit(ray,p,n,max(1.001,ior-dispersion)).r;
    body.b=transmit(ray,p,n,ior+dispersion).b;
  }
  body+=.11*vec3(.36,.94,1.)*smoothstep(.1,.8,-n.y);
  vec3 c=mix(body,light,.18+.82*fresnel);
  c+=max(light-1.,0.)*.42;
  c*=smoothstep(-.08,.38,facing)*.74+.26;
  c+=vec3(.06,.23,.43)*exp(-43.*abs(.32-facing));
  return c;
}

vec3 backdrop(vec2 q){
  float shadow=0., halo=0.;
  for(int i=0;i<5;i++){
    vec4 ball=spheres[i];
    vec2 d=q-ball.xy;
    float r=length(d)/ball.w;
    halo+=exp(-4.*abs(r-1.));
    shadow+=exp(-2.3*dot(d+vec2(-.04,.16),d+vec2(-.04,.16))/(ball.w*ball.w));
  }
  if(dark)return vec3(.047,.078,.141)+.13*tint*halo;
  return mix(vec3(.965,.98,1.),tint,.24*min(1.,shadow)+.08*halo);
}

void main(){
  vec2 q=(gl_FragCoord.xy*2.-resolution)/min(resolution.x,resolution.y);
  vec3 o=vec3(q,1.3),ray=vec3(0.,0.,-1.);
  float t=0.,closest=1.,nearest=0.;
  float unit=max(.00055,2.45/min(resolution.x,resolution.y));
  for(int i=0;i<58;i++){
    float d=field(o+ray*t);
    if(d<closest){closest=d;nearest=t;}
    if(d<.0004||t>2.5) break;
    t+=d;
  }
  vec3 c=backdrop(q);
  if(closest<unit){
    vec3 p=o+nearest*ray;
    vec3 n=normal(p);
    if(closest>.0004) n=normalize(vec3(n.xy,.022));
    c=mix(c,surface(ray,p,n),1.-smoothstep(.0004,unit,closest));
  }
  frag=vec4(c,1.);
}`
function crystalProgram(gl: WebGL2RenderingContext) {
  const program = gl.createProgram()!
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const message = gl.getShaderInfoLog(shader)
      gl.deleteShader(shader)
      gl.deleteProgram(program)
      throw Error(message || 'Crystal shader compilation failed')
    }
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const message = gl.getProgramInfoLog(program)
    gl.deleteProgram(program)
    throw Error(message || 'Crystal program link failed')
  }
  gl.useProgram(program)
  const uniform = (name: string) => gl.getUniformLocation(program, name)
  const loc = {
    spheres: uniform('spheres[0]'),
    dark: uniform('dark'),
    resolution: uniform('resolution'),
    fusion: uniform('fusion'),
    ior: uniform('ior'),
    dispersion: uniform('dispersion'),
    tint: uniform('tint'),
  }
  return {
    draw(spheres: Float32Array, props: RaymarchedMetaballsProps) {
      const w = gl.drawingBufferWidth,
        h = gl.drawingBufferHeight
      const color = parseInt((props.tint ?? '#3978ff').slice(1), 16)
      gl.viewport(0, 0, w, h)
      gl.uniform2f(loc.resolution, w, h)
      gl.uniform4fv(loc.spheres, spheres)
      gl.uniform1i(loc.dark, props.theme === 'dark' ? 1 : 0)
      gl.uniform1f(loc.fusion, Math.max(0.001, props.fusion ?? 0.3))
      gl.uniform1f(loc.ior, Math.max(1.01, props.ior ?? 1.38))
      gl.uniform1f(loc.dispersion, props.dispersion ?? 0.019)
      gl.uniform3f(loc.tint, (color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    dispose() {
      gl.useProgram(null)
      gl.deleteProgram(program)
    },
  }
}

// The low-resolution CPU fallback uses the same signed-distance field and
// moving centers. A single refracted ray samples a compact studio environment.
function softwareCrystal(canvas: HTMLCanvasElement) {
  canvas.dataset.storage = 'cpu'
  const out = canvas.getContext('2d')!
  const layer = document.createElement('canvas'),
    ctx = layer.getContext('2d')!
  let image: ImageData
  const { sqrt, max, min, abs, exp } = Math
  function environment(x: number, y: number, z: number, c: number, dark: boolean, tint: number) {
    const a = 0.72 * x + 0.69 * y,
      b = 0.72 * y - 0.69 * x,
      h = y + 0.28 * x - 0.24 * z
    const panel = abs(a) < 0.47 && (abs(b - 0.81) < 0.09 || abs(b - 0.63) < 0.023)
    if (panel || (abs(z + 0.05) < 0.11 && x > 0.45)) return 1.95
    return dark
      ? tint * (0.25 + exp(-7 * abs(h + 0.4))) + (c === 1 ? 0.16 : 0.8) * exp(-11 * abs(h - 0.4))
      : h < -0.13
        ? 0.26 + tint * 0.6
        : h < 0.015
          ? 0.05 + tint * 0.18
          : h > 0.66
            ? 0.35 + tint * 0.8
            : 0.96
  }
  return {
    draw(s: Float32Array, p: RaymarchedMetaballsProps) {
      const res = min(1, 110 / min(canvas.width, canvas.height), 255 / max(canvas.width, canvas.height))
      const w = max(1, Math.round(canvas.width * res)),
        h = max(1, Math.round(canvas.height * res)),
        scale = min(w, h)
      if (!image || w !== layer.width || h !== layer.height) {
        layer.width = w
        layer.height = h
        image = ctx.createImageData(w, h)
      }
      const color = parseInt((p.tint ?? '#3978ff').slice(1), 16)
      const tint = [(color >> 16) & 255, (color >> 8) & 255, color & 255].map((v) => v / 255)
      const dark = p.theme === 'dark',
        fusion = max(0.001, p.fusion ?? 0.3),
        bg = dark ? [12, 20, 36] : [246, 250, 255]
      function field(x: number, y: number, z: number) {
        let d = 10
        for (let i = 0; i < 32; i += 4) {
          const dist = sqrt((x - s[i]) ** 2 + (y - s[i + 1]) ** 2 + (z - s[i + 2]) ** 2) - s[i + 3]
          const blend = i < 20 ? fusion : 0.07
          d = min(d, dist) - max(0, blend - abs(d - dist)) ** 2 / (4 * blend)
        }
        return d
      }
      const pixels = image.data
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const x = (2 * i - w) / scale,
            y = (h - 2 * j) / scale,
            index = 4 * (i + j * w)
          let z = 1.3,
            dist = 1
          for (let n = 0; n < 30 && z > -0.85; n++) {
            dist = field(x, y, z)
            if (dist < 0.002) break
            z -= dist
          }
          pixels[index + 3] = 255
          if (dist > 0.003) {
            for (let k = 0; k < 3; k++) pixels[index + k] = bg[k]
            continue
          }
          const dx = field(x + 0.003, y, z) - field(x - 0.003, y, z),
            dy = field(x, y + 0.003, z) - field(x, y - 0.003, z),
            dz = field(x, y, z + 0.003) - field(x, y, z - 0.003)
          const len = max(0.00001, sqrt(dx * dx + dy * dy + dz * dz))
          const nx = dx / len,
            ny = dy / len,
            nz = max(0, dz / len),
            fresnel = 0.13 + 0.87 * (1 - nz) ** 5
          for (let k = 0; k < 3; k++) {
            const r = max(1.01, (p.ior ?? 1.38) + (p.dispersion ?? 0.019) * (k - 1))
            const a = nz / r - sqrt(1 - (1 - nz * nz) / (r * r))
            const body =
              environment(nx * a, ny * a, nz * a - 1 / r, k, dark, tint[k]) * (0.67 + 0.33 * tint[k])
            const light = environment(2 * nx * nz, 2 * ny * nz, 2 * nz * nz - 1, k, dark, tint[k])
            pixels[index + k] =
              255 *
              (dark
                ? 0.78 * light + fresnel * tint[k]
                : (body * (1 - fresnel) + light * fresnel + max(0, light - 1) * 0.5) *
                  min(1, 0.28 + nz * 1.8))
          }
        }
      ctx.putImageData(image, 0, 0)
      out.drawImage(layer, 0, 0, canvas.width, canvas.height)
    },
    dispose() {
      layer.width = layer.height = 0
    },
  }
}
export default function RaymarchedMetaballs(props: RaymarchedMetaballsProps = {}) {
  const root = useRef<HTMLDivElement>(null)
  const current = useRef(props)
  const wake = useRef<() => void>(() => {})
  useLayoutEffect(() => {
    current.current = props
  })
  useLayoutEffect(() => {
    const host = root.current!
    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'width:100%;height:100%;display:block;cursor:crosshair;touch-action:pan-y'
    host.append(canvas)
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      preserveDrawingBuffer: true,
    })
    let surface = canvas
    let program: ReturnType<typeof crystalProgram> | undefined
    function initialize() {
      if (gl && !gl.isContextLost()) {
        try {
          program = crystalProgram(gl)
          if (surface !== canvas) {
            surface.replaceWith(canvas)
            surface = canvas
          }
          return
        } catch {
          // Reduced or unsupported fragment shader limits still get an SDF.
        }
      }
      const fallback = document.createElement('canvas')
      fallback.style.cssText = canvas.style.cssText
      surface.replaceWith(fallback)
      surface = fallback
      program = softwareCrystal(surface)
    }
    const balls = new Float32Array(32)
    const { sin, cos } = Math
    let x = 0.35,
      y = 0.1,
      targetX = 0,
      targetY = 0,
      tracking = false
    let width = 0,
      height = 0,
      raf = 0,
      last = 0,
      deadline = 0,
      sample = 0,
      frames = 0,
      t = 0
    function move(event: PointerEvent) {
      const rect = host.getBoundingClientRect()
      const scale = Math.min(rect.width, rect.height)
      targetX = (2 * (event.clientX - rect.left) - rect.width) / scale
      targetY = (rect.height - 2 * (event.clientY - rect.top)) / scale
      tracking = true
    }
    const leave = () => {
      tracking = false
    }
    function frame(now: number) {
      raf = 0
      if (!width || !height) return
      const options = current.current
      const paused = options.runState === 'paused',
        ambient = options.runState === 'ambient'
      if (!paused) raf = requestAnimationFrame(frame)
      const limited = ambient || surface !== canvas
      if (limited && now + 0.5 < deadline) return
      deadline = limited ? Math.max(now + 16, deadline + 1000 / 30) : 0
      const dpr = Math.min(window.devicePixelRatio, options.maxDpr ?? (ambient ? 1.25 : 2))
      const w = Math.max(1, Math.round(width * dpr)),
        h = Math.max(1, Math.round(height * dpr))
      const first = !program
      if (first) initialize()
      if (surface.width !== w || surface.height !== h) {
        surface.width = w
        surface.height = h
      }
      const dt =
        paused || !last
          ? 0
          : Math.min(0.05, (now - last) * 0.001) * Math.max(0, Math.min(4, options.timeScale ?? 1))
      last = now
      t += dt
      const k = options.excursion ?? 1
      const ease = 1 - Math.exp(-dt * 10)
      x += ((tracking && !ambient ? targetX : 0.33 + 0.22 * k * sin(t * 1.37)) - x) * ease
      y += ((tracking && !ambient ? targetY : 0.02 + 0.26 * k * cos(t * 0.95)) - y) * ease
      const spread = Math.min(1.08, Math.max(0.72, (width / height - 0.46) / 0.94))
      balls.set([
        -0.23 * spread,
        0.025 + 0.1 * sin(t * 1.3),
        0.06 * cos(t),
        0.49,
        x,
        y,
        0.23,
        0.385,
        (-0.56 + 0.24 * k * cos(1.1 * t + 1.8)) * spread,
        0.33 + 0.19 * k * sin(0.96 * t + 0.7),
        -0.09,
        0.26,
        (0.7 + 0.18 * k * sin(t * 0.93 + 0.1)) * spread,
        -0.3 + 0.23 * k * cos(t * 1.2 + 2.1),
        -0.08,
        0.245,
        (-0.51 + 0.26 * k * sin(1.42 * t)) * spread,
        -0.34 + 0.2 * k * sin(t * 1.26 + 3.9),
        -0.025,
        0.215,
        (-0.98 + 0.15 * sin(0.91 * t)) * spread,
        -0.16 + 0.27 * sin(1.27 * t),
        0.08,
        0.079,
        (0.67 + 0.32 * cos(t * 0.84)) * spread,
        0.4 + 0.23 * sin(t * 0.85),
        0.11,
        0.115,
        (0.025 + 0.15 * sin(1.14 * t)) * spread,
        0.7 + 0.07 * cos(1.41 * t),
        -0.05,
        0.053,
      ])
      program!.draw(balls, options)
      if (first) options.onReady?.()
      if (paused) frames = sample = 0
      else if (!sample || first) {
        sample = performance.now()
        frames = 0
      } else {
        frames++
        if (now - sample >= 500) {
          options.onTelemetry?.({
            fps: Math.round((frames * 1000) / (now - sample)),
            metric: surface === canvas ? '8 SDF' : 'CPU 8 SDF',
          })
          frames = 0
          sample = now
        }
      }
    }
    wake.current = () => {
      cancelAnimationFrame(raf)
      last = deadline = 0
      raf = requestAnimationFrame(frame)
    }
    const resize = new ResizeObserver(([{ contentRect: r }]) => {
      width = r.width
      height = r.height
      wake.current()
    })
    resize.observe(host)
    const lost = (event: Event) => {
      event.preventDefault()
      if (surface === canvas) program = undefined
      wake.current()
    }
    const restore = () => {
      program?.dispose()
      program = undefined
      wake.current()
    }
    canvas.addEventListener('webglcontextlost', lost)
    canvas.addEventListener('webglcontextrestored', restore)
    host.addEventListener('pointermove', move)
    host.addEventListener('pointerdown', move)
    host.addEventListener('pointerleave', leave)
    host.addEventListener('pointercancel', leave)
    return () => {
      cancelAnimationFrame(raf)
      resize.disconnect()
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', restore)
      host.removeEventListener('pointermove', move)
      host.removeEventListener('pointerdown', move)
      host.removeEventListener('pointerleave', leave)
      host.removeEventListener('pointercancel', leave)
      wake.current = () => {}
      program?.dispose()
      if (gl && !gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext()
      canvas.width = canvas.height = 1
      surface.remove()
      canvas.remove()
    }
  }, [])
  useLayoutEffect(() => wake.current(), [props.runState, props.maxDpr, props.theme])
  useLayoutEffect(() => {
    if (props.runState === 'paused') wake.current()
  }, [props.runState, props.tint, props.fusion, props.dispersion, props.ior, props.excursion])
  return <div ref={root} style={{ width: '100%', height: '100%' }} />
}
