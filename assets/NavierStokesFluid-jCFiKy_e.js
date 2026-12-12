const e=`'use client'
import { useLayoutEffect, useRef } from 'react'

export type NavierStokesFluidProps = {
  theme?: 'light' | 'dark'
  runState?: 'active' | 'ambient' | 'paused'
  timeScale?: number
  maxDpr?: number
  lang?: 'zh' | 'en'
  onReady?: () => void
  onTelemetry?: (stats: { fps: number; metric: string }) => void
  vorticity?: number
  jetSpeed?: number
  persistence?: number
  radius?: number
  jets?: boolean
}

const vertex = \`#version 300 es
out vec2 uv;
void main(){
  uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(uv*2.-1.,0.,1.);
}\`

const fragment = \`#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 uv;
out vec4 outColor;
uniform sampler2D field, aux;
uniform vec2 cell, extent;
uniform vec4 brush, jetA, jetB;
uniform vec3 pigment;
uniform float dt, strength, radius, decay, enabled, phase;
uniform bool dark;
#define dx vec2(cell.x,0.)
#define dy vec2(0.,cell.y)
#define p ((uv-.5)*extent)
vec2 rot(vec2 v){ return vec2(-v.y,v.x); }
float sq(vec2 v){ return dot(v,v); }
// RGBA8 stores two signed fixed-point quantities. The decoder is affine, so
// bilinear sampling interpolates the values even across byte boundaries.
#ifdef PACKED_FIELDS
vec4 encodeFlow(vec2 v){
  vec2 code=clamp(floor(v*4096.+32768.5),0.,65535.);
  vec2 hi=floor(code/256.);
  return vec4(hi,code-hi*256.)/255.;
}
vec2 flow(sampler2D data,vec2 st){
  vec4 c=texture(data,st);
  return ((c.xy*256.+c.zw)*255.-32768.)/4096.;
}
vec4 encodeInk(vec3 color){
  // Stochastic rounding keeps low-density dye from locking at one code value.
  float noise=fract(52.982*fract(dot(gl_FragCoord.xy+phase,vec2(.06711,.005837))))-.5;
  return vec4(sqrt(clamp(color,0.,4.)*.25)+noise/255.,1.);
}
vec3 sampleInk(vec2 st){vec3 c=texture(field,st).rgb;return 4.*c*c;}
#else
vec4 encodeFlow(vec2 v){return vec4(v,0.,1.);}
vec2 flow(sampler2D data,vec2 st){return texture(data,st).xy;}
vec4 encodeInk(vec3 color){return vec4(min(color,vec3(4.)),1.);}
vec3 sampleInk(vec2 st){return texture(field,st).rgb;}
#endif
float tip(){
  vec2 d = brush.zw - brush.xy;
  float k = clamp(dot(p-brush.xy,d)/max(1e-8, sq(d)),0.,1.);
  return exp(-sq(p-brush.xy-k*d)/(radius*radius));
}
\`
// An analytic pair of counterweighted vortices supplies an already developed
// initial condition, including when the canvas is rebuilt after hibernation.
const passes = {
  startVelocity: \`void main(){
    vec2 a = p + vec2(.18,.035), b = p-vec2(.18,.035);
    outColor = encodeFlow(4.5*(rot(a)*exp(-sq(a)*13.)+rot(b)*exp(-sq(b)*13.)));
  }\`,
  startDye: \`void main(){
    vec2 q = p + .025*vec2(sin(8.*p.y),cos(8.*p.x));
    float side = q.x>0.?1.:-1.;
    vec2 d = q*side-vec2(.195,.02);
    float r = length(d);
    float a = atan(d.y,d.x)+14.*sqrt(r+.015)+.22*sin(24.*d.y);
    float f = sin(a) + .22*sin(2.*a+1.) + .13*sin(5.*a-.2);
    float ink = smoothstep(0.,.1,abs(q.x))*exp(-r*r*12.)*(.12 + 1.6*exp(-3.*f*f)+.28*pow(.5+.5*cos(8.*a),4.));
    vec3 c = mix(vec3(.03,.85,0.),vec3(.05,0.,1.),smoothstep(-.09,.09,p.x));
    outColor = encodeInk(ink*mix(c,vec3(1.,.03,.02),smoothstep(-.35,.45,side*cos(a)+.3*sin(3.*a))));
  }\`,
  transport: \`void main(){
    vec2 v = flow(field,uv);
    vec2 mid = uv - v*.5*dt/extent;
    v = flow(field,uv - flow(field,mid)*dt/extent) * exp(-.35*dt);
    v += enabled*dt*32.*(jetA.zw*exp(-sq(p-jetA.xy)*165.)+jetB.zw*exp(-sq(p-jetB.xy)*165.));
    vec2 gesture = brush.zw-brush.xy;
    v += 11.*gesture*tip()/max(1.,length(gesture)*8.);
    outColor = encodeFlow(v);
  }\`,
  curl: \`void main(){
    float omega = flow(field,uv+dx).y - flow(field,uv-dx).y
                - flow(field,uv+dy).x + flow(field,uv-dy).x;
    outColor = encodeFlow(vec2(.5*omega,0.));
  }\`,
  confine: \`void main(){
    vec2 grad = vec2(abs(flow(aux,uv+dx).x)-abs(flow(aux,uv-dx).x),
                     abs(flow(aux,uv+dy).x)-abs(flow(aux,uv-dy).x));
    vec2 f = -rot(grad)/(length(grad)+1e-5)*flow(aux,uv).x;
    vec2 v = flow(field,uv) + f*dt*strength;
    v *= smoothstep(vec2(0.),vec2(.035),min(uv,1.-uv));
    outColor = encodeFlow(v/max(1.,length(v)*.65));
  }\`,
  // Backward divergence and forward gradient compose to the five-point Laplacian.
  divergence: \`void main(){
    vec2 v = flow(field,uv);
    float div = v.x - flow(field,uv-dx).x + v.y - flow(field,uv-dy).y;
    outColor = encodeFlow(vec2(div,0.));
  }\`,
  jacobi: \`void main(){
    float sum = flow(field,uv-dx).x + flow(field,uv+dx).x
              + flow(field,uv-dy).x + flow(field,uv+dy).x;
    outColor = encodeFlow(vec2(.25*(sum-flow(aux,uv).x),0.));
  }\`,
  project: \`void main(){
    vec2 grad = vec2(flow(aux,uv+dx).x,flow(aux,uv+dy).x)-flow(aux,uv).x;
    outColor = encodeFlow(flow(field,uv)-grad);
  }\`,
  // Trace the pigment through the projected velocity with a midpoint step.
  dye: \`void main(){
    vec2 mid = uv - .5*dt*flow(aux,uv)/extent;
    vec2 src = uv - dt*flow(aux,mid)/extent;
    vec3 ink = sampleInk(src)*decay;
    vec3 a = mix(vec3(.02,1.,0.),vec3(1.,.02,0.),pigment.x);
    vec3 b = mix(vec3(.1,0.,1.),vec3(1.,0.,.15),pigment.y);
    ink += enabled*dt*15.*(a*exp(-sq(p-jetA.xy)*420.)+b*exp(-sq(p-jetB.xy)*420.));
    ink += pigment*1.25*tip();
    outColor = encodeInk(ink);
  }\`,
  display: \`void main(){
    vec3 dye = sampleInk(uv);
    float rho = dot(dye,vec3(1.));
    vec3 c = dye/max(.001,rho);
    vec2 stepUV=1./vec2(textureSize(field,0));
    vec2 a=vec2(stepUV.x,0.), b=vec2(0.,stepUV.y);
    float gx=dot(sampleInk(uv+a)-sampleInk(uv-a),vec3(1.));
    float gy=dot(sampleInk(uv+b)-sampleInk(uv-b),vec3(1.));
    float ridge=clamp(.46*length(vec2(gx,gy)),0.,.75);
    float density = pow(rho,.78) + ridge;
    vec3 color;
    if (dark){
      vec3 plasma = c.r*vec3(.22,.21,1.) + c.g*vec3(0.,1.,1.2) + c.b*vec3(1.,.035,.63);
      color = vec3(.047,.078,.141)+1.-exp(-density*plasma*1.45);
      color += ridge*vec3(.45,.65,.9);
    } else {
      // Beer-Lambert transmission over cool white paper. Spectra overlap in
      // blue so mixed pigments retain a luminous violet transmission band.
      vec3 sigma = c.r*vec3(2.86,1.57,.026) + c.g*vec3(3.62,.187,.062) + c.b*vec3(.053,2.65,.31);
      color = vec3(.965,.98,1.)*exp(-density*sigma);
      color += ridge*.075*(1.-color);
    }
    outColor = vec4(color,1.);
  }\`,
}

type Surface = 'mixed' | 'rgba16f' | 'rgba8'
type Solver = {
  metric: string
  tick: (props: NavierStokesFluidProps, dt: number, brush: number[]) => void
  display: (dark: boolean) => void
  dispose: () => void
}
function createTunnel(gl: WebGL2RenderingContext, aspect: number, longSide: number): Solver | undefined {
  const floating = gl.getExtension('EXT_color_buffer_float')
  const half = gl.getExtension('EXT_color_buffer_half_float')
  const linear32 = gl.getExtension('OES_texture_float_linear')
  // WebGL2 has core half-float linear filtering. Float32 requires the extension.
  const candidates: Surface[] = floating
    ? ['mixed', 'rgba16f', 'rgba8']
    : half
      ? ['rgba16f', 'rgba8']
      : ['rgba8']
  gl.disable(gl.DITHER)
  for (const mode of candidates) {
    if (gl.isContextLost()) return
    const release: (() => void)[] = []
    function dispose() {
      gl.useProgram(null)
      for (const free of release.splice(0)) free()
    }
    try {
      const simulation = buildSolver(gl, aspect, longSide, mode, !!linear32, release, dispose)
      ;(gl.canvas as HTMLCanvasElement).dataset.storage = mode
      return simulation
    } catch {
      // Drivers can expose an extension but reject RG or a production-size
      // attachment. Roll back every partial allocation before trying again.
      dispose()
    }
  }
}
function buildSolver(
  gl: WebGL2RenderingContext,
  aspect: number,
  longSide: number,
  mode: Surface,
  linear32: boolean,
  release: (() => void)[],
  dispose: () => void,
): Solver {
  const packed = mode === 'rgba8'
  const common = packed
    ? fragment.replace('#version 300 es', '#version 300 es\\n#define PACKED_FIELDS')
    : fragment
  function shader(type: number, code: string) {
    const result = gl.createShader(type)!
    release.push(() => gl.deleteShader(result))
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
      const fs = shader(gl.FRAGMENT_SHADER, common + passes[name])
      program = gl.createProgram()!
      gl.attachShader(program, vs)
      gl.attachShader(program, fs)
      gl.linkProgram(program)
      const allocated = program
      release.push(() => gl.deleteProgram(allocated))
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

  function buffer(channels: number) {
    const tex = gl.createTexture()!,
      fbo = gl.createFramebuffer()!
    const w = width * (channels === 4 ? scale : 1),
      h = height * (channels === 4 ? scale : 1)
    release.push(() => {
      gl.deleteFramebuffer(fbo)
      gl.deleteTexture(tex)
    })
    const format = packed
      ? gl.RGBA8
      : mode === 'rgba16f' || channels === 4
        ? gl.RGBA16F
        : channels === 2
          ? gl.RG16F
          : linear32
            ? gl.R32F
            : gl.R16F
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw Error('Floating-point render target unavailable')
    if (packed && channels === 1) {
      // The packed fixed-point origin is 0x8000. Pressure is warm-started.
      gl.clearColor(128 / 255, 128 / 255, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
    }
    return { tex, fbo, w, h }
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
  for (const name of Object.keys(passes) as (keyof typeof passes)[]) use(name)
  use('startVelocity')
  draw(velocity.front)
  use('startDye')
  draw(ink.front)
  let time = 0
  return {
    metric: \`\${width}×\${height}\`,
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
      if (packed) gl.uniform1f(u('phase'), time * 61)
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
    dispose,
  }
}

// A small CPU grid preserves advection, pressure projection and pointer input
// while WebGL is unavailable, including during an involuntary context reset.
function softwareTunnel(canvas: HTMLCanvasElement, aspect: number): Solver {
  canvas.dataset.storage = 'cpu'
  const n = 80,
    w = Math.round(n * Math.max(1, aspect)),
    h = Math.round(n * Math.max(1, 1 / aspect))
  const layer = document.createElement('canvas')
  layer.width = w
  layer.height = h
  const pen = layer.getContext('2d')!,
    output = canvas.getContext('2d')!
  const pixels = pen.createImageData(w, h)
  const buffer = () => new Float32Array(w * h)
  const u = buffer(),
    v = buffer(),
    a = buffer(),
    b = buffer(),
    curl = buffer(),
    div = buffer()
  let pressure = buffer(),
    temp = buffer(),
    dye = [buffer(), buffer(), buffer()],
    next = [buffer(), buffer(), buffer()]
  function each(run: (i: number, x: number, y: number) => void) {
    for (let j = 1; j < h - 1; j++)
      for (let k = 1; k < w - 1; k++) run(j * w + k, (k - w * 0.5) / n, (j - h * 0.5) / n)
  }
  const { sin, cos, exp, min, max, floor, hypot } = Math
  function interpolate(grid: Float32Array, x: number, y: number) {
    x = min(w - 1.01, max(0, x))
    y = min(h - 1.01, max(0, y))
    const j = floor(y),
      k = floor(x),
      i = j * w + k,
      tx = x - k,
      ty = y - j
    return (
      (grid[i] * (1 - tx) + grid[i + 1] * tx) * (1 - ty) +
      (grid[i + w] * (1 - tx) + grid[i + w + 1] * tx) * ty
    )
  }
  each((i, x, y) => {
    for (const sign of [-1, 1]) {
      const dx = x - 0.215 * sign,
        dy = y - 0.035 * sign,
        r = hypot(dx, dy),
        strength = 4.5 * exp(-13 * r * r)
      u[i] -= dy * strength
      v[i] += dx * strength
      const wave = 0.5 + 0.5 * sin(2 * Math.atan2(dy, dx) + r * 34)
      const envelope = exp(-11 * r * r)
      dye[0][i] += wave * envelope
      dye[sign === 1 ? 2 : 1][i] += (1 - wave) * envelope
    }
  })
  let t = 0
  return {
    metric: 'CPU ' + w + '×' + h,
    tick({ vorticity = 11, jetSpeed = 1, persistence = 1.3, radius = 0.075, jets = true }, dt, brush) {
      t += dt
      const phase = t * 1.63,
        c = cos(phase),
        s = sin(phase),
        rx = (0.24 * c * w) / n,
        ry = (0.24 * s * h) / n
      const tx = ((brush[0] - 0.5) * w) / n,
        ty = ((0.5 - brush[1]) * h) / n
      const dx = ((brush[2] - brush[0]) * w) / n,
        dy = ((brush[1] - brush[3]) * h) / n,
        mag = dx * dx + dy * dy
      const impulse = 11 / max(1, Math.sqrt(mag) * 8)
      const decay = 2 ** (-dt / max(0.05, persistence)),
        friction = exp(-dt * 0.35)
      each((i, x, y) => {
        const k = min(1, max(0, ((x - tx) * dx + (y - ty) * dy) / max(1e-8, mag)))
        const brushDose = exp(-((x - tx - dx * k) ** 2 + (y - ty - dy * k) ** 2) / max(1e-7, radius * radius))
        const left = jets ? exp(-165 * ((x + rx) ** 2 + (y + ry) ** 2)) : 0
        const right = jets ? exp(-165 * ((x - rx) ** 2 + (y - ry) ** 2)) : 0
        const px = (i % w) - dt * n * u[i],
          py = floor(i / w) - dt * n * v[i]
        const force = 32 * dt * jetSpeed * (left - right)
        a[i] = interpolate(u, px, py) * friction + force * (0.38 * c - 0.23 * s) + dx * brushDose * impulse
        b[i] = interpolate(v, px, py) * friction + force * (0.38 * s + 0.23 * c) + dy * brushDose * impulse
        dye[0][i] += (left + right) * dt * 4 + 0.55 * brushDose
        dye[1][i] += left * left * dt * 7 + 0.3 * brushDose
        dye[2][i] += right * right * dt * 8 + 0.7 * brushDose
      })
      each((i) => {
        curl[i] = 0.5 * (b[i + 1] - b[i - 1] - a[i + w] + a[i - w])
      })
      each((i) => {
        const x = Math.abs(curl[i + 1]) - Math.abs(curl[i - 1])
        const y = Math.abs(curl[i + w]) - Math.abs(curl[i - w])
        const f = (curl[i] * vorticity * dt) / (hypot(x, y) + 1e-5)
        const vx = a[i] + y * f,
          vy = b[i] - x * f,
          scale = 1 / max(1, hypot(vx, vy) * 0.65)
        u[i] = vx * scale
        v[i] = vy * scale
      })
      each((i) => {
        div[i] = u[i] - u[i - 1] + v[i] - v[i - w]
      })
      for (let j = 0; j < 18; j++) {
        each((i) => {
          temp[i] = 0.25 * (pressure[i - 1] + pressure[i + 1] + pressure[i - w] + pressure[i + w] - div[i])
        })
        ;[pressure, temp] = [temp, pressure]
      }
      each((i) => {
        u[i] -= pressure[i + 1] - pressure[i]
        v[i] -= pressure[i + w] - pressure[i]
        const px = (i % w) - dt * n * u[i],
          py = floor(i / w) - dt * n * v[i]
        for (let j = 0; j < 3; j++) next[j][i] = min(4, interpolate(dye[j], px, py) * decay)
      })
      ;[dye, next] = [next, dye]
    },
    display(dark) {
      for (let i = 0; i < w * h; i++) {
        const r = dye[0][i],
          g = dye[1][i],
          b = dye[2][i]
        const d = max(0.001, r + g + b) ** -0.22
        const offset = ((h - 1 - floor(i / w)) * w + (i % w)) * 4,
          p = pixels.data
        p[offset] = dark
          ? 12 + 255 * (1 - exp(-d * (0.22 * r + b)))
          : 246 * exp(-d * (2.86 * r + 3.62 * g + 0.053 * b))
        p[offset + 1] = dark
          ? 20 + 255 * (1 - exp(-d * (0.21 * r + g + 0.035 * b)))
          : 250 * exp(-d * (1.57 * r + 0.187 * g + 2.65 * b))
        p[offset + 2] = dark
          ? 36 + 255 * (1 - exp(-d * (r + 1.2 * g + 0.63 * b)))
          : 255 * exp(-d * (0.026 * r + 0.062 * g + 0.31 * b))
        p[offset + 3] = 255
      }
      pen.putImageData(pixels, 0, 0)
      output.drawImage(layer, 0, 0, canvas.width, canvas.height)
    },
    dispose() {
      layer.width = layer.height = 0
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
    let simulation: Solver | undefined
    let surface = canvas
    function reset() {
      simulation?.dispose()
      simulation = undefined
      if (surface !== canvas) {
        surface.replaceWith(canvas)
        surface = canvas
      }
    }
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
      const rect = host.getBoundingClientRect()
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
      if (!width || !height) return
      const options = current.current
      const ambient = options.runState === 'ambient',
        paused = options.runState === 'paused'
      if (!paused) raf = requestAnimationFrame(frame)
      const limited = ambient || surface !== canvas
      if (limited && now + 0.5 < deadline) return
      deadline = limited ? Math.max(now + 16, deadline + 1000 / 30) : 0
      const dpr = Math.min(window.devicePixelRatio, options.maxDpr ?? (ambient ? 1.25 : 2))
      const w = Math.max(1, Math.round(width * dpr)),
        h = Math.max(1, Math.round(height * dpr))
      const aspect = Math.min(4, Math.max(0.25, w / h))
      const first = !simulation
      if (!simulation && gl && !gl.isContextLost()) {
        simulation = createTunnel(gl, aspect, Math.max(w, h))
      }
      if (!simulation) {
        surface = document.createElement('canvas')
        surface.style.cssText = canvas.style.cssText
        canvas.replaceWith(surface)
        simulation = softwareTunnel(surface, aspect)
      }
      if (surface.width !== w || surface.height !== h) {
        surface.width = w
        surface.height = h
      }
      if (!paused && last) {
        const dt = Math.max(0, Math.min(0.05, (now - last) * 0.001) * Math.min(4, options.timeScale ?? 1))
        // Bound the per-step displacement during time dilation. Inject a gesture
        // only once per input sample, never once per integration substep.
        const steps = Math.ceil(dt / 0.04)
        for (let i = 0; i < steps; i++) {
          if (!pending || ambient) brush.fill(-5)
          simulation.tick(options, dt / steps, brush)
          pending = false
        }
      }
      simulation.display(options.theme === 'dark')
      if (first) options.onReady?.()
      last = paused ? 0 : now
      if (paused) {
        frames = sample = 0
      } else if (!sample || first) {
        sample = performance.now()
        frames = 0
      } else {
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
        reset()
      }
      width = r.width
      height = r.height
      wake.current()
    })
    resize.observe(host)
    const lost = (event: Event) => {
      event.preventDefault()
      // The driver already discarded GL resources. Present a live CPU frame
      // until the browser restores the context, even if restoration is delayed.
      if (surface === canvas) simulation = undefined
      wake.current()
    }
    const restore = () => {
      reset()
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
      simulation?.dispose()
      if (gl && !gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext()
      surface.remove()
      canvas.remove()
    }
  }, [])
  useLayoutEffect(() => wake.current(), [props.runState, props.maxDpr, props.theme])
  return <div ref={root} style={{ width: '100%', height: '100%' }} />
}
`;export{e as default};
