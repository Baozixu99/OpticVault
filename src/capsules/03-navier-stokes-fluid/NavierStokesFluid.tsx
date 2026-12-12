'use client'
import { useLayoutEffect, useRef } from 'react'

export type NavierStokesFluidProps = {
  theme?: 'light' | 'dark'
  runState?: 'active' | 'ambient' | 'paused'
  timeScale?: number
  maxDpr?: number
  lang?: 'zh' | 'en'
  onTelemetry?: (stats: { fps: number; metric: string }) => void
  vorticity?: number
  jetSpeed?: number
  persistence?: number
  radius?: number
  jets?: boolean
}

const vertex = `#version 300 es
out vec2 uv;
void main(){
  uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(uv*2.-1.,0.,1.);
}`

const fragment = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 uv;
out vec4 outColor;
uniform sampler2D field, aux;
uniform vec2 cell, extent;
uniform vec4 brush, jetA, jetB;
uniform vec3 pigment;
uniform float dt, strength, radius, decay, enabled;
uniform bool dark;
#define dx vec2(cell.x,0.)
#define dy vec2(0.,cell.y)
#define p ((uv-.5)*extent)
vec2 rot(vec2 v){ return vec2(-v.y,v.x); }
float sq(vec2 v){ return dot(v,v); }
float tip(){
  vec2 d = brush.zw - brush.xy;
  float k = clamp(dot(p-brush.xy,d)/max(1e-8, sq(d)),0.,1.);
  return exp(-sq(p-brush.xy-k*d)/(radius*radius));
}
`
// An analytic pair of counterweighted vortices supplies an already developed
// initial condition, including when the canvas is rebuilt after hibernation.
const passes = {
  startVelocity: `void main(){
    vec2 a = p + vec2(.18,.035), b = p-vec2(.18,.035);
    outColor = vec4(4.5*(rot(a)*exp(-sq(a)*13.)+rot(b)*exp(-sq(b)*13.)),0.,1.);
  }`,
  startDye: `void main(){
    vec2 q = p + .025*vec2(sin(8.*p.y),cos(8.*p.x));
    float side = q.x>0.?1.:-1.;
    vec2 d = q*side-vec2(.195,.02);
    float r = length(d);
    float a = atan(d.y,d.x)+14.*sqrt(r+.015)+.22*sin(24.*d.y);
    float f = sin(a) + .22*sin(2.*a+1.) + .13*sin(5.*a-.2);
    float ink = smoothstep(0.,.1,abs(q.x))*exp(-r*r*12.)*(.12 + 1.6*exp(-3.*f*f)+.28*pow(.5+.5*cos(8.*a),4.));
    vec3 c = mix(vec3(.03,.85,0.),vec3(.05,0.,1.),smoothstep(-.09,.09,p.x));
    outColor = vec4(ink*mix(c,vec3(1.,.03,.02),smoothstep(-.35,.45,side*cos(a)+.3*sin(3.*a))),1.);
  }`,
  transport: `void main(){
    vec2 v = texture(field,uv).xy;
    v = texture(field,uv - v*dt/extent).xy * exp(-.35*dt);
    v += enabled*dt*32.*(jetA.zw*exp(-sq(p-jetA.xy)*165.)+jetB.zw*exp(-sq(p-jetB.xy)*165.));
    vec2 gesture = brush.zw-brush.xy;
    v += 11.*gesture*tip()/max(1.,length(gesture)*8.);
    outColor = vec4(v,0.,1.);
  }`,
  curl: `void main(){
    float omega = texture(field,uv+dx).y - texture(field,uv-dx).y
                - texture(field,uv+dy).x + texture(field,uv-dy).x;
    outColor = vec4(.5*omega,0.,0.,1.);
  }`,
  confine: `void main(){
    vec2 grad = vec2(abs(texture(aux,uv+dx).x)-abs(texture(aux,uv-dx).x),
                     abs(texture(aux,uv+dy).x)-abs(texture(aux,uv-dy).x));
    vec2 f = -rot(grad)/(length(grad)+1e-5)*texture(aux,uv).x;
    vec2 v = texture(field,uv).xy + f*dt*strength;
    v *= smoothstep(vec2(0.),vec2(.035),min(uv,1.-uv));
    outColor = vec4(v/max(1.,length(v)*.65),0.,1.);
  }`,
  // Backward divergence and forward gradient compose to the five-point Laplacian.
  divergence: `void main(){
    vec2 v = texture(field,uv).xy;
    float div = v.x - texture(field,uv-dx).x + v.y - texture(field,uv-dy).y;
    outColor = vec4(div,0.,0.,1.);
  }`,
  jacobi: `void main(){
    float sum = texture(field,uv-dx).x + texture(field,uv+dx).x
              + texture(field,uv-dy).x + texture(field,uv+dy).x;
    outColor = vec4(.25*(sum-texture(aux,uv).x),0.,0.,1.);
  }`,
  project: `void main(){
    vec2 grad = vec2(texture(aux,uv+dx).x,texture(aux,uv+dy).x)-texture(aux,uv).x;
    outColor = vec4(texture(field,uv).xy-grad,0.,1.);
  }`,
  // Trace the pigment through the projected velocity with a midpoint step.
  dye: `void main(){
    vec2 mid = uv - .5*dt*texture(aux,uv).xy/extent;
    vec2 src = uv - dt*texture(aux,mid).xy/extent;
    vec3 ink = texture(field,src).rgb*decay;
    vec3 a = mix(vec3(.02,1.,0.),vec3(1.,.02,0.),pigment.x);
    vec3 b = mix(vec3(.1,0.,1.),vec3(1.,0.,.15),pigment.y);
    ink += enabled*dt*15.*(a*exp(-sq(p-jetA.xy)*420.)+b*exp(-sq(p-jetB.xy)*420.));
    ink += pigment*1.25*tip();
    outColor = vec4(min(ink,vec3(4.)),1.);
  }`,
  display: `void main(){
    vec3 dye = texture(field,uv).rgb;
    float rho = dot(dye,vec3(1.));
    vec3 c = dye/max(.001,rho);
    vec2 stepUV=1./vec2(textureSize(field,0));
    vec2 a=vec2(stepUV.x,0.), b=vec2(0.,stepUV.y);
    float gx=dot(texture(field,uv+a).rgb-texture(field,uv-a).rgb,vec3(1.));
    float gy=dot(texture(field,uv+b).rgb-texture(field,uv-b).rgb,vec3(1.));
    float ridge=clamp(.46*length(vec2(gx,gy)),0.,.75);
    float density = pow(rho,.78) + ridge;
    vec3 color;
    if (dark){
      vec3 plasma = c.r*vec3(.22,.21,1.) + c.g*vec3(0.,1.,1.2) + c.b*vec3(1.,.035,.63);
      color = vec3(.047,.078,.141)+1.-exp(-density*plasma*1.45);
      color += ridge*vec3(.45,.65,.9);
    } else {
      vec3 absorb = c.r*vec3(2.45,1.48,.06) + c.g*vec3(3.3,.22,.12) + c.b*vec3(.075,2.3,.45);
      color = vec3(.965,.98,1.)*exp(-density*absorb) + ridge*.11;
    }
    outColor = vec4(color,1.);
  }`,
}

function createTunnel(gl: WebGL2RenderingContext, aspect: number, longSide: number) {
  function shader(type: number, code: string) {
    const result = gl.createShader(type)!
    gl.shaderSource(result, code)
    gl.compileShader(result)
    if (!gl.getShaderParameter(result, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(result) || 'Fluid shader compilation failed')
    return result
  }
  const vs = shader(gl.VERTEX_SHADER, vertex)
  const programs = new Map<string, WebGLProgram>()
  const locations = new Map<string, WebGLUniformLocation | null>()
  let key = ''
  function use(name: keyof typeof passes) {
    key = name
    let program = programs.get(name)
    if (!program) {
      const fs = shader(gl.FRAGMENT_SHADER, fragment + passes[name])
      program = gl.createProgram()!
      gl.attachShader(program, vs)
      gl.attachShader(program, fs)
      gl.linkProgram(program)
      gl.deleteShader(fs)
      if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        throw Error(gl.getProgramInfoLog(program) || 'Fluid program link failed')
      programs.set(name, program)
      gl.useProgram(program)
      gl.uniform1i(u('field'), 0)
      gl.uniform1i(u('aux'), 1)
      gl.uniform2f(u('cell'), 1 / width, 1 / height)
      gl.uniform2f(u('extent'), ex, ey)
    } else gl.useProgram(program)
  }
  function u(name: string) {
    const id = key + name
    if (!locations.has(id)) locations.set(id, gl.getUniformLocation(programs.get(key)!, name))
    return locations.get(id)!
  }
  const ex = Math.max(1, aspect),
    ey = Math.max(1, 1 / aspect)
  const size = longSide > 500 ? 148 : 96
  const width = Math.round(size * ex),
    height = Math.round(size * ey)
  const scale = Math.min(4, Math.max(3, Math.ceil(longSide / Math.max(width, height))))
  const buffers: { tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number }[] = []
  function buffer(channels: number) {
    const tex = gl.createTexture()!,
      fbo = gl.createFramebuffer()!
    const w = width * (channels === 4 ? scale : 1),
      h = height * (channels === 4 ? scale : 1)
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texStorage2D(gl.TEXTURE_2D, 1, channels === 4 ? gl.RGBA16F : channels === 2 ? gl.RG16F : gl.R16F, w, h)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw Error('Floating-point render target unavailable')
    const target = { tex, fbo, w, h }
    buffers.push(target)
    return target
  }
  type Buffer = ReturnType<typeof buffer>
  function bind(index: number, b?: Buffer) {
    gl.activeTexture(gl.TEXTURE0 + index)
    gl.bindTexture(gl.TEXTURE_2D, b?.tex ?? null)
  }
  function draw(out: Buffer | null, field?: Buffer, aux?: Buffer) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, out?.fbo ?? null)
    gl.viewport(0, 0, out?.w ?? gl.drawingBufferWidth, out?.h ?? gl.drawingBufferHeight)
    bind(0, field)
    bind(1, aux)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  function pair(channels: number) {
    let read = buffer(channels),
      write = buffer(channels)
    return {
      get front() {
        return read
      },
      update(aux?: Buffer) {
        draw(write, read, aux)
        ;[read, write] = [write, read]
      },
    }
  }
  const velocity = pair(2),
    pressure = pair(1),
    ink = pair(4),
    scratch = buffer(1)
  use('startVelocity')
  draw(velocity.front)
  use('startDye')
  draw(ink.front)
  let time = 0
  return {
    metric: `${width}×${height}`,
    tick(props: NavierStokesFluidProps, dt: number, brush: number[]) {
      const { vorticity = 11, jetSpeed = 1, persistence = 1.3, radius = 0.075, jets = true } = props
      time += dt
      const angle = time * 1.63,
        ca = Math.cos(angle),
        sa = Math.sin(angle)
      const a = 0.245 + 0.073 * Math.sin(1.6 * time),
        b = 0.24 + 0.07 * Math.cos(2.2 * time)
      function inject() {
        gl.uniform1f(u('dt'), dt)
        gl.uniform1f(u('enabled'), jets ? 1 : 0)
        gl.uniform1f(u('radius'), Math.max(0.001, radius))
        gl.uniform4f(
          u('brush'),
          (brush[0] - 0.5) * ex,
          (0.5 - brush[1]) * ey,
          (brush[2] - 0.5) * ex,
          (0.5 - brush[3]) * ey,
        )
        gl.uniform4f(
          u('jetA'),
          -ca * a * ex,
          -sa * a,
          jetSpeed * (0.38 * ca - 0.23 * sa),
          jetSpeed * (0.38 * sa + 0.23 * ca),
        )
        gl.uniform4f(
          u('jetB'),
          ca * b * ex,
          sa * b,
          jetSpeed * (-0.37 * ca + 0.3 * sa),
          jetSpeed * (-0.37 * sa - 0.3 * ca),
        )
      }
      use('transport')
      inject()
      velocity.update()
      use('curl')
      draw(scratch, velocity.front)
      use('confine')
      gl.uniform1f(u('dt'), dt)
      gl.uniform1f(u('strength'), vorticity)
      velocity.update(scratch)
      use('divergence')
      draw(scratch, velocity.front)
      use('jacobi')
      for (let i = 0; i < 18; i++) pressure.update(scratch)
      use('project')
      velocity.update(pressure.front)
      use('dye')
      inject()
      gl.uniform1f(u('decay'), Math.pow(0.5, dt / Math.max(0.05, persistence)))
      gl.uniform3f(
        u('pigment'),
        0.44 + 0.37 * Math.cos(2.1 * time),
        0.42 + 0.4 * Math.cos(2.1 * time + 2.09),
        0.44 + 0.43 * Math.cos(2.1 * time + 4.19),
      )
      ink.update(velocity.front)
    },
    display(dark: boolean) {
      use('display')
      gl.uniform1i(u('dark'), dark ? 1 : 0)
      draw(null, ink.front)
    },
    dispose() {
      gl.useProgram(null)
      for (const program of programs.values()) gl.deleteProgram(program)
      gl.deleteShader(vs)
      for (const { tex, fbo } of buffers) {
        gl.deleteFramebuffer(fbo)
        gl.deleteTexture(tex)
      }
    },
  }
}
export default function NavierStokesFluid(props: NavierStokesFluidProps = {}) {
  const root = useRef<HTMLDivElement>(null)
  const current = useRef(props)
  const wake = useRef<() => void>(() => {})
  useLayoutEffect(() => {
    current.current = props
  })
  useLayoutEffect(() => {
    const host = root.current!
    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y;cursor:crosshair'
    host.append(canvas)
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      preserveDrawingBuffer: true,
    })
    if (
      !gl ||
      !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))
    ) {
      const message = document.createElement('span')
      message.textContent = 'WebGL2 · EXT_color_buffer_float'
      canvas.replaceWith(message)
      return () => {
        message.remove()
        gl?.getExtension('WEBGL_lose_context')?.loseContext()
      }
    }
    let simulation: ReturnType<typeof createTunnel> | undefined
    let width = 0,
      height = 0,
      last = 0,
      deadline = 0,
      sample = 0,
      frames = 0,
      raf = 0
    const brush = [-5, -5, -5, -5]
    let inside = false,
      pending = false,
      lastX = 0,
      lastY = 0
    function move(e: PointerEvent) {
      if (current.current.runState === 'paused') return
      const rect = canvas.getBoundingClientRect()
      const x = (e.clientX - rect.left) / rect.width,
        y = (e.clientY - rect.top) / rect.height
      if (!pending) {
        brush[0] = inside ? lastX : x
        brush[1] = inside ? lastY : y
      }
      brush[2] = lastX = x
      brush[3] = lastY = y
      inside = pending = true
    }
    const leave = () => {
      inside = false
    }
    function frame(now: number) {
      raf = 0
      if (!width || !height || gl!.isContextLost()) return
      const options = current.current
      const ambient = options.runState === 'ambient',
        paused = options.runState === 'paused'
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
      simulation ??= createTunnel(gl!, Math.min(4, Math.max(0.25, w / h)), Math.max(w, h))
      if (!paused && last) {
        const dt = Math.min(0.05, (now - last) * 0.001) * (options.timeScale ?? 1)
        if (!pending || ambient) brush.fill(-5)
        simulation.tick(options, dt, brush)
        pending = false
      }
      simulation.display(options.theme === 'dark')
      last = paused ? 0 : now
      if (!sample) sample = now
      else if (!paused) {
        frames++
        if (now - sample < 500) return
        options.onTelemetry?.({
          fps: Math.round((frames * 1000) / (now - sample)),
          metric: simulation.metric,
        })
        sample = now
        frames = 0
      }
    }
    wake.current = () => {
      cancelAnimationFrame(raf)
      last = deadline = 0
      raf = requestAnimationFrame(frame)
    }
    const resize = new ResizeObserver(([{ contentRect: r }]) => {
      if (Math.abs(width / height - r.width / r.height) > 0.025) {
        simulation?.dispose()
        simulation = undefined
      }
      width = r.width
      height = r.height
      wake.current()
    })
    resize.observe(host)
    const lost = (event: Event) => {
      event.preventDefault()
      cancelAnimationFrame(raf)
      simulation = undefined
    }
    const restore = () => {
      gl.getExtension('EXT_color_buffer_float')
      gl.getExtension('EXT_color_buffer_half_float')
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
      simulation?.dispose()
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      canvas.remove()
    }
  }, [])
  useLayoutEffect(() => wake.current(), [props.runState, props.maxDpr, props.theme])
  return <div ref={root} style={{ width: '100%', height: '100%' }} />
}
