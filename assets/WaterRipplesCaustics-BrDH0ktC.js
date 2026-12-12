const e=`'use client'
import { useRef, useLayoutEffect } from 'react'

export type WaterRipplesCausticsProps = {
  theme?: 'light' | 'dark'
  runState?: 'active' | 'ambient' | 'paused'
  lang?: 'zh' | 'en'
  timeScale?: number
  maxDpr?: number
  onReady?: () => void
  onTelemetry?: (stats: { fps: number; metric: string }) => void
  speed?: number
  loss?: number
  amplitude?: number
  depth?: number
  ior?: number
  rainfall?: number
  showGrid?: boolean
}
type Probe = { x: number; y: number; lastX: number; lastY: number; inside: boolean; pending: boolean }
const vertex = \`#version 300 es
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}\`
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
// Test both members of each pair at the requested grid size. Some drivers
// expose color-buffer support but only accept four-channel half floats.
function allocate(gl: WebGL2RenderingContext, w: number, h: number, release: Release) {
  const formats: number[] = []
  if (gl.getExtension('EXT_color_buffer_float')) {
    formats.push(gl.RG16F, gl.RGBA16F)
  } else if (gl.getExtension('EXT_color_buffer_half_float')) {
    formats.push(gl.RGBA16F)
  }
  formats.push(gl.RGBA8)
  gl.disable(gl.DITHER)
  for (const format of formats) {
    const rollback: Release = []
    try {
      const make = () => {
        const texture = gl.createTexture()!,
          fbo = gl.createFramebuffer()!
        rollback.push(() => {
          gl.deleteFramebuffer(fbo)
          gl.deleteTexture(texture)
        })
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h)
        // WebGL2 includes linear filtering for half floats. The PDE itself
        // uses integer texelFetch; interpolation is only used for display.
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
          throw Error('FBO format unavailable')
        return { texture, fbo }
      }
      let read = make(),
        write = make()
      const packed = format === gl.RGBA8
      ;(gl.canvas as HTMLCanvasElement).dataset.storage = packed
        ? 'rgba8'
        : format === gl.RGBA16F
          ? 'rgba16f'
          : 'rg16f'
      release.push(...rollback)
      return {
        packed,
        step() {
          gl.viewport(0, 0, w, h)
          gl.bindFramebuffer(gl.FRAMEBUFFER, write.fbo)
          gl.bindTexture(gl.TEXTURE_2D, read.texture)
          gl.drawArrays(gl.TRIANGLES, 0, 3)
          ;[read, write] = [write, read]
        },
        display() {
          gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
          gl.bindFramebuffer(gl.FRAMEBUFFER, null)
          gl.bindTexture(gl.TEXTURE_2D, read.texture)
          gl.drawArrays(gl.TRIANGLES, 0, 3)
        },
      }
    } catch {
      for (const free of rollback) free()
      if (gl.isContextLost()) break
    }
  }
  throw Error('No renderable surface')
}

const fieldHeader = (packed: boolean) => \`#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 uv;
out vec4 result;
uniform sampler2D state;
uniform vec2 extent;
uniform bool dark;
\${packed ? '#define FIXED_POINT' : ''}
// Preserve two 16-bit fields in the four normalized channels. Decoding is
// affine, so bilinear interpolation remains valid on either side of a carry.
#ifdef FIXED_POINT
vec4 encode(vec2 value){
  vec2 q=clamp(floor(value*16383.+32768.+.5),0.,65535.);
  vec2 high=floor(q/256.);
  return vec4(high,q-high*256.)/255.;
}
vec2 decode(vec4 v){return ((v.xy*256.+v.zw)*255.-32768.)/16383.;}
#else
vec4 encode(vec2 value){return vec4(value,0.,1.);}
vec2 decode(vec4 v){return v.xy;}
#endif
vec2 sampleCell(ivec2 offset){
  ivec2 ij=ivec2(gl_FragCoord.xy)+offset;
  return decode(texelFetch(state,clamp(ij,ivec2(0),textureSize(state,0)-1),0));
}
float segmentDistance(vec2 p,vec2 a,vec2 b){
  vec2 d=b-a;
  return length(p-a-d*clamp(dot(p-a,d)/max(dot(d,d),1e-8),0.,1.));
}
\`
const evolve = \`
uniform float speed,loss,amplitude;
uniform bool init;
uniform vec3 rain;
uniform vec4 path;

vec2 wavePacket(float r,float radius){
  float q=r-radius;
  float envelope=exp(-q*q*244.)*.185;
  return envelope*vec2(cos(97.*q),.31*sin(97.*q));
}
void main(){
  vec2 p=(uv-.5)*extent;
  if(init){
    vec2 packet=wavePacket(length(p-vec2(-.32,.12)),.19);
    packet+=wavePacket(length(p-vec2(.34,-.1)),.265);
    packet+=wavePacket(length(p-vec2(.03,.34)),.134);
    result=encode(amplitude*packet);
    return;
  }
  vec2 f=sampleCell(ivec2(0));
  float lap=sampleCell(ivec2(1,0)).r+sampleCell(ivec2(-1,0)).r+
    sampleCell(ivec2(0,1)).r+sampleCell(ivec2(0,-1)).r-4.*f.x;
  // Symplectic Euler on height and vertical velocity. speed stays below
  // the 2D CFL limit 1/sqrt(2). A sponge layer damps wall reflections.
  float dist=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
  float decay=(1.-loss)*mix(.87,1.,smoothstep(0.,.063,dist));
  float velocity=(f.y+speed*speed*lap)*decay;
  float rr=length(p-rain.xy)/.024;
  float drop=(1.-rr*rr)*exp(-rr*rr)*rain.z;
  float wake=segmentDistance(p,path.xy,path.zw)/.016;
  float push=min(1.,length(path.zw-path.xy)*80.);
  velocity-=amplitude*(.92*drop+(.035+.094*push)*(1.-wake*wake)*exp(-wake*wake));
  result=encode(clamp(vec2((f.x+velocity)*.999,velocity),-1.92,1.92));
}
\`

const optics = \`
uniform float depth,eta,time;
uniform bool showGrid;
const float tau=6.283185307;
float h(vec2 st){return decode(texture(state,st)).r;}
vec3 normalAt(vec2 st){
  vec2 stepUV=1./vec2(textureSize(state,0));
  vec2 e=vec2(stepUV.x,0.),n=vec2(0.,stepUV.y);
  return normalize(vec3(h(st-e)-h(st+e),h(st-n)-h(st+n),1.3));
}
vec2 footprint(vec2 st,vec3 sun){
  vec3 transmitted=refract(sun,normalAt(st),1./eta);
  return transmitted.xy/max(.1,-transmitted.z)*depth;
}
float line(float dist,float width,float aa){
  return 1.-smoothstep(width-aa,width+aa,abs(dist));
}
float hex(vec2 v){
  return max(abs(v.y),dot(abs(v),vec2(.8660254,.5)));
}
vec3 tile(vec2 p,float px){
  float r=length(p);
  float angle=atan(p.y,p.x);
  vec2 lattice=abs(fract(p*10.+.5)-.5)*.1;
  float minor=line(min(lattice.x,lattice.y),.00135,px);
  vec2 major=abs(fract(p*2.+.5)-.5)*.5;
  float axes=line(min(major.x,major.y),.0021,px);
  float marks=line(length(lattice),.003,px);
  float ticks=line(fract(angle*64./tau+.5)-.5,.058,.04)
    *line(r-.245,.006+.007*pow(.5+.5*cos(16.*angle),6.),px);
  float deck=showGrid?(.34*minor+.35*marks+.42*axes)*smoothstep(.215,.23,r):0.;
  float frame=line(r-.216,.0025,px)+.48*line(r-.208,.001,px)+.75*ticks;
  float band=hex(p);
  float logo=line(band-.122,.024,px)+line(band-.057,.027,px);
  float facet=.56+.4*cos(floor(angle*3./3.14159)*1.0472+.4);
  vec3 base=dark?vec3(.014,.055,.125):vec3(.93,.995,1.);
  vec3 cyan=dark?vec3(.05,.89,1.):vec3(.013,.52,.77);
  vec3 sapphire=dark?vec3(.32,.45,1.):vec3(.03,.16,.77);
  base=mix(base,cyan,clamp(.85*deck+.63*frame,0.,1.));
  base=mix(base,mix(cyan,sapphire,facet),clamp(logo,0.,1.));
  return base;
}
void main(){
  vec2 p=(uv-.5)*extent;
  float px=.71*fwidth(p.x);
  vec3 n=normalAt(uv);
  vec3 eye=normalize(vec3(.16*p,-1.));
  vec3 view=refract(eye,n,1./eta);
  vec2 floorP=p+view.xy/max(.12,-view.z)*depth;
  vec3 c=tile(floorP,px);
  // A finite solar disk projected into the water. Concentration depends on
  // the Jacobian of the ray footprint. The identity term is the flat floor.
  vec3 sun=normalize(vec3(.25+.09*cos(time*.32),-.23,-1.));
  vec2 cell=1./vec2(textureSize(state,0));
  vec2 dx=(footprint(uv+vec2(cell.x,0.),sun)-footprint(uv-vec2(cell.x,0.),sun))/(2.*cell.x*extent.x);
  vec2 dy=(footprint(uv+vec2(0.,cell.y),sun)-footprint(uv-vec2(0.,cell.y),sun))/(2.*cell.y*extent.y);
  float divergence=dx.x+dy.y;
  float area=abs(1.+divergence+dx.x*dy.y-dy.x*dx.y);
  float focus=clamp(1./sqrt(.024+area*area)-.88,0.,4.);
  float edge=clamp(max(area-1.,0.)*.44,0.,.78);
  float wave=clamp(length(n.xy)*4.7,0.,1.);
  float fresnel=.022+.978*pow(clamp(1.-dot(-eye,n),0.,1.),5.);
  vec3 reflected=reflect(eye,n);
  vec3 source=normalize(vec3(-.24,.26,1.));
  float sparkle=pow(max(0.,dot(source,reflected)),110.);
  float shade=pow(max(0.,dot(source,reflected)),9.);
  if(dark){
    c+=vec3(.017,.31,.94)*(.22+wave*.91+shade*.2);
    c+=vec3(.07,.92,1.)*(focus*.35+sparkle);
    c+=vec3(.31,.12,.74)*edge;
  }else{
    float thickness=depth/max(.2,-view.z);
    c*=exp(-vec3(.98,.18,.036)*thickness);
    c=mix(c,vec3(.013,.28,.83),min(.8,.49*wave+.51*edge));
    c=mix(c,vec3(.005,.13,.4),clamp(1.7*fresnel,0.,1.));
    c=mix(c,vec3(1.),min(.99,focus*.28+sparkle*.94));
  }
  result=vec4(c,1.);
}
\`

function createScene(gl: WebGL2RenderingContext, release: Release) {
  const aspect = Math.min(3, Math.max(0.33, gl.drawingBufferWidth / gl.drawingBufferHeight))
  const ex = Math.max(1, aspect),
    ey = Math.max(1, 1 / aspect)
  const w = Math.round(208 * ex),
    h = Math.round(208 * ey)
  const grid = allocate(gl, w, h, release)
  const physics = pass(gl, fieldHeader(grid.packed) + evolve, release)
  const display = pass(gl, fieldHeader(grid.packed) + optics, release)
  let start = true,
    time = 0,
    budget = 0,
    drip = 0,
    seed = 8217
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const stroke = [-5, -5, -5, -5]
  return {
    metric: w + '×' + h,
    render(p: WaterRipplesCausticsProps, dt: number, pointer: Probe) {
      const {
        speed = 0.52,
        loss = 0.007,
        amplitude = 0.94,
        depth = 0.33,
        ior = 1.333,
        rainfall = 3.5,
        showGrid = true,
      } = p
      budget += dt * 150
      let steps = start ? 1 : Math.floor(budget)
      if (!start) budget -= steps
      if (pointer.pending) {
        if (stroke[0] === -5) {
          stroke[0] = (pointer.lastX - 0.5) * ex
          stroke[1] = (pointer.lastY - 0.5) * ey
        }
        stroke[2] = (pointer.x - 0.5) * ex
        stroke[3] = (pointer.y - 0.5) * ey
      }
      physics.bind()
      const u = physics.u
      gl.uniform2f(u('extent'), ex, ey)
      gl.uniform1f(u('speed'), Math.max(0.1, Math.min(0.68, speed)))
      gl.uniform1f(u('loss'), loss)
      gl.uniform1f(u('amplitude'), amplitude)
      for (let i = 0; i < steps; i++) {
        gl.uniform1i(u('init'), start ? 1 : 0)
        if (!start) {
          time += 1 / 150
          drip -= rainfall / 150
        }
        if (!start && rainfall > 0 && drip <= 0) {
          gl.uniform3f(
            u('rain'),
            (random() - 0.5) * ex * 0.81,
            (random() - 0.5) * ey * 0.81,
            0.76 + 0.47 * random(),
          )
          drip += 0.72 + 0.59 * random()
        } else gl.uniform3f(u('rain'), -5, -5, 0)
        gl.uniform4fv(u('path'), stroke)
        grid.step()
        start = false
        stroke.fill(-5)
      }
      display.bind()
      gl.uniform2f(display.u('extent'), ex, ey)
      gl.uniform1f(display.u('time'), time)
      gl.uniform1f(display.u('depth'), depth)
      gl.uniform1f(display.u('eta'), Math.max(1.001, ior))
      gl.uniform1i(display.u('showGrid'), showGrid ? 1 : 0)
      gl.uniform1i(display.u('dark'), p.theme === 'dark' ? 1 : 0)
      grid.display()
    },
  }
}
export default function WaterRipplesCaustics(props: WaterRipplesCausticsProps = {}) {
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
    function unavailable(p: WaterRipplesCausticsProps) {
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
      fallback?.remove()
      canvas.remove()
    }
  }, [])
  useLayoutEffect(() => wake.current(), [props.runState, props.theme, props.lang, props.maxDpr])
  useLayoutEffect(() => {
    if (props.runState === 'paused') wake.current()
  }, [props.speed, props.loss, props.amplitude, props.depth, props.ior, props.rainfall, props.showGrid])
  return <div ref={ref} style={{ width: '100%', height: '100%' }} />
}
`;export{e as default};
