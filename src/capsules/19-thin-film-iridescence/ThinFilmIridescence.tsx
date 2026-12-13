'use client'
import { useRef, useLayoutEffect } from 'react'

export type ThinFilmIridescenceProps = {
  theme?: 'light' | 'dark'
  runState?: 'active' | 'ambient' | 'paused'
  lang?: 'zh' | 'en'
  timeScale?: number
  maxDpr?: number
  onReady?: () => void
  onTelemetry?: (stats: { fps: number; metric: string }) => void
  thickness?: number
  ior?: number
  pitch?: number
  slope?: number
  brushing?: number
  rotation?: number
  engraving?: boolean
}
type Probe = { x: number; y: number; lastX: number; lastY: number; inside: boolean; pending: boolean }
const vertex = `#version 300 es
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`
type Release = Array<() => void>
function pass(gl: WebGL2RenderingContext, code: string, release: Release) {
  const program = gl.createProgram()!
  release.push(() => gl.deleteProgram(program))
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, code],
  ] as const) {
    const shader = gl.createShader(kind)!
    release.push(() => gl.deleteShader(shader))
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader) || 'Compilation failed')
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program) || 'Link failed')
  const locations = new Map<string, WebGLUniformLocation | null>()
  return {
    bind() {
      gl.useProgram(program)
    },
    u(key: string) {
      if (!locations.has(key)) locations.set(key, gl.getUniformLocation(program, key))
      return locations.get(key)!
    },
  }
}

const film = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 result;
uniform vec2 resolution,tilt;
uniform float thickness,ior,pitch,slope,brushing;
uniform bool dark,engraving;
const float tau=6.28318530718;
const vec3 wavelengths=vec3(650.,535.,455.);
float hash(vec2 p){
  vec3 c=fract(vec3(p,p.x)*.1031);
  c+=dot(c,c.yzx+33.33);
  return fract((c.x+c.y)*c.z);
}
float line(float d,float w,float aa){
  return 1.-smoothstep(w-aa,w+aa,abs(d));
}
float plate(vec2 p){
  vec2 d=abs(p)-vec2(1.055,.623);
  return length(max(d,0.))+min(max(d.x,d.y),0.)-.119;
}
// Coherent sum of all round trips through the dielectric coating.
vec3 airy(float r01,float r12,vec3 phase){
  float product=r01*r12;
  vec3 crossTerm=2.*product*phase;
  return (r01*r01+r12*r12+crossTerm)/(1.+product*product+crossTerm);
}
vec3 reflectance(float ci){
  // Air / variable-index coating / high-index optical substrate.
  float ns=2.42;
  float sin2=max(0.,1.-ci*ci);
  float ct=sqrt(1.-sin2/(ior*ior));
  float cb=sqrt(1.-sin2/(ns*ns));
  float path=2.*ior*thickness*ct;
  vec3 phase=cos(tau*path/wavelengths);
  float s01=(ci-ior*ct)/(ci+ior*ct);
  float s12=(ior*ct-ns*cb)/(ior*ct+ns*cb);
  float p01=(ior*ci-ct)/(ior*ci+ct);
  float p12=(ns*ct-ior*cb)/(ns*ct+ior*cb);
  return .5*(airy(s01,s12,phase)+airy(p01,p12,phase));
}
// The minimum barycentric coordinate is a piecewise-linear pyramid.
// Its three analytic gradients give the facets of each triangular prism.
vec2 prism(vec2 p,out float groove){
  vec2 f=fract(vec2(p.x-.57735027*p.y,1.15470054*p.y)/pitch);
  float signY=1.;
  if(f.x+f.y>1.){f=1.-f;signY=-1.;}
  vec3 bary=vec3(f,1.-f.x-f.y);
  float h=min(min(bary.x,bary.y),bary.z);
  groove=1.-smoothstep(.0,.06,h);
  vec2 grad=bary.x==h?vec2(.8660254,-.5):bary.y==h?vec2(0.,1.):vec2(-.8660254,-.5);
  return signY*grad;
}
float brushedLobe(vec3 normal,vec3 eye,vec3 light,vec3 tangent){
  vec3 h=normalize(eye+light);
  vec3 y=normalize(cross(normal,tangent));
  vec3 x=cross(y,normal);
  float a=dot(h,x)/.061,b=dot(h,y)/.51;
  return exp(-(a*a+b*b)/max(.01,dot(h,normal)*dot(h,normal)));
}
vec3 coat(vec2 p,vec3 eye,float edge,float px){
  float r=length(p);
  vec2 radial=r>.00001?p/r:vec2(1.,0.);
  float angle=atan(radial.y,radial.x);
  vec2 tangent=vec2(-radial.y,radial.x);
  float dial=engraving?1.-smoothstep(.498,.506,r):0.;
  float rim=1.-smoothstep(.0,.045,-edge);
  float groove;
  vec2 facets=prism(p,groove);
  float sector=floor(angle*12./tau+.5)*tau/12.;
  vec2 cut=vec2(cos(sector),sin(sector));
  vec2 bezel=normalize(max(abs(p)-vec2(1.055,.623),0.)*sign(p)+vec2(.0001));
  vec2 gradient=p*.41+slope*facets;
  float cell=fract(angle*12./tau+.5)-.5;
  vec2 crystal=cut*mix(.92,.45,step(.0,cell))+tangent*cell*.46;
  gradient=mix(gradient,mix(crystal,.27*radial,smoothstep(.33,.36,r)),dial);
  gradient=mix(gradient,1.2*bezel,rim);
  // Concentric machining in the medallion, linear brush on the substrate.
  vec2 brush=mix(vec2(1.,0.),tangent,dial);
  float grain=hash(vec2(floor(mix(p.y,r,dial)*820.),floor(p.x*2.)));
  gradient+=brushing*(grain-.5)*.035*vec2(-brush.y,brush.x);
  vec3 n=normalize(vec3(gradient,1.));
  float ci=clamp(dot(eye,n),.035,1.);
  vec3 spectrum=reflectance(ci);
  vec3 tint=sqrt(clamp(spectrum*5.1,0.,1.));
  vec3 reflected=reflect(-eye,n);
  float softbox=exp(-pow(abs(reflected.x+reflected.y*.41+.34)*5.5,2.));
  softbox+=.74*exp(-pow(abs(reflected.x+reflected.y*.41-.69)*8.,2.));
  vec3 lamp=normalize(vec3(-.48,.54,.85));
  float brushed=brushedLobe(n,eye,lamp,vec3(brush,0.))+
    .8*brushedLobe(n,eye,normalize(vec3(.61,-.47,.93)),vec3(brush,0.));
  float glint=pow(max(0.,dot(reflected,lamp)),78.);
  float fresnel=pow(1.-ci,4.);
  float value=.71+.23*max(0.,dot(n,lamp))+.12*brushing*(grain-.5)-.085*groove*(1.-dial);
  float tick=line(fract(angle*112./tau+.5)-.5,.091,.058);
  float major=pow(.5+.5*cos(angle*28.),8.);
  float ring=line(r-.48,.004,px)+line(r-.35,.004,px)+line(r-.389,.002,px);
  ring+=tick*line(r-.435,.018+.026*major,px);
  float scale=line(fract((p.x+.01)*19.)-.5,.063,.055)*line(abs(p.y)-.625,.018+.016*cos(p.x*29.85),px);
  float engravingMask=engraving?clamp(ring+scale*step(abs(p.x),.96),0.,1.):0.;
  float outlines=line(edge+.043,.0038,px)+.54*line(edge+.062,.002,px);
  vec3 color;
  if(dark){
    color=tint*(value*.67+.57*softbox+.8*brushed*brushing);
    color+=vec3(.54,.81,1.)*(.47*glint+.42*fresnel+.7*engravingMask);
    color+=vec3(.75,.86,1.)*.6*outlines;
  }else{
    color=mix(tint*value,vec3(.965,.99,1.),min(.95,.06+.5*softbox+.72*brushed*brushing+.57*glint));
    color=mix(color,vec3(.038,.105,.43),min(.9,.59*engravingMask+.46*outlines+.73*fresnel));
  }
  return color;
}
void main(){
  float zoom=max(1.,1.43*resolution.y/resolution.x);
  vec2 p=zoom*(uv-.5)*2.*resolution/resolution.y;
  // Perspective ray / rotating plate intersection in a local orthonormal frame.
  vec3 t=vec3(cos(tilt.x),0.,-sin(tilt.x));
  vec3 b=vec3(sin(tilt.x)*sin(tilt.y),cos(tilt.y),cos(tilt.x)*sin(tilt.y));
  vec3 n=cross(t,b);
  vec3 camera=vec3(0.,0.,4.7);
  vec3 ray=normalize(vec3(p,-4.7));
  vec3 hit=camera-ray*dot(camera,n)/min(-.04,dot(ray,n));
  vec2 local=vec2(dot(t,hit),dot(b,hit));
  vec3 eye=-vec3(dot(ray,t),dot(ray,b),dot(ray,n));
  float px=1.5*zoom/resolution.y;
  float edge=plate(local);
  float shadow=plate(local+vec2(-.045,.073));
  vec3 background;
  if(dark){
    background=vec3(.009,.016,.044)+vec3(.1,.15,.40)*exp(-3.8*abs(edge));
  }else{
    background=mix(vec3(.967,.985,1.),vec3(.15,.28,.73),exp(-max(0.,shadow)*13.)*.23);
  }
  if(edge>px){
    result=vec4(background,1.);
    return;
  }
  vec3 color=coat(local,eye,edge,px);
  result=vec4(mix(color,background,smoothstep(-px,px,edge)),1.);
}
`
function createScene(gl: WebGL2RenderingContext, release: Release) {
  const draw = pass(gl, film, release),
    u = draw.u
  let phase = 0,
    x = 0.25,
    y = 0.22
  return {
    get metric() {
      return gl.drawingBufferWidth + '×' + gl.drawingBufferHeight
    },
    render(p: ThinFilmIridescenceProps, dt: number, pointer: Probe) {
      const {
        thickness = 785,
        ior = 1.53,
        pitch = 205,
        slope = 0.31,
        brushing = 0.82,
        rotation = 0.78,
        engraving = true,
      } = p
      phase += dt * rotation
      const tracking = pointer.inside && p.runState !== 'ambient'
      const tx = tracking ? 1.46 * (pointer.x - 0.5) : 0.51 * Math.sin(phase + 0.55)
      const ty = tracking ? 1.12 * (0.5 - pointer.y) : 0.33 * Math.cos(0.68 * phase)
      x += (tx - x) * (1 - Math.exp(-dt * 9))
      y += (ty - y) * (1 - Math.exp(-dt * 9))
      draw.bind()
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
      gl.uniform2f(u('resolution'), gl.drawingBufferWidth, gl.drawingBufferHeight)
      gl.uniform2f(u('tilt'), x, y)
      gl.uniform1f(u('thickness'), Math.max(150, Math.min(800, thickness)))
      gl.uniform1f(u('ior'), Math.max(1.01, ior))
      gl.uniform1f(u('pitch'), Math.max(20, pitch) * 0.001)
      gl.uniform1f(u('slope'), slope)
      gl.uniform1f(u('brushing'), brushing)
      gl.uniform1i(u('engraving'), engraving ? 1 : 0)
      gl.uniform1i(u('dark'), p.theme === 'dark' ? 1 : 0)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
  }
}
export default function ThinFilmIridescence(props: ThinFilmIridescenceProps = {}) {
  const ref = useRef<HTMLDivElement>(null)
  const latest = useRef(props)
  const wake = useRef(() => {})
  useLayoutEffect(() => {
    latest.current = props
  })
  useLayoutEffect(() => {
    const host = ref.current!
    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'width:100%;height:100%;display:block;touch-action:pan-y;cursor:crosshair'
    host.append(canvas)
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      depth: false,
      antialias: false,
      preserveDrawingBuffer: true,
    })
    const release: Release = []
    let engine: ReturnType<typeof createScene> | undefined
    let fallback: HTMLCanvasElement | undefined
    let last = 0,
      sample = 0,
      frames = 0,
      raf = 0,
      next = 0,
      width = 0,
      height = 0
    const pointer = { x: 0.5, y: 0.5, lastX: 0.5, lastY: 0.5, inside: false, pending: false }
    function move(event: PointerEvent) {
      if (latest.current.runState === 'paused') return
      const r = host.getBoundingClientRect()
      const x = (event.clientX - r.left) / r.width,
        y = 1 - (event.clientY - r.top) / r.height
      if (!pointer.pending || !pointer.inside) {
        pointer.lastX = pointer.inside ? pointer.x : x
        pointer.lastY = pointer.inside ? pointer.y : y
      }
      pointer.x = x
      pointer.y = y
      pointer.inside = pointer.pending = true
    }
    function leave() {
      pointer.inside = false
    }
    function dispose() {
      if (gl && !gl.isContextLost()) {
        gl.useProgram(null)
        for (const free of release) free()
      }
      release.length = 0
      engine = undefined
    }
    function unavailable(p: ThinFilmIridescenceProps) {
      const first = !fallback
      if (!fallback) {
        fallback = document.createElement('canvas')
        fallback.style.cssText = canvas.style.cssText
        canvas.replaceWith(fallback)
      }
      fallback.width = canvas.width
      fallback.height = canvas.height
      const ctx = fallback.getContext('2d')!
      const dark = p.theme === 'dark',
        w = fallback.width,
        h = fallback.height
      ctx.fillStyle = dark ? '#0c1424' : '#f6faff'
      ctx.fillRect(0, 0, w, h)
      ctx.textAlign = 'center'
      ctx.fillStyle = dark ? '#96ddff' : '#204096'
      ctx.font = '600 ' + Math.min(w / 24, h / 10) + 'px system-ui'
      ctx.fillText(p.lang === 'en' ? 'WebGL2 unavailable' : 'WebGL2 渲染暂不可用', w * 0.5, h * 0.52)
      if (first) p.onReady?.()
    }
    function frame(now: number) {
      raf = 0
      if (!width || !height) return
      const p = latest.current
      const ambient = p.runState === 'ambient',
        paused = p.runState === 'paused'
      const dpr = Math.min(devicePixelRatio || 1, p.maxDpr ?? 2, ambient ? 1.25 : 2)
      const w = Math.max(1, Math.round(width * dpr)),
        h = Math.max(1, Math.round(height * dpr))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      if (!gl || gl.isContextLost()) {
        unavailable(p)
        return
      }
      if (!paused) raf = requestAnimationFrame(frame)
      if (ambient && now + 0.5 < next) return
      next = ambient ? Math.max(now + 1, next + 1000 / 30) : 0
      const first = !engine
      if (!engine) {
        try {
          engine = createScene(gl, release)
          fallback?.replaceWith(canvas)
          fallback = undefined
        } catch {
          dispose()
          cancelAnimationFrame(raf)
          if (!gl.isContextLost()) unavailable(p)
          return
        }
      }
      const dt =
        last && !paused
          ? Math.min(0.065, (now - last) / 1000) * Math.max(0, Math.min(3, p.timeScale ?? 1))
          : 0
      if (ambient || paused) pointer.pending = false
      engine.render(p, dt, pointer)
      pointer.pending = false
      last = paused ? 0 : now
      if (first) p.onReady?.()
      if (paused) sample = frames = 0
      else if (first || !sample) {
        sample = performance.now()
        frames = 0
      } else {
        frames++
        if (now - sample >= 500) {
          p.onTelemetry?.({ fps: Math.round((frames * 1000) / (now - sample)), metric: engine.metric })
          sample = now
          frames = 0
        }
      }
    }
    wake.current = () => {
      cancelAnimationFrame(raf)
      last = next = 0
      raf = requestAnimationFrame(frame)
    }
    const resize = new ResizeObserver(([{ contentRect: r }]) => {
      if (width && height && r.height && Math.abs(width / height - r.width / r.height) > 0.03) dispose()
      width = r.width
      height = r.height
      wake.current()
    })
    resize.observe(host)
    function lost(event: Event) {
      event.preventDefault()
      cancelAnimationFrame(raf)
      last = next = 0
      release.length = 0
      engine = undefined
      unavailable(latest.current)
    }
    function restored() {
      wake.current()
    }
    canvas.addEventListener('webglcontextlost', lost)
    canvas.addEventListener('webglcontextrestored', restored)
    host.addEventListener('pointermove', move)
    host.addEventListener('pointerdown', move)
    host.addEventListener('pointerleave', leave)
    host.addEventListener('pointercancel', leave)
    return () => {
      wake.current = () => {}
      resize.disconnect()
      cancelAnimationFrame(raf)
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', restored)
      host.removeEventListener('pointermove', move)
      host.removeEventListener('pointerdown', move)
      host.removeEventListener('pointerleave', leave)
      host.removeEventListener('pointercancel', leave)
      dispose()
      if (gl && !gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext()
      canvas.width = canvas.height = 1
      fallback?.remove()
      canvas.remove()
    }
  }, [])
  useLayoutEffect(() => wake.current(), [props.runState, props.theme, props.lang, props.maxDpr])
  useLayoutEffect(() => {
    if (props.runState === 'paused') wake.current()
  }, [props.thickness, props.ior, props.pitch, props.slope, props.brushing, props.rotation, props.engraving])
  return <div ref={ref} style={{ width: '100%', height: '100%' }} />
}
