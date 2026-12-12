const e=`'use client'
import { useRef, useLayoutEffect } from 'react'

export type ReactionDiffusionTuringProps = {
  theme?: 'light' | 'dark'
  runState?: 'active' | 'ambient' | 'paused'
  lang?: 'zh' | 'en'
  timeScale?: number
  maxDpr?: number
  onReady?: () => void
  onTelemetry?: (stats: { fps: number; metric: string }) => void
  feed?: number
  kill?: number
  diffusionU?: number
  diffusionV?: number
  steps?: number
  brush?: number
  relief?: number
  seed?: 'coral' | 'mitosis' | 'maze'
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
    if (gl.getExtension('OES_texture_float_linear')) formats.push(gl.RG32F)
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
        : format === gl.RG32F
          ? 'rg32f'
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
  vec2 q=clamp(floor(value*65535.+0.+.5),0.,65535.);
  vec2 high=floor(q/256.);
  return vec4(high,q-high*256.)/255.;
}
vec2 decode(vec4 v){return ((v.xy*256.+v.zw)*255.-0.)/65535.;}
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
const advance = \`
uniform bool init;
uniform int seed;
uniform vec2 diffusion,rates;
uniform float dt,brush;
uniform vec4 path;
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
    mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
}
// Different inoculation patterns. Only this first pass is procedural.
vec2 initial(vec2 p){
  vec2 w=p*9.5;
  vec2 q=w+1.4*vec2(noise(w*.9+2.),noise(w*.92+17.));
  float mask;
  if(seed==1){
    vec2 cell=floor(w);
    vec2 center=.28+.44*vec2(hash(cell),hash(cell+61.));
    float r=length(fract(w)-center);
    mask=(1.-smoothstep(.23,.32,r))*step(.16,hash(cell-26.));
  }else{
    float n=noise(q*1.28+9.);
    float thickness=seed==0?.13:.16;
    mask=1.-smoothstep(thickness-.04,thickness,abs(n-.5));
    if(seed==0)mask*=smoothstep(.14,.52,noise(.61*w+10.));
  }
  float v=mask*(.32+.18*hash(gl_FragCoord.xy));
  return vec2(1.-1.55*v,v);
}
void main(){
  vec2 p=(uv-.5)*extent;
  if(init){result=encode(initial(p));return;}
  vec2 c=sampleCell(ivec2(0));
  vec2 axis=sampleCell(ivec2(1,0))+sampleCell(ivec2(-1,0))+
    sampleCell(ivec2(0,1))+sampleCell(ivec2(0,-1));
  vec2 corners=sampleCell(ivec2(1,1))+sampleCell(ivec2(-1,1))+
    sampleCell(ivec2(1,-1))+sampleCell(ivec2(-1,-1));
  vec2 lap=.2*axis+.05*corners-c;
  float u=c.x,v=c.y,uvv=u*v*v;
  vec2 reaction=vec2(rates.x*(1.-u)-uvv,uvv-(rates.x+rates.y)*v);
  c+=dt*(diffusion*lap+reaction);
  float d=segmentDistance(p,path.xy,path.zw);
  float ink=1.-smoothstep(.55*brush,brush,d);
  c=mix(c,vec2(.25,.5),ink);
  result=encode(clamp(c,0.,1.));
}
\`
const shade = \`
uniform float relief;
float heightAt(vec2 st){return decode(texture(state,st)).g;}
void main(){
  vec2 pixel=1./vec2(textureSize(state,0));
  vec2 e=vec2(pixel.x,0.),n=vec2(0.,pixel.y);
  vec2 c=decode(texture(state,uv));
  float l=heightAt(uv-e),r=heightAt(uv+e);
  float b=heightAt(uv-n),t=heightAt(uv+n);
  float v=c.g;
  vec3 normal=normalize(vec3(relief*vec2(l-r,b-t),1.));
  vec3 light=normalize(vec3(-.6,.73,.72));
  float diffuse=dot(normal,light);
  vec3 reflected=reflect(vec3(0.,0.,-1.),normal);
  float spec=pow(max(dot(light,reflected),0.),16.);
  float rim=pow(max(dot(normal,normalize(vec3(.7,-.58,.4))),0.),6.);
  float ink=smoothstep(.004,.29,v);
  float peak=smoothstep(.26,.42,v);
  float gradient=1.-normal.z;
  vec3 color;
  if(dark){
    vec3 water=vec3(.018,.027,.105);
    vec3 mantle=mix(vec3(.30,.045,.88),vec3(.04,.89,1.),smoothstep(.20,.37,v));
    color=mix(water,mantle,ink)*(.77+.23*diffuse);
    color+=vec3(.15,.28,.37)*peak+vec3(.57,.13,.62)*rim;
    color+=vec3(.63,1.,1.)*(.22*gradient*ink+.96*spec);
  }else{
    vec3 porcelain=vec3(.98,.987,.963);
    vec3 cobalt=mix(vec3(.04,.17,.66),vec3(.015,.69,.78),peak);
    float glaze=smoothstep(.07,.25,v);
    color=mix(porcelain,cobalt,glaze);
    color*=.83+.26*diffuse-.12*gradient;
    color+=vec3(.085,.21,.26)*rim+vec3(.95,.995,1.)*.76*spec;
  }
  result=vec4(color,1.);
}
\`

function createScene(gl: WebGL2RenderingContext, release: Release) {
  const aspect = Math.min(3, Math.max(0.33, gl.drawingBufferWidth / gl.drawingBufferHeight))
  const ex = Math.max(1, aspect),
    ey = Math.max(1, 1 / aspect)
  const w = Math.round(176 * ex),
    h = Math.round(176 * ey)
  const grid = allocate(gl, w, h, release)
  const solve = pass(gl, fieldHeader(grid.packed) + advance, release)
  const display = pass(gl, fieldHeader(grid.packed) + shade, release)
  let previous = ''
  return {
    metric: w + '×' + h,
    render(p: ReactionDiffusionTuringProps, dt: number, pointer: Probe) {
      const {
        feed = 0.0545,
        kill = 0.062,
        diffusionU = 0.98,
        diffusionV = 0.49,
        steps = 10,
        brush = 0.045,
        relief = 4.1,
        seed = 'coral',
      } = p
      const reset = previous !== seed
      previous = seed
      if (reset || dt > 0) {
        solve.bind()
        const u = solve.u
        gl.uniform2f(u('extent'), ex, ey)
        gl.uniform2f(u('diffusion'), diffusionU, diffusionV)
        gl.uniform2f(u('rates'), feed, kill)
        gl.uniform1f(u('brush'), brush)
        gl.uniform1i(u('seed'), seed === 'mitosis' ? 1 : seed === 'maze' ? 2 : 0)
        if (reset) {
          gl.uniform1i(u('init'), 1)
          grid.step()
          gl.uniform1i(u('init'), 0)
        }
        const count = reset ? 48 : Math.max(8, Math.min(12, Math.round(steps)))
        gl.uniform1f(u('dt'), reset ? 1 : Math.min(1, dt * 30))
        if (pointer.pending) {
          gl.uniform4f(
            u('path'),
            (pointer.lastX - 0.5) * ex,
            (pointer.lastY - 0.5) * ey,
            (pointer.x - 0.5) * ex,
            (pointer.y - 0.5) * ey,
          )
        } else gl.uniform4f(u('path'), -5, -5, -5, -5)
        for (let i = 0; i < count; i++) {
          grid.step()
          if (i === 0 && pointer.pending) gl.uniform4f(u('path'), -5, -5, -5, -5)
        }
      }
      display.bind()
      gl.uniform1f(display.u('relief'), relief)
      gl.uniform1i(display.u('dark'), p.theme === 'dark' ? 1 : 0)
      grid.display()
    },
  }
}
export default function ReactionDiffusionTuring(props: ReactionDiffusionTuringProps = {}) {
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
    function unavailable(p: ReactionDiffusionTuringProps) {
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
  }, [
    props.feed,
    props.kill,
    props.diffusionU,
    props.diffusionV,
    props.steps,
    props.brush,
    props.relief,
    props.seed,
  ])
  return <div ref={ref} style={{ width: '100%', height: '100%' }} />
}
`;export{e as default};
