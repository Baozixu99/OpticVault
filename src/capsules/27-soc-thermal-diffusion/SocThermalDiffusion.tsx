'use client'
import { useLayoutEffect, useRef } from 'react'

export type SocThermalDiffusionProps = {
  theme?: 'light' | 'dark'
  lang?: 'zh' | 'en'
  runState?: 'active' | 'ambient' | 'paused'
  maxDpr?: number
  timeScale?: number
  onReady?: () => void
  onTelemetry?: (stats: { fps: number; metric: string }) => void
  diffusivity?: number
  cooling?: number
  load?: number
  threshold?: number
  workload?: 'mixed' | 'compute' | 'graphics'
  isotherms?: boolean
}

const W = 144,
  H = 100,
  cells = W * H
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))
const scale = (width: number, height: number) => Math.min(width / 166, height / 119)
const cores = [
  ...Array.from({ length: 4 }, (_, i) => ({
    x: 3 + (i % 2) * 26,
    y: 3 + (i >> 1) * 26,
    w: 24,
    h: 24,
    kind: 'BIG',
    peak: [75, 36, 45, 66][i],
  })),
  ...Array.from({ length: 4 }, (_, i) => ({
    x: 56 + (i % 2) * 14,
    y: 3 + (i >> 1) * 14,
    w: 13,
    h: 13,
    kind: 'LITTLE',
    peak: [25, 17, 28, 22][i],
  })),
  { x: 89, y: 3, w: 52, h: 50, kind: 'NPU', peak: 55 },
  ...Array.from({ length: 6 }, (_, i) => ({
    x: 3 + i * 23,
    y: 59,
    w: 22,
    h: 38,
    kind: 'GPU',
    peak: [36, 55, 61, 30, 50, 68][i],
  })),
]

// The CPU and the fragment shader share the floorplan, material interfaces,
// and source map. R/G store conductance on the east and south faces, B stores
// heat input at nominal power and A indexes the clock domain.
function makeDie() {
  const ax = new Float32Array(cells),
    ay = new Float32Array(cells),
    map = new Uint8Array(cells * 4)
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const n = j * W + i,
        x = i + 0.5,
        y = j + 0.5
      const k = cores.findIndex((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h)
      const b = cores[k]
      const horizontal = y >= 53 && y < 59
      const vertical = x >= 83 && x < 89
      ax[n] = horizontal ? 14 : vertical ? 2 : 7
      ay[n] = vertical ? 14 : horizontal ? 2 : 9
      let power = horizontal || vertical ? 1.8 : 3.5
      if (b) {
        const u = (x - b.x) / b.w,
          v = (y - b.y) / b.h
        const spot = (cx: number, cy: number, sx: number, sy: number) =>
          Math.exp(-(((u - cx) / sx) ** 2 + ((v - cy) / sy) ** 2))
        if (b.kind === 'NPU') {
          ax[n] = 7
          ay[n] = 6
          power = 5 + b.peak * (spot(0.63, 0.37, 0.33, 0.3) + 0.75 * spot(0.32, 0.68, 0.26, 0.22))
        } else if (b.kind === 'GPU') {
          ax[n] = 3.2
          ay[n] = 12
          power = 5 + b.peak * spot(0.49, 0.52 + 0.15 * Math.sin(k * 2), 0.43, 0.39)
        } else {
          ax[n] = b.kind === 'BIG' ? 8 : 5
          ay[n] = b.kind === 'BIG' ? 4 : 7
          power = 5 + b.peak * spot(0.47 + 0.08 * Math.sin(k), 0.54, 0.49, 0.48)
        }
      } else if (x >= 56 && x < 83 && y >= 32 && y < 53) power = 10
      map[4 * n + 2] = Math.round(power * 3)
      map[4 * n + 3] = k + 1
    }
  const face = (a: number, b: number) => Math.round((((2 * a * b) / (a + b)) * 255) / 14)
  for (let n = 0; n < cells; n++) {
    map[4 * n] = n % W === W - 1 ? 0 : face(ax[n], ax[n + 1])
    map[4 * n + 1] = n >= cells - W ? 0 : face(ay[n], ay[n + W])
  }
  return map
}

function palette(dark: boolean) {
  const stops = dark
    ? [0x06102b, 0x123f91, 0x336dec, 0x7338ed, 0xd72485, 0xff3526, 0xff8717, 0xffd553, 0xfff7d8]
    : [0xe5faff, 0x73dbed, 0x1679d5, 0x5848c1, 0xc62676, 0xf33030, 0xff7b1a, 0xffcc2a, 0xfffaad]
  const ramp = new Uint8Array(256 * 4)
  for (let i = 0; i < 256; i++) {
    const t = (i * 8) / 255,
      j = Math.min(7, Math.floor(t))
    for (let c = 0; c < 3; c++) {
      const shift = (2 - c) * 8,
        a = (stops[j] >> shift) & 255,
        b = (stops[j + 1] >> shift) & 255
      ramp[4 * i + c] = Math.round(a + (b - a) * (t - j))
    }
    ramp[4 * i + 3] = 255
  }
  return ramp
}

// A transparent lithography mask, regenerated only on resize or theme changes.
// Everything, including bond pads and legends, is part of the canvas snapshot.
function engrave(width: number, height: number, dark: boolean) {
  const mask = document.createElement('canvas')
  mask.width = width
  mask.height = height
  const g = mask.getContext('2d')!,
    s = scale(width, height)
  g.setTransform(s, 0, 0, s, (width - W * s) / 2, (height - H * s) / 2)
  const ink = dark ? '#64dfff' : '#205288',
    bg = dark ? '#040b19' : '#f9fcff'
  const rect = (x: number, y: number, w: number, h: number, color: string, a = 1) => {
    g.fillStyle = color
    g.globalAlpha = a
    g.fillRect(x, y, w, h)
  }
  const line = (points: number[], color: string, a = 1, thickness = 0.35) => {
    g.strokeStyle = color
    g.globalAlpha = a
    g.lineWidth = thickness
    g.beginPath()
    for (let i = 0; i < points.length; i += 2) g.lineTo(points[i], points[i + 1])
    g.stroke()
  }
  const frame = (x: number, y: number, w: number, h: number, color: string, a: number, t = 0.45) => {
    g.strokeStyle = color
    g.lineWidth = t
    g.globalAlpha = a
    g.strokeRect(x, y, w, h)
  }
  rect(-width / s, -height / s, (2 * width) / s, (2 * height) / s, bg)
  // Symmetric fan-out beyond the package perimeter.
  for (let dir = 0; dir < 4; dir++) {
    g.save()
    g.translate(W / 2, H / 2)
    g.rotate((dir * Math.PI) / 2)
    const w = dir % 2 ? H : W,
      h = dir % 2 ? W : H
    g.translate(0, -h / 2)
    for (let i = 0; i < w / 2; i++) {
      const x = i * 2 - w / 2 + 1,
        sign = x > 0 ? 1 : -1
      const y = -8 - (i % 6) * 0.96,
        dx = (1 + Math.floor(Math.abs(x) / 12)) * sign
      line([x, -5, x, y, x + dx, y - Math.abs(dx), x + dx, y - 6 - (i % 11)], ink, 0.27, 0.35)
      rect(x + dx - 0.45, y - 6 - (i % 11), 0.9, 0.9, ink, 0.43)
      rect(x - 0.51, -5.85, 1.02, 2.3, ink, 0.62)
    }
    g.restore()
  }
  const bevel = g.createLinearGradient(-5, 6, W + 2, H + 3)
  const metal = dark
    ? ['#1c619f', '#65d5e9', '#112657', '#2f64a4', '#0f2343']
    : ['#89a5c9', '#ebffff', '#4c75a8', '#bfe9ff', '#708bae']
  metal.forEach((color, i) => bevel.addColorStop(i / 4, color))
  g.globalAlpha = 1
  g.fillStyle = bevel
  g.shadowColor = dark ? '#077ef4' : '#173b696e'
  g.shadowBlur = s * 3
  g.shadowOffsetY = s * 0.95
  g.fillRect(-4, -4, W + 8, H + 8)
  g.shadowBlur = 0
  g.shadowOffsetY = 0
  frame(-3.8, -3.8, W + 7.6, H + 7.6, ink, 0.85, 0.5)
  frame(-2.8, -2.8, W + 5.6, H + 5.6, '#ffffff', 0.7, 0.37)
  frame(-1.4, -1.4, W + 2.8, H + 2.8, '#07152e', 0.85, 2)
  for (const x of [-2.25, W + 2.25])
    for (const y of [-2.25, H + 2.25]) {
      rect(x - 0.8, y - 0.8, 1.6, 1.6, '#102d59')
      rect(x - 0.44, y - 0.44, 0.88, 0.88, '#ffcf83')
    }
  g.clearRect(0, 0, W, H)
  const white = '#ffffff',
    navy = '#061434'
  for (let i = 0; i < 4; i++) {
    line([0, 54.3 + i * 1.1, W, 54.3 + i * 1.1], ink, 0.88, 0.42)
    line([84.3 + i * 1.1, 0, 84.3 + i * 1.1, 53], ink, 0.88, 0.42)
  }
  for (let i = 0; i < 6; i++) {
    const x = 15 + i * 23
    rect(x - 2, 54, 4, 4, navy, 0.88)
    frame(x - 2, 54, 4, 4, white, 0.88, 0.38)
    rect(x - 1, 55, 2, 2, ink)
  }
  rect(66, 53, 13, 6, navy, 0.97)
  g.fillStyle = white
  g.font = '700 4.6px Consolas, Courier New, monospace'
  g.textBaseline = 'middle'
  g.textAlign = 'center'
  g.fillText('NoC', 72.5, 56.2)
  g.textAlign = 'left'
  cores.forEach(({ x, y, w, h, kind }, k) => {
    g.save()
    g.translate(x, y)
    frame(0, 0, w, h, navy, 0.76, 1)
    frame(0.49, 0.49, w - 0.98, h - 0.98, white, 0.86, 0.37)
    if (kind === 'NPU') {
      // Tiled systolic array, with coarser boundaries every four lanes.
      for (let j = 0; j < 16; j++)
        for (let i = 0; i < 16; i++) {
          const x = 1.5 + i * 3.08,
            y = 1.5 + j * 2.95
          rect(x, y, 2.54, 2.42, navy, 0.21)
          rect(x + 0.25, y + 0.22, 1.92, 0.44, white, 0.52)
          rect(x + 0.37, y + 1, 0.6, 0.6, white, 0.38)
        }
      for (let i = 1; i < 4; i++) {
        line([1, 1 + i * 11.8, w - 1, 1 + i * 11.8], navy, 0.64, 0.51)
        line([1 + i * 12.32, 1, 1 + i * 12.32, h - 1], navy, 0.64, 0.51)
      }
    } else if (kind === 'GPU') {
      for (let i = 0; i < 9; i++) {
        const x = 1.4 + 2.15 * i
        rect(x, 1.3, 1.48, h - 2.6, navy, 0.23)
        for (let j = 0; j < 4; j++) {
          const y = 2 + j * 8.67
          rect(x, y, 1.48, 0.58, white, 0.58)
          rect(x + 0.3, y + 1.3, 0.44, 4.2 + ((i + j) % 3), white, 0.38)
        }
      }
      line([1, 18.6, w - 1, 18.6], navy, 0.65, 0.64)
    } else {
      g.scale(w / 24, h / 24)
      for (const [x, y, u, v] of [
        [1.25, 1.25, 9, 6],
        [11, 1.25, 7, 6],
        [19, 1.25, 3.8, 15.5],
        [1.25, 8, 5, 9],
        [7, 8, 11, 9],
        [1.25, 18, 13.5, 4.8],
        [15.6, 18, 7.2, 4.8],
      ]) {
        rect(x, y, u, v, navy, 0.19)
        frame(x, y, u, v, navy, 0.45, 0.27)
        for (let i = 1; i < v; i += 1.25) line([x + 0.5, y + i, x + u - 0.65, y + i], white, 0.4, 0.33)
      }
      for (let i = 0; i < 6; i++) rect(7.65 + i * 1.7, 8.45, 0.62, 7.9, navy, 0.41)
    }
    g.restore()
    if (k === 0 || k === 4 || k === 8 || k === 9) {
      const size = clamp(11 / s, 3.7, 5.2)
      g.font = '700 ' + size + 'px Consolas, Courier New, monospace'
      const a = g.measureText(kind).width + 3.6
      rect(x - 0.3, y - 0.3, a, size + 1.75, navy, 0.95)
      g.fillStyle = white
      g.globalAlpha = 1
      g.textBaseline = 'middle'
      g.fillText(kind, x + 1.4, y + size * 0.5 + 0.9)
    }
  })
  return mask
}

const vertex = `#version 300 es
void main(){
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(p*2.-1.,0.,1.);
}`

// Store temperature rise in two bytes (1/512 °C per count). Both the PDE
// and bilinear display work on devices without float-renderable textures.
const header = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D field;
out vec4 result;
float decode(vec4 sampleValue){return dot(sampleValue.rg,vec2(256.,1.))*(255./512.);}
`
const advance =
  header +
  `
uniform sampler2D die;
uniform float power[16], dt, diffusivity, cooling, throttle;
uniform vec3 probe;
float cell(ivec2 p){return decode(texelFetch(field,p,0));}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy), last=textureSize(field,0)-1;
  ivec2 e=ivec2(1,0), s=ivec2(0,1), west=max(p-e,ivec2(0)), north=max(p-s,ivec2(0));
  vec4 m=texelFetch(die,p,0);
  float t=cell(p);
  // Fluxes at the boundary vanish. Each internal face contributes equal
  // and opposite terms to the two cells sharing it.
  float flux=m.r*(cell(min(p+e,last))-t)+m.g*(cell(min(p+s,last))-t)
    +texelFetch(die,west,0).r*(cell(west)-t)+texelFetch(die,north,0).g*(cell(north)-t);
  vec2 d=gl_FragCoord.xy-probe.xy;
  float q=85.*m.b*power[int(m.a*255.+.5)]+probe.z*exp(-dot(d,d)/92.);
  t+=dt*(diffusivity*14.*flux+throttle*q-cooling*t);
  float word=clamp(floor(t*512.+.5),0.,65535.);
  result=vec4(floor(word/256.),mod(word,256.),0.,255.)/255.;
}`
const present =
  header +
  `
uniform sampler2D mask, ramp;
uniform vec2 resolution;
uniform float pitch;
uniform vec3 wave,probe;
uniform bool isotherms,dark;
void main(){
  vec2 screen=vec2(gl_FragCoord.x,resolution.y-gl_FragCoord.y);
  vec2 size=vec2(textureSize(field,0));
  vec2 p=(screen-.5*resolution)/pitch+.5*size;
  vec4 etch=texture(mask,screen/resolution);
  float t=decode(texture(field,p/size));
  vec3 color=texture(ramp,vec2(t/61.,.5)).rgb;
  float slope=max(.001,fwidth(t));
  float dist=abs(fract(t/8.+.5)-.5)*8.;
  float contour=(1.-smoothstep(.05,.075+slope*.89,dist))*smoothstep(3.,6.,t);
  if(isotherms)color=mix(color,vec3(1.),contour*(dark?.46:.6));
  color=mix(color,etch.rgb,etch.a);
  if(wave.z<1. && all(greaterThan(p,vec2(0.))) && all(lessThan(p,size))){
    float d=length(p-wave.xy)-wave.z*82.;
    float ring=max(exp(-d*d*.48),.74*exp(-(d+6.)*(d+6.)*.92));
    color=mix(color,vec3(.75,1.,1.),(1.-wave.z)*ring);
    color=mix(color,vec3(.03,.88,1.),(1.-wave.z)*.34*exp(-d*d*.017));
  }
  if(probe.z>0.){
    float d=length(p-probe.xy);
    color=mix(color,vec3(.04,.13,.21),1.-smoothstep(.49,.88,abs(d-5.)));
    color=mix(color,vec3(1.),1.-smoothstep(.21,.53,abs(d-5.)));
  }
  result=vec4(color,1.);
}`

type GL = WebGL2RenderingContext
type Release = Array<() => void>
function program(gl: GL, source: string, free: Release) {
  const id = gl.createProgram()!
  free.push(() => gl.deleteProgram(id))
  for (const [kind, code] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, source],
  ] as const) {
    const shader = gl.createShader(kind)!
    gl.shaderSource(shader, code)
    gl.compileShader(shader)
    gl.attachShader(id, shader)
    gl.deleteShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader) || 'Shader compilation failed')
  }
  gl.linkProgram(id)
  if (!gl.getProgramParameter(id, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(id) || 'Program link failed')
  const slots = new Map<string, WebGLUniformLocation>()
  return () => {
    gl.useProgram(id)
    return (name: string) => {
      if (!slots.has(name)) slots.set(name, gl.getUniformLocation(id, name)!)
      return slots.get(name)!
    }
  }
}

function createModel() {
  const map = makeDie()
  const power = new Float32Array(16)
  const temperature = new Float32Array(cells)
  let elapsed = 0,
    peak = 0,
    hottest = 0,
    tripTime = -10,
    epicenter = 0,
    limited = false,
    trips = 0
  function measure() {
    hottest = 0
    for (let i = 1; i < cells; i++) if (temperature[i] > temperature[hottest]) hottest = i
    peak = 25 + temperature[hottest]
  }
  function demand(workload: SocThermalDiffusionProps['workload'], load: number) {
    power[0] = load
    for (let i = 0; i < cores.length; i++) {
      const kind = cores[i].kind
      let share = 1
      if (workload === 'compute') share = kind === 'NPU' ? 1.6 : kind === 'GPU' ? 0.25 : 0.53
      if (workload === 'graphics') share = kind === 'GPU' ? 1.36 : kind === 'NPU' ? 0.28 : 0.61
      power[i + 1] =
        0.8 *
        load *
        share *
        (0.94 + 0.24 * Math.sin(elapsed * 2.9 + i * 2.43) + 0.13 * Math.cos(elapsed * 1.67 + i * 0.84))
    }
  }
  function governor(limit: number) {
    if (!limited && peak >= limit) {
      limited = true
      trips++
      tripTime = elapsed
      epicenter = hottest
    } else if (limited && peak <= limit - 12) limited = false
  }
  const probe = { x: 0, y: 0, held: false, remaining: 0, injections: 0 }
  return {
    map,
    power,
    temperature,
    probe,
    measure,
    start(p: SocThermalDiffusionProps) {
      demand(p.workload, clamp(p.load ?? 1, 0.25, 1.8))
      // A warm initial die, before any brush work or diffusion.
      for (let i = 0; i < cells; i++) {
        temperature[i] = Math.min(58, (0.73 * power[map[4 * i + 3]] * map[4 * i + 2]) / 3)
      }
      measure()
    },
    tick(p: SocThermalDiffusionProps, dt: number) {
      const diffusivity = clamp(p.diffusivity ?? 1, 0.25, 1.5),
        cooling = clamp(p.cooling ?? 1, 0.4, 1.8)
      const threshold = clamp(p.threshold ?? 90, 70, 105),
        load = clamp(p.load ?? 1, 0.25, 1.8)
      const { workload = 'mixed', isotherms = true } = p
      elapsed += dt
      demand(workload, load)
      governor(threshold)
      const clock = limited ? 1 : 3.2,
        volts = limited ? 0.6 : 1
      const heat = probe.held ? 226 : probe.remaining > 0 ? 176 : 0
      probe.remaining = Math.max(0, probe.remaining - dt)
      // dt_sub * (4*14*1.5 + 1.8) <= 0.894, including worst-case controls.
      const steps = dt > 0 ? Math.max(2, Math.ceil(dt * 96)) : 0
      return {
        diffusivity,
        cooling,
        steps,
        dt: steps ? dt / steps : 0,
        heat,
        throttle: (volts ** 2 * clock) / 3.2,
        x: probe.x,
        y: probe.y,
        waveX: (epicenter % W) + 0.5,
        waveY: Math.floor(epicenter / W) + 0.5,
        waveAge: elapsed - tripTime,
        dark: p.theme === 'dark',
        isotherms,
        metric: peak.toFixed(1) + '°C · ' + (limited ? 'DVFS' : clock + ' GHz'),
        data: {
          temperature: peak.toFixed(2),
          trips,
          dvfs: limited,
          clock,
          injections: probe.injections,
          diffusivity,
          cooling,
          threshold,
          load,
          workload,
          isotherms,
        },
      }
    },
  }
}
type Model = ReturnType<typeof createModel>
type Frame = ReturnType<Model['tick']>
type Renderer = (f: Frame) => void

// A small patch inside the die keeps the sensor visible in offline exports,
// even when the host doesn't supply its own telemetry display.
function meter() {
  const panel = document.createElement('canvas')
  const g = panel.getContext('2d')!
  let key = ''
  return (w: number, h: number, f: Frame) => {
    const next = w + 'x' + h + f.dark + f.metric
    if (next === key) return
    key = next
    const s = scale(w, h)
    if (s < 0.25) return
    panel.width = Math.round(27 * s)
    panel.height = Math.round(21 * s)
    const x = Math.round(w / 2 - 16 * s),
      y = Math.round(h / 2 - 18 * s)
    g.scale(s, s)
    g.fillStyle = f.dark ? '#020c24' : '#f3fbff'
    g.fillRect(0, 0, 28, 22)
    g.strokeStyle = f.dark ? '#00ccea' : '#5289b6'
    g.lineWidth = 0.5
    g.strokeRect(0.34, 0.34, 26.3, 20.3)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = '700 5.7px Consolas, Courier New, monospace'
    g.fillStyle = f.dark ? '#ffffff' : '#032957'
    g.fillText(Number(f.data.temperature).toFixed(1) + '°C', 13.5, 5.6, 25)
    g.fillStyle = f.data.dvfs ? (f.dark ? '#ffb153' : '#b6271e') : f.dark ? '#68e7ff' : '#1057ad'
    g.fillText(f.data.dvfs ? 'DVFS' : '3.2 GHz', 13.5, 12.5, 25)
    const bar = g.createLinearGradient(1.5, 0, 25.5, 0)
    const rgb = palette(f.dark)
    for (let i = 0; i <= 8; i++) {
      const j = 4 * Math.round((255 * i) / 8)
      bar.addColorStop(i / 8, 'rgb(' + rgb[j] + ',' + rgb[j + 1] + ',' + rgb[j + 2] + ')')
    }
    g.fillStyle = bar
    g.fillRect(1.5, 16.5, 24, 2.4)
    const marker = 1.5 + 24 * clamp((Number(f.data.temperature) - 25) / 61, 0, 1)
    g.fillStyle = '#01112d'
    g.fillRect(marker - 0.62, 16, 1.24, 3.4)
    g.fillStyle = '#ffffff'
    g.fillRect(marker - 0.3, 16, 0.6, 3.4)
    return { x, y, panel }
  }
}
function gpu(gl: GL, model: Model, free: Release): Renderer {
  const patch = meter()
  const solve = program(gl, advance, free),
    display = program(gl, present, free)
  gl.disable(gl.DITHER)
  const texture = (slot: number, linear = true) => {
    gl.activeTexture(gl.TEXTURE0 + slot)
    const id = gl.createTexture()!
    free.push(() => gl.deleteTexture(id))
    gl.bindTexture(gl.TEXTURE_2D, id)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, linear ? gl.LINEAR : gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, linear ? gl.LINEAR : gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return id
  }
  const pixels = new Uint8Array(4 * cells)
  for (let i = 0; i < cells; i++) {
    const t = Math.round(model.temperature[i] * 512)
    pixels[i * 4] = t >> 8
    pixels[i * 4 + 1] = t & 255
  }
  function surface() {
    const id = texture(0),
      fbo = gl.createFramebuffer()!
    free.push(() => gl.deleteFramebuffer(fbo))
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, id, 0)
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw Error('Incomplete thermal surface')
    return { id, fbo }
  }
  let read = surface(),
    write = surface()
  texture(1, false)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, model.map)
  texture(2)
  texture(3)
  gl.uniform1i(solve()('die'), 1)
  const view = display()
  gl.uniform1i(view('mask'), 2)
  gl.uniform1i(view('ramp'), 3)

  // Poll a fenced PBO instead of forcing a synchronous CPU/GPU rendezvous.
  const buffer = gl.createBuffer()!,
    pack = gl.PIXEL_PACK_BUFFER
  let fence: WebGLSync | null = null,
    readIn = 0,
    key = ''
  free.push(() => {
    if (fence) gl.deleteSync(fence)
    gl.deleteBuffer(buffer)
  })
  gl.bindBuffer(pack, buffer)
  gl.bufferData(pack, pixels.byteLength, gl.STREAM_COPY)
  gl.bindBuffer(pack, null)
  return (f) => {
    const w = gl.drawingBufferWidth,
      h = gl.drawingBufferHeight
    const next = w + 'x' + h + f.dark
    if (next !== key) {
      gl.activeTexture(gl.TEXTURE2)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, engrave(w, h, f.dark))
      gl.activeTexture(gl.TEXTURE3)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, palette(f.dark))
      key = next
    }
    const status = patch(w, h, f)
    if (status) {
      gl.activeTexture(gl.TEXTURE2)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, status.x, status.y, gl.RGBA, gl.UNSIGNED_BYTE, status.panel)
    }
    gl.activeTexture(gl.TEXTURE0)
    if (f.steps) {
      if (fence && gl.clientWaitSync(fence, 0, 0) !== gl.TIMEOUT_EXPIRED) {
        gl.deleteSync(fence)
        fence = null
        gl.bindBuffer(pack, buffer)
        gl.getBufferSubData(pack, 0, pixels)
        gl.bindBuffer(pack, null)
        for (let i = 0; i < cells; i++) model.temperature[i] = (pixels[4 * i] * 256 + pixels[4 * i + 1]) / 512
        model.measure()
      }
      gl.viewport(0, 0, W, H)
      const u = solve()
      gl.uniform1fv(u('power[0]'), model.power)
      gl.uniform1f(u('dt'), f.dt)
      gl.uniform1f(u('diffusivity'), f.diffusivity)
      gl.uniform1f(u('cooling'), f.cooling)
      gl.uniform1f(u('throttle'), f.throttle)
      gl.uniform3f(u('probe'), f.x, f.y, f.heat)
      for (let i = 0; i < f.steps; i++) {
        gl.bindTexture(gl.TEXTURE_2D, read.id)
        gl.bindFramebuffer(gl.FRAMEBUFFER, write.fbo)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        ;[read, write] = [write, read]
      }
      readIn -= f.dt * f.steps
      if (!fence && readIn <= 0) {
        gl.bindBuffer(pack, buffer)
        gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, 0)
        gl.bindBuffer(pack, null)
        fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
        readIn = f.heat || f.throttle < 1 ? 0.025 : 0.085
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.bindTexture(gl.TEXTURE_2D, read.id)
    gl.viewport(0, 0, w, h)
    const v = display()
    gl.uniform2f(v('resolution'), w, h)
    gl.uniform1f(v('pitch'), scale(w, h))
    gl.uniform1i(v('dark'), +f.dark)
    gl.uniform1i(v('isotherms'), +f.isotherms)
    gl.uniform3f(v('wave'), f.waveX, f.waveY, f.waveAge)
    gl.uniform3f(v('probe'), f.x, f.y, f.heat)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
}

// Keep solving the same stencil on CPU while a context is lost, or if the
// device rejects WebGL2 or the requested framebuffer.
function cpu(canvas: HTMLCanvasElement, model: Model): Renderer {
  const patch = meter()
  const ctx = canvas.getContext('2d')!,
    tile = document.createElement('canvas')
  tile.width = W
  tile.height = H
  const surface = tile.getContext('2d')!,
    image = surface.createImageData(W, H)
  const { map, power, temperature } = model,
    buffer = new Float32Array(cells),
    source = new Float32Array(cells)
  let mask: HTMLCanvasElement,
    ramp: Uint8Array,
    key = ''
  return (f) => {
    const w = canvas.width,
      h = canvas.height,
      s = scale(w, h)
    const next = w + 'x' + h + f.dark
    if (next !== key) {
      mask = engrave(w, h, f.dark)
      ramp = palette(f.dark)
      key = next
    }
    if (f.steps) {
      for (let i = 0; i < cells; i++) {
        const d2 = ((i % W) + 0.5 - f.x) ** 2 + (Math.floor(i / W) + 0.5 - f.y) ** 2
        source[i] =
          f.throttle *
          ((power[map[i * 4 + 3]] * map[i * 4 + 2]) / 3 + (f.heat ? f.heat * Math.exp(-d2 / 92) : 0))
      }
      let a = temperature,
        b = buffer
      for (let n = 0; n < f.steps; n++) {
        for (let i = 0; i < cells; i++) {
          const t = a[i],
            k = 4 * i
          const flux =
            (i % W ? map[k - 4] * (a[i - 1] - t) : 0) +
            (i % W === W - 1 ? 0 : map[k] * (a[i + 1] - t)) +
            (i < W ? 0 : map[k - 4 * W + 1] * (a[i - W] - t)) +
            (i >= cells - W ? 0 : map[k + 1] * (a[i + W] - t))
          b[i] = clamp(t + f.dt * ((flux * f.diffusivity * 14) / 255 + source[i] - t * f.cooling), 0, 127.99)
        }
        ;[a, b] = [b, a]
      }
      if (a !== temperature) temperature.set(a)
      model.measure()
    }
    for (let i = 0; i < cells; i++) {
      const t = temperature[i],
        j = 4 * Math.min(255, Math.round((t * 255) / 61))
      const line = f.isotherms && t > 4 && Math.abs(t - 8 * Math.round(t / 8)) < 0.45 ? 0.41 : 0
      for (let c = 0; c < 3; c++) image.data[4 * i + c] = ramp[j + c] * (1 - line) + 255 * line
      image.data[4 * i + 3] = 255
    }
    surface.putImageData(image, 0, 0)
    ctx.save()
    ctx.translate((w - W * s) / 2, (h - H * s) / 2)
    ctx.scale(s, s)
    ctx.drawImage(tile, 0, 0)
    ctx.restore()
    const status = patch(w, h, f)
    if (status) {
      const overlay = mask.getContext('2d')!
      overlay.save()
      overlay.resetTransform()
      overlay.globalAlpha = 1
      overlay.drawImage(status.panel, status.x, status.y)
      overlay.restore()
    }
    ctx.drawImage(mask, 0, 0)
    ctx.save()
    ctx.translate((w - W * s) / 2, (h - H * s) / 2)
    ctx.scale(s, s)
    ctx.beginPath()
    ctx.rect(0, 0, W, H)
    ctx.clip()
    if (f.waveAge < 1) {
      ctx.globalAlpha = 1 - f.waveAge
      ctx.beginPath()
      ctx.arc(f.waveX, f.waveY, f.waveAge * 82, 0, 2 * Math.PI)
      ctx.strokeStyle = '#25efff'
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.strokeStyle = 'white'
      ctx.lineWidth = 1
      ctx.stroke()
    }
    if (f.heat) {
      ctx.globalAlpha = 1
      ctx.beginPath()
      ctx.arc(f.x, f.y, 5, 0, 2 * Math.PI)
      ctx.strokeStyle = 'white'
      ctx.lineWidth = 0.72
      ctx.stroke()
    }
    ctx.restore()
  }
}

export default function SocThermalDiffusion(props: SocThermalDiffusionProps = {}) {
  const root = useRef<HTMLDivElement>(null)
  const latest = useRef(props)
  const wake = useRef(() => {})
  useLayoutEffect(() => {
    latest.current = props
  })
  useLayoutEffect(() => {
    const host = root.current!,
      canvas = document.createElement('canvas')
    canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y;cursor:crosshair'
    host.append(canvas)
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      depth: false,
      antialias: false,
      preserveDrawingBuffer: true,
    })
    const model = createModel(),
      probe = model.probe,
      free: Release = []
    model.start(latest.current)
    let render: Renderer | undefined,
      target = canvas,
      raf = 0,
      last = 0,
      next = 0,
      sample = 0,
      frames = 0,
      width = 0,
      height = 0
    function release() {
      if (gl && !gl.isContextLost()) {
        gl.useProgram(null)
        for (const dispose of free) dispose()
      }
      free.length = 0
      render = undefined
    }
    function setup() {
      if (gl && !gl.isContextLost()) {
        try {
          render = gpu(gl, model, free)
          if (target !== canvas) target.replaceWith(canvas)
          target = canvas
          target.dataset.storage = 'rgba8'
          return render
        } catch {
          release()
        }
      }
      if (target === canvas) {
        target = document.createElement('canvas')
        target.style.cssText = canvas.style.cssText
        canvas.replaceWith(target)
      }
      target.dataset.storage = 'cpu'
      return (render = cpu(target, model))
    }
    function move(event: PointerEvent) {
      if (latest.current.runState === 'paused' || !event.isPrimary) return
      const box = host.getBoundingClientRect(),
        s = scale(box.width, box.height)
      if (!s) return
      const x = W / 2 + (event.clientX - box.left - box.width / 2) / s
      const y = H / 2 + (event.clientY - box.top - box.height / 2) / s
      if (x < 0 || y < 0 || x >= W || y >= H) {
        probe.held = false
        return
      }
      probe.x = x
      probe.y = y
      probe.held = event.type === 'pointerdown' || (event.buttons & 1) !== 0
      probe.remaining = probe.held ? 0.4 : 0.28
      probe.injections++
    }
    function end() {
      probe.held = false
    }
    function frame(now: number) {
      raf = 0
      if (!width || !height) return
      const p = latest.current,
        ambient = p.runState === 'ambient',
        paused = p.runState === 'paused'
      if (!paused) raf = requestAnimationFrame(frame)
      if (ambient && now + 0.5 < next) return
      next = ambient ? Math.max(now + 1, next + 1000 / 30) : 0
      const first = !render
      const draw = render ?? setup()
      const dpr = Math.min(devicePixelRatio || 1, p.maxDpr ?? 2, ambient ? 1.25 : 2)
      const w = Math.max(1, Math.round(width * dpr)),
        h = Math.max(1, Math.round(height * dpr))
      if (target.width !== w) target.width = w
      if (target.height !== h) target.height = h
      const dt = last && !paused ? clamp((now - last) / 1000, 0, 0.065) * clamp(p.timeScale ?? 1, 0, 3) : 0
      if (paused) end()
      const f = model.tick(p, dt)
      draw(f)
      for (const [k, v] of Object.entries(f.data)) {
        if (target.dataset[k] !== String(v)) target.dataset[k] = String(v)
      }
      if (first) p.onReady?.()
      last = paused ? 0 : now
      if (paused) sample = frames = 0
      else if (first || !sample) {
        sample = now
        frames = 0
      } else {
        frames++
        if (now - sample >= 500) {
          p.onTelemetry?.({ fps: Math.round((frames * 1000) / (now - sample)), metric: f.metric })
          frames = 0
          sample = now
        }
      }
    }
    wake.current = () => {
      cancelAnimationFrame(raf)
      last = next = 0
      raf = requestAnimationFrame(frame)
    }
    const resize = new ResizeObserver(([{ contentRect: r }]) => {
      width = r.width
      height = r.height
      wake.current()
    })
    resize.observe(host)
    function lost(event: Event) {
      event.preventDefault()
      release()
      wake.current()
    }
    function restored() {
      release()
      wake.current()
    }
    canvas.addEventListener('webglcontextlost', lost)
    canvas.addEventListener('webglcontextrestored', restored)
    host.addEventListener('pointermove', move)
    host.addEventListener('pointerdown', move)
    host.addEventListener('pointerup', end)
    host.addEventListener('pointerleave', end)
    host.addEventListener('pointercancel', end)
    return () => {
      wake.current = () => {}
      resize.disconnect()
      cancelAnimationFrame(raf)
      host.removeEventListener('pointermove', move)
      host.removeEventListener('pointerdown', move)
      host.removeEventListener('pointerup', end)
      host.removeEventListener('pointerleave', end)
      host.removeEventListener('pointercancel', end)
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', restored)
      release()
      if (gl && !gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext()
      canvas.width = canvas.height = 1
      target.remove()
    }
  }, [])
  useLayoutEffect(() => wake.current(), [props.runState, props.theme, props.lang, props.maxDpr])
  useLayoutEffect(() => {
    if (props.runState === 'paused') wake.current()
  }, [props.diffusivity, props.cooling, props.load, props.threshold, props.workload, props.isotherms])
  return (
    <div
      ref={root}
      style={{ width: '100%', height: '100%' }}
      role="img"
      aria-label={
        props.lang === 'en'
          ? 'SoC temperature field. Hold a core to trigger DVFS.'
          : 'SoC 热成像。按住核心增加负载并触发降频。'
      }
    />
  )
}
