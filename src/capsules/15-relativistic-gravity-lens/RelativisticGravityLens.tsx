'use client'
import { useRef, useLayoutEffect } from 'react'

export type RelativisticGravityLensProps = {
  theme?: 'light' | 'dark'
  runState?: 'active' | 'ambient' | 'paused'
  lang?: 'zh' | 'en'
  timeScale?: number
  maxDpr?: number
  onReady?: () => void
  onTelemetry?: (stats: { fps: number; metric: string }) => void
  radius?: number
  elevation?: number
  spin?: number
  extent?: number
  beaming?: boolean
  grid?: boolean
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

const lens = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 result;
uniform vec2 resolution;
uniform float radius,elevation,phase,outerRadius;
uniform bool dark,beaming,grid;
const float pi=3.14159265;
const float tau=6.28318531;
const float critical=2.598076211; // 3 sqrt(3) / 2 in Schwarzschild radii
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
    mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
}
float line(float d,float width,float aa){
  return 1.-smoothstep(width-aa,width+aa,abs(d));
}
float star(vec2 sphere,float density){
  vec2 p=sphere*density;
  vec2 cell=floor(p);
  vec2 v=fract(p)-vec2(hash(cell+2.),hash(cell+91.))*.72-.14;
  float s=hash(cell+27.);
  return smoothstep(.73,.998,s)*(exp(-dot(v,v)*520.)+.12*exp(-dot(v,v)*51.));
}
vec3 stars(vec3 direction){
  vec2 celestial=vec2(atan(direction.x,-direction.z),asin(clamp(direction.y,-1.,1.)));
  celestial+=vec2(.057*phase,.17);
  float dust=noise(celestial*5.+2.)*.5+noise(celestial*18.)*.35+noise(celestial*48.)*.15;
  float galaxy=exp(-6.*abs(celestial.y+.28*celestial.x-.25))*dust;
  float glints=star(celestial,26.)+star(celestial,56.)*.49;
  vec2 angle=celestial*(32./pi);
  // Suppress moiré where several latitude bands fall within one pixel.
  vec2 aa=max(fwidth(angle),vec2(.006));
  vec2 fine=max(aa*.66,vec2(.002));
  vec2 bands=abs(fract(angle+.5)-.5);
  vec2 minor=(1.-smoothstep(vec2(.009)-fine,vec2(.009)+fine,bands))*(1.-smoothstep(.09,.31,aa));
  vec2 majors=abs(fract(angle*.25+.5)-.5);
  vec2 major=(1.-smoothstep(vec2(.004)-fine*.25,vec2(.004)+fine*.25,majors))*(1.-smoothstep(.35,.91,aa));
  float marks=(1.-smoothstep(.02,.053,length(bands)))*(1.-smoothstep(.07,.36,aa.x+aa.y));
  float weight=grid?max(major.x,major.y)*.49+max(minor.x,minor.y)*.34+.66*marks:0.;
  if(dark){
    vec3 sky=vec3(.006,.01,.035)+vec3(.18,.11,.28)*galaxy;
    return sky+vec3(.84,.9,1.)*glints+vec3(.023,.036,.075)*weight;
  }
  vec3 sky=mix(vec3(.965,.992,1.),vec3(.59,.925,1.),min(1.,galaxy+.23*dust));
  return mix(sky,vec3(.015,.16,.65),clamp(.91*weight+glints,.0,1.));
}
vec4 disc(float r,vec3 position,vec3 toCamera,vec3 axis){
  // Circular geodesic speed measured by a local static observer.
  float beta=inversesqrt(2.*(r-1.));
  vec3 tangent=normalize(cross(axis,position));
  float redshift=sqrt(1.-1./r);
  float doppler=sqrt(1.-beta*beta)/(1.-beta*dot(tangent,toCamera));
  float frequency=redshift*(beaming?doppler:1.);
  float beam=frequency*frequency*frequency;
  float a=atan(dot(position,vec3(0.,axis.z,-axis.y)),position.x);
  float azimuth=a-phase*pow(5./r,1.5);
  vec2 orbit=vec2(cos(azimuth),sin(azimuth));
  float flecks=noise(orbit*2.1+vec2(6.,2.7*r))*.65+
    .35*noise(orbit*6.8+vec2(r*11.,7.));
  float eddy=noise(orbit*4.+vec2(r*1.51,.71*r));
  float filaments=.5+.5*sin(28.*r+6.*eddy+3.*flecks);
  float f=pow(filaments,2.)*.36+flecks*.83+eddy*.27;
  float envelope=smoothstep(3.,3.22,r)*(1.-smoothstep(5.,outerRadius,r));
  float inner=exp(-.26*(r-3.));
  float opacity=envelope*clamp(.6+.54*f,0.,1.);
  if(dark){
    float heat=clamp(.61*inner+.45*flecks+.56*(frequency-.86),0.,1.);
    vec3 hot=mix(vec3(1.,.085,.012),vec3(1.,.62,.16),heat);
    hot=mix(hot,vec3(1.,.96,.82),smoothstep(.55,.98,heat));
    return vec4(hot*(.43+2.9*f)*inner*(.29+1.64*beam),opacity);
  }
  vec3 material=mix(vec3(.14,.12,.77),vec3(.0,.86,.94),clamp(.35*f+.48*beam,0.,1.));
  material=mix(material,vec3(.95,1.,1.),smoothstep(.85,1.3,f)*.88);
  return vec4(material,opacity*(.21+.24*inner));
}
void main(){
  vec2 p=(uv-.5)*2.*resolution/min(resolution.x,resolution.y);
  float pixel=2./min(resolution.x,resolution.y);
  float b=max(length(p),.00001)/radius;
  vec3 lateral=vec3(p/max(length(p),.00001),0.);
  vec3 axis=vec3(0.,cos(elevation),sin(elevation));
  // A null geodesic is planar. Use u=Rs/r, phi as independent variable,
  // u'' = 3u²/2 - u, and u'(0)=Rs/impact for parallel incoming rays.
  const float h=pi/32.;
  const mat2 rotate=mat2(cos(h),sin(h),-sin(h),cos(h));
  vec2 basis=vec2(1.,0.);
  vec3 ray=vec3(0.,0.,1.);
  float u=0.,slope=1./b;
  float side=axis.z;
  bool escaped=false;
  vec4 foreground=vec4(0.);
  for(int i=0;i<108;i++){
    float halfStep=slope+.5*h*u*(1.5*u-1.);
    float nextU=u+h*halfStep;
    float nextSlope=halfStep+.5*h*nextU*(1.5*nextU-1.);
    basis=rotate*basis;
    vec3 nextRay=lateral*basis.y+vec3(0.,0.,basis.x);
    if(nextU<=0.){
      ray=normalize(mix(ray,nextRay,u/(u-nextU)));
      escaped=true;
      break;
    }
    float nextSide=dot(axis,nextRay);
    if(side*nextSide<0.){
      float f=side/(side-nextSide);
      float dist=1./mix(u,nextU,f);
      if(dist>3.&&dist<outerRadius){
        vec3 hit=normalize(mix(ray,nextRay,f));
        vec3 angular=lateral*hit.z-vec3(0.,0.,dot(hit,lateral));
        vec3 local=normalize(hit*mix(slope,nextSlope,f)-angular*sqrt(1.-1./dist)/dist);
        vec4 sampleColor=disc(dist,hit,local,axis);
        float alpha=sampleColor.a*(1.-foreground.a);
        foreground+=vec4(sampleColor.rgb*alpha,alpha);
      }
    }
    if(nextU>=1.)break;
    u=nextU;slope=nextSlope;ray=nextRay;side=nextSide;
  }
  vec3 sky=stars(ray);
  float dist=(b-critical)*radius;
  float ring=line(dist,.0035,pixel);
  float glow=exp(-abs(dist)*36.);
  float lens=clamp(b/critical,0.,1.);
  vec3 color;
  if(dark){
    color=escaped?sky:vec3(.001,.002,.008);
    color=foreground.rgb+(1.-foreground.a)*color;
    color+=vec3(1.,.34,.05)*(2.7*ring+.62*glow);
    color+=vec3(1.,.23,.03)*exp(-abs(p.y)*18.-abs(p.x)*2.)*.36*smoothstep(.95,1.,b/critical);
    color=1.-exp(-color);
  }else{
    vec3 crystal=mix(vec3(.86,.99,1.),vec3(.06,.64,.95),pow(lens,2.5));
    crystal=mix(crystal,vec3(.025,.09,.61),pow(lens,8.));
    vec3 n=vec3(lateral.xy*lens,sqrt(max(0.,1.-lens*lens)));
    vec3 shine=normalize(vec3(-.45,.46,.85));
    // The crystal is an optical illustration of the otherwise black shadow.
    vec3 skyReflection=stars(reflect(vec3(0.,0.,1.),n));
    crystal=mix(crystal,crystal*skyReflection,.76);
    crystal=mix(crystal,vec3(.1,.93,1.),.68*line(lens-.89,.02,.04));
    crystal=mix(crystal,vec3(1.),.91*pow(max(0.,dot(n,shine)),55.));
    color=escaped?foreground.rgb+(1.-foreground.a)*sky:crystal;
    color=mix(color,vec3(.01,.065,.48),min(1.,ring+.23*glow));
    color=mix(color,vec3(1.),.91*line(dist-.008,.002,pixel));
  }
  result=vec4(color,1.);
}
`
function createScene(gl: WebGL2RenderingContext, release: Release) {
  const draw = pass(gl, lens, release),
    u = draw.u
  let phase = 0,
    targetRadius = 0,
    targetElevation = 0,
    dr = 0,
    de = 0
  let previous = ''
  return {
    get metric() {
      return gl.drawingBufferWidth + '×' + gl.drawingBufferHeight
    },
    render(p: RelativisticGravityLensProps, dt: number, pointer: Probe) {
      const { radius = 0.119, elevation = 11, spin = 0.8, extent = 11, beaming = true, grid = true } = p
      if (previous !== radius + '/' + elevation) {
        dr = de = targetRadius = targetElevation = 0
        previous = radius + '/' + elevation
      }
      if (pointer.pending) {
        targetRadius = Math.max(
          0.06 - radius,
          Math.min(0.235 - radius, targetRadius + (pointer.x - pointer.lastX) * 0.23),
        )
        targetElevation = Math.max(
          2 - elevation,
          Math.min(81 - elevation, targetElevation + (pointer.y - pointer.lastY) * 95),
        )
      }
      dr += (targetRadius - dr) * (1 - Math.exp(-dt * 13))
      de += (targetElevation - de) * (1 - Math.exp(-dt * 13))
      phase += dt * spin
      draw.bind()
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
      gl.uniform2f(u('resolution'), gl.drawingBufferWidth, gl.drawingBufferHeight)
      gl.uniform1f(u('elevation'), ((elevation + de) * Math.PI) / 180)
      gl.uniform1f(u('radius'), radius + dr)
      gl.uniform1f(u('phase'), phase)
      gl.uniform1f(u('outerRadius'), extent)
      gl.uniform1i(u('beaming'), beaming ? 1 : 0)
      gl.uniform1i(u('grid'), grid ? 1 : 0)
      gl.uniform1i(u('dark'), p.theme === 'dark' ? 1 : 0)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
  }
}
export default function RelativisticGravityLens(props: RelativisticGravityLensProps = {}) {
  const ref = useRef<HTMLDivElement>(null)
  const latest = useRef(props)
  const wake = useRef(() => {})
  useLayoutEffect(() => {
    latest.current = props
  })
  useLayoutEffect(() => {
    const host = ref.current!
    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'width:100%;height:100%;display:block;touch-action:none;cursor:grab'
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
    let dragging = -1
    function grab(event: PointerEvent) {
      if (dragging !== -1 || latest.current.runState === 'paused') return
      host.setPointerCapture(event.pointerId)
      dragging = event.pointerId
      canvas.style.cursor = 'grabbing'
      move(event)
    }
    function move(event: PointerEvent) {
      if (event.pointerId !== dragging) return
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
    function leave(event: PointerEvent) {
      if (event.pointerId !== dragging) return
      if (host.hasPointerCapture(dragging)) host.releasePointerCapture(dragging)
      pointer.inside = false
      dragging = -1
      canvas.style.cursor = 'grab'
    }
    function dispose() {
      if (gl && !gl.isContextLost()) {
        gl.useProgram(null)
        for (const free of release) free()
      }
      release.length = 0
      engine = undefined
    }
    function unavailable(p: RelativisticGravityLensProps) {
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
      const dpr = Math.min(devicePixelRatio || 1, p.maxDpr ?? 2, ambient ? 1.15 : 1.75)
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
      if (paused) pointer.pending = false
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
    host.addEventListener('pointerdown', grab)
    host.addEventListener('pointerup', leave)
    host.addEventListener('pointercancel', leave)
    return () => {
      wake.current = () => {}
      resize.disconnect()
      cancelAnimationFrame(raf)
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', restored)
      host.removeEventListener('pointermove', move)
      host.removeEventListener('pointerdown', grab)
      host.removeEventListener('pointerup', leave)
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
  }, [props.radius, props.elevation, props.spin, props.extent, props.beaming, props.grid])
  return <div ref={ref} style={{ width: '100%', height: '100%' }} />
}
