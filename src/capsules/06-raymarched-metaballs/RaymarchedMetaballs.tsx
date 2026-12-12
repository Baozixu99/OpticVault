'use client'
import { useRef, useLayoutEffect } from 'react'

export type RaymarchedMetaballsProps = {
  theme?: 'light' | 'dark'
  runState?: 'active' | 'ambient' | 'paused'
  timeScale?: number
  maxDpr?: number
  lang?: 'zh' | 'en'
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
  vec3 ice=mix(vec3(.015,.11,.28),tint,.52);
  vec3 violet=vec3(.58,.32,.94);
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
  c+=vec3(.88,.96,1.)*(2.4*key+.86*strip+1.7*rim+1.15*sheen);
  return c;
}

vec3 transmit(vec3 ray,vec3 n,vec3 exitN,float index){
  vec3 inside=refract(ray,n,1./index);
  vec3 outside=refract(inside,-exitN,index);
  if(dot(outside,outside)<.001) return .7*studio(reflect(inside,exitN));
  return min(studio(outside),vec3(1.6));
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
  // March inside the solid once, sharing the exit normal across the three
  // wavelengths. The different incident and exit angles split the channels.
  vec3 inside=refract(ray,n,1./ior);
  float travel=.004;
  for(int i=0;i<22;i++){
    float d=-field(p+travel*inside);
    if(d<.0005)break;
    travel+=d;
  }
  vec3 exitN=normal(p+travel*inside);
  vec3 colors=vec3(transmit(ray,n,exitN,ior-dispersion).r,
                   transmit(ray,n,exitN,ior).g,
                   transmit(ray,n,exitN,ior+dispersion).b);
  vec3 body=colors*exp(-travel*(1.-tint)*.42);
  body+=.11*vec3(.36,.94,1.)*smoothstep(.1,.8,-n.y);
  vec3 c=mix(body,light,.18+.82*fresnel);
  c+=max(light-1.,0.)*.42;
  c*=smoothstep(-.12,.41,facing)*.79+.21;
  c+=vec3(.08,.34,.51)*exp(-40.*abs(.34-facing));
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
  float unit=2.45/min(resolution.x,resolution.y);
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
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader) || 'Crystal shader compilation failed')
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program) || 'Crystal program link failed')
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
      gl.uniform1f(loc.ior, props.ior ?? 1.38)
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
    if (!gl) {
      const message = document.createElement('span')
      message.textContent = 'WebGL2'
      canvas.replaceWith(message)
      return () => message.remove()
    }
    let program = crystalProgram(gl)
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
      const rect = canvas.getBoundingClientRect()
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
      if (!width || !height || gl!.isContextLost()) return
      const options = current.current
      const paused = options.runState === 'paused',
        ambient = options.runState === 'ambient'
      if (!paused) raf = requestAnimationFrame(frame)
      if (ambient && now + 0.5 < deadline) return
      deadline = ambient ? Math.max(now + 16, deadline + 1000 / 30) : 0
      const dpr = Math.min(window.devicePixelRatio, options.maxDpr ?? (ambient ? 1.25 : 2))
      const w = Math.max(1, Math.round(width * dpr)),
        h = Math.max(1, Math.round(height * dpr))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      const dt = paused || !last ? 0 : Math.min(0.05, (now - last) * 0.001) * (options.timeScale ?? 1)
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
      program.draw(balls, options)
      if (!sample) sample = now
      if (!paused) {
        frames++
        if (now - sample >= 500) {
          options.onTelemetry?.({ fps: Math.round((frames * 1000) / (now - sample)), metric: '8 SDF' })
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
      cancelAnimationFrame(raf)
    }
    const restore = () => {
      program = crystalProgram(gl)
      wake.current()
    }
    canvas.addEventListener('webglcontextlost', lost)
    canvas.addEventListener('webglcontextrestored', restore)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerdown', move)
    canvas.addEventListener('pointerleave', leave)
    return () => {
      cancelAnimationFrame(raf)
      resize.disconnect()
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', restore)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerdown', move)
      canvas.removeEventListener('pointerleave', leave)
      program.dispose()
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      canvas.remove()
    }
  }, [])
  useLayoutEffect(() => wake.current(), [props.runState, props.maxDpr, props.theme])
  useLayoutEffect(() => {
    if (props.runState === 'paused') wake.current()
  }, [props.runState, props.tint, props.fusion, props.dispersion, props.ior, props.excursion])
  return <div ref={root} style={{ width: '100%', height: '100%' }} />
}
