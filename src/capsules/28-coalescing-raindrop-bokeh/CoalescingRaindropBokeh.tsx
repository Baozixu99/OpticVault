'use client';
import { useEffect, useRef } from 'react';
type Props = {
  theme?: 'dark' | 'light';
  lang?: 'zh' | 'en';
  runState?: 'paused' | 'active' | 'ambient';
  maxDpr?: number;
  timeScale?: number;
  action?: number;
  onReady?: () => void;
  onTelemetry?: (stats: { fps: number; metric: string }) => void;
  condensation?: number;
  wind?: number;
  pinning?: number;
};
const defaults = {
  condensation: 1,
  wind: 0,
  pinning: 5,
  theme: 'light',
  lang: 'en',
  timeScale: 1,
  maxDpr: 2,
  runState: 'active',
  action: 0,
} as const;
export default function CoalescingRaindropBokeh(props: Props) {
  const root = useRef<HTMLDivElement>(null);
  const latest = useRef({ ...defaults, ...props });
  const wake = useRef<() => void>(() => {});
  useEffect(() => {
    latest.current = { ...defaults, ...props };
    wake.current();
  });
  useEffect(() => {
    const host = root.current!;
    let canvas = document.createElement('canvas');
    const attach = () => {
      canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
      host.replaceChildren(canvas);
    };
    attach();
    let W = 0,
      H = 360,
      t = 0,
      scale = 1,
      dark = false,
      zh = false,
      metric = '',
      p = latest.current,
      lastAction = p.action;
    const { sin, cos, PI, random: r, hypot, abs, min, max, exp } = Math;
    const tau = 2 * PI;
    const clamp = (x: number, lo = 0, hi = 1) => min(hi, max(lo, x));
    const pointer = { x: -999, y: -999, vx: 0, vy: 0, age: 99, down: false };
    function touch(e: PointerEvent) {
      const rect = canvas.getBoundingClientRect(),
        x = ((e.clientX - rect.left) * W) / rect.width,
        y = ((e.clientY - rect.top) * H) / rect.height;
      if (pointer.age < 0.4) {
        pointer.vx += x - pointer.x;
        pointer.vy += y - pointer.y;
      }
      pointer.age = 0;
      pointer.x = x;
      pointer.y = y;
      pointer.down = e.buttons !== 0;
    }
    const leave = () => {
      pointer.down = false;
      pointer.age = 99;
      pointer.vx = pointer.vy = 0;
    };
    const events = ['pointermove', 'pointerdown', 'pointerup'] as const;
    for (const k of events) host.addEventListener(k, touch);
    host.addEventListener('pointerleave', leave);
    host.addEventListener('pointercancel', leave);
    const vertex = `#version 300 es
out vec2 uv;
void main(){vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=vec2(q.x,1.-q.y);gl_Position=vec4(q*2.-1.,0,1);}`;
    const header = `#version 300 es
precision highp float;
in vec2 uv;
uniform vec4 view;
#define night (view.z>0.5)
#define time view.w
out vec4 outColor;
float hash(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
vec3 scene(vec2 p,float blur){
 vec3 col=night?mix(vec3(.027,.044,.16),vec3(.19,.09,.31),p.y):mix(vec3(.68,.89,.99),vec3(.07,.34,.3),p.y);
 float b=fract(floor(p.x*14.)*.331);
 float roof=.3+.26*b;
 float shade=smoothstep(roof-.08-blur,roof+.07+blur,p.y);
 col=mix(col,night?vec3(.02,.035,.12)+vec3(.035,.09,.14)*b:mix(vec3(.017,.24,.19),vec3(.42,.74,.32),b),shade*.9);
 for(int i=0;i<5;i++){
 float j=float(i);
 vec2 q=(p+vec2(.016*time*(i==1?1.:-.12),j*1.47))*vec2((2.75+j*.82)*view.x/view.y,2.75+j*.82);
 vec2 id=floor(q);float h=hash(id+j);vec2 d=fract(q)-.24-.52*vec2(h,hash(id+4.));
 float rad=.115+.206*hash(id+.6);float l=length(d)/rad;
 float a=1.-smoothstep(.76-blur*2.,1.06+blur*2.,l);
 vec3 tint=night?(h>.72?vec3(.02,.72,1.):(h>.37?vec3(1.,.46,.085):vec3(.96,.04,.44))):(h>.53?vec3(.84,1.,.57):vec3(.68,1.,1.));
 float power=night?smoothstep(.22,.72,p.y)*(.25+h*.4):.29;
 col+=tint*(a*.72+.45*exp(-l*l*.56)+.16*exp(-abs(l-.88)*12.))*power;
 }
 return col;
}
`;
    let gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, alpha: false, antialias: false })!;
    const garbage: Array<() => void> = [];
    function program(fragment: string, vs = vertex) {
      const prog = gl.createProgram()!;
      garbage.push(() => gl.deleteProgram(prog));
      for (const [type, source] of [
        [gl.VERTEX_SHADER, vs],
        [gl.FRAGMENT_SHADER, header + fragment],
      ] as const) {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, source);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s) ?? 'shader');
        gl.attachShader(prog, s);
        gl.deleteShader(s);
      }
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog) ?? 'link');
      const loc = (name: string) => gl.getUniformLocation(prog, name),
        v = loc('view');
      return {
        loc,
        use() {
          gl.useProgram(prog);
          gl.uniform4f(v, W, H, +dark, t);
        },
      };
    }
    function texture(linear = false) {
      const tex = gl.createTexture()!;
      garbage.push(() => gl.deleteTexture(tex));
      gl.bindTexture(gl.TEXTURE_2D, tex);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
        gl.texParameteri(gl.TEXTURE_2D, k, linear ? gl.LINEAR : gl.NEAREST);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      return tex;
    }
    function release() {
      for (const drop of garbage.splice(0)) drop();
    }
    function lost(e: Event) {
      e.preventDefault();
    }
    function restored() {
      garbage.length = 0;
      dirty = true;
      schedule();
    }
    function detach() {
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      if (gl) {
        release();
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    }
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
    function resize() {
      if (gl && !gl.isContextLost()) {
        release();
        try {
          setup();
        } catch (error) {
          if (gl.isContextLost()) return;
          detach();
          canvas.width = canvas.height = 1;
          canvas = document.createElement('canvas');
          attach();
          canvas.width = Math.round(W * scale);
          canvas.height = Math.round(H * scale);
          gl = null!;
        }
      }
      reset();
      if (!gl) {
        canvas.dataset.format = 'cpu';
        canvas.getContext('2d')!.setTransform(scale, 0, 0, scale, 0, 0);
      }
    }
    let glass: ReturnType<typeof program>, lens: typeof glass, film: WebGLTexture, buffer: WebGLBuffer;
    const mist = document.createElement('canvas'),
      m = mist.getContext('2d')!;
    const drops = Array.from({ length: 192 }, () => ({
      x: 0,
      y: 0,
      vy: 0,
      vx: 0,
      radius: 0,
      phase: r() * tau,
    }));
    let merges = 0,
      slides = 0,
      previousW = 0;
    const attributes = new Float32Array(4 * drops.length);
    function setup() {
      glass = program(`
 uniform sampler2D film;
 void main(){
 vec2 d=1./vec2(textureSize(film,0));
 float h=texture(film,uv).r;
 vec2 grad=vec2(texture(film,uv+vec2(d.x,0)).r-texture(film,uv-vec2(d.x,0)).r,texture(film,uv+vec2(0,d.y)).r-texture(film,uv-vec2(0,d.y)).r);
 vec3 N=normalize(vec3(-3.*grad,1.));
 vec3 ray=refract(vec3(0,0,-1),N,.75188);
 vec3 c=scene(uv+ray.xy*.23,.2-.18*h);
 float grain=hash(floor(gl_FragCoord.xy*.65));
 c=mix(c,night?vec3(.16,.21,.39):vec3(.69,.84,.86),(.19+.085*grain)*(1.-h));
 c*=.85+.15*N.z;c+=vec3(.55,.7,.82)*max(0.,dot(grad,vec2(-.8,-.6)));
 outColor=vec4(c,1.);}`);
      lens = program(
        `
 in vec2 pos;
 flat in vec2 center;
 void main(){
 float r=length(pos);if(r>1.)discard;
 vec3 N=vec3(pos,sqrt(max(0.,1.-r*r)));
 vec3 ray=refract(vec3(0,0,-1),N,1./1.333);
 vec2 q=mix(center,vec2(.5),.46)+ray.xy*1.32;
 float fr=.02+.98*pow(1.-N.z,5.);
 vec3 c=scene(q,.002)*1.18;
 c*=1.-.81*smoothstep(.72,.99,r);
 c+=vec3(.7,.93,1.)*pow(max(0.,dot(N,normalize(vec3(-.46,-.63,.7)))),90.)*2.;
 c+=vec3(.68,.91,1.)*exp(-abs(r-.8)*22.)*smoothstep(.2,.75,pos.y);
 c=mix(c,vec3(.012,.034,.088),fr);
 outColor=vec4(c,1.-smoothstep(.965,1.,r));}`,
        `#version 300 es
 layout(location=0) in vec4 drop;
 out vec2 uv;out vec2 pos;flat out vec2 center;
 uniform vec4 view;
 void main(){
 int i=int[6](0,1,2,2,1,3)[gl_VertexID];pos=vec2(i&1,i>>1)*2.-1.;
 center=drop.xy/view.xy;
 vec2 q=pos*drop.z*vec2(1.,1.+drop.w);
 uv=center+q/view.xy;gl_Position=vec4(uv*vec2(2,-2)+vec2(-1,1),0,1);}`,
      );
      film = texture(true);
      buffer = gl.createBuffer()!;
      garbage.push(() => gl.deleteBuffer(buffer));
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, attributes.byteLength, gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(0, 1);
      canvas.dataset.format = 'RGBA8';
    }
    function reset() {
      if (abs(previousW - W) < 0.1) return;
      previousW = W;
      mist.width = Math.ceil(W);
      mist.height = H;
      m.fillStyle = 'black';
      m.fillRect(0, 0, W, H);
      for (const [i, d] of drops.entries()) {
        d.x = r() * W;
        d.y = r() * H;
        d.radius = i % 11 ? 1.7 + r() ** 1.65 * 7 : 11 + r() * 9;
      }
    }
    function wipe(x: number, y: number, u: number, v: number, size: number) {
      m.strokeStyle = 'white';
      m.lineCap = 'round';
      m.lineWidth = size;
      m.beginPath();
      m.moveTo(x, y);
      m.lineTo(u, v);
      m.stroke();
    }
    function draw(dt: number, _action: boolean) {
      if (gl?.isContextLost()) return;
      const finger = pointer.age < 0.11 || pointer.down;
      m.fillStyle = 'rgba(0,0,0,' + (1 - exp(-dt * 0.78)) + ')';
      m.fillRect(0, 0, W, H);
      if (finger) wipe(pointer.x - pointer.vx, pointer.y - pointer.vy, pointer.x, pointer.y, 46);
      slides = 0;
      for (const [i, d] of drops.entries()) {
        const x = d.x,
          y = d.y;
        d.radius += p.condensation * dt * 0.75;
        const dx = x - pointer.x,
          dy = y - pointer.y;
        if (dt && finger && hypot(dx, dy) < 36) {
          d.vx = clamp(pointer.vx * 7 - dx * 4, -180, 180);
          d.vy = 125;
          d.x -= dx * 0.24;
        }
        // Weight scales with volume, contact-line resistance with radius.
        const driving = 1 - ((p.pinning * (d.vy > 1 ? 1.13 : 1.85)) / d.radius) ** 2;
        if (driving > 0 || d.vy > 0) {
          d.vy = clamp(d.vy + dt * (275 * driving - 1.8 * d.vy), 0, 290);
          d.vx +=
            dt *
            5 *
            ((p.wind * 0.7 + (pointer.age < 2 ? pointer.x / W - 0.5 : 0) + 0.18 * sin(y * 0.09 + d.phase)) *
              d.vy -
              d.vx);
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          if (d.vy > 2) {
            slides++;
            wipe(x, y, d.x, d.y, d.radius * 1.28);
          }
        }
        if (d.y > H + d.radius || d.x < -d.radius || d.x > W + d.radius) {
          d.y = -3;
          d.x = r() * W;
          d.vx = d.vy = 0;
          d.radius = 6 + r() * 7;
        }
        for (let j = 0; j < i; j++) {
          const b = drops[j],
            range = d.radius + b.radius;
          if (!dt || abs(d.x - b.x) > range || hypot(d.x - b.x, d.y - b.y) > range * 0.93) continue;
          const a = d.radius ** 3,
            v = b.radius ** 3;
          d.x = xWeighted(d.x, a, b.x, v);
          d.y = xWeighted(d.y, a, b.y, v);
          d.vy = xWeighted(d.vy, a, b.vy, v);
          d.radius = Math.cbrt(a + v);
          if (d.radius > p.pinning) d.vy += 18;
          b.x = r() * W;
          b.y = r() * H;
          b.vx = b.vy = 0;
          b.radius = 1.15 + r() * 3;
          merges++;
        }
      }
      function xWeighted(x: number, a: number, y: number, b: number) {
        return (x * a + y * b) / (a + b);
      }
      if (gl) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.bindTexture(gl.TEXTURE_2D, film);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mist);
        glass.use();
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        drops.forEach((d, i) => {
          const j = i * 4;
          attributes[j] = d.x + 0.21 * cos(t * 4 + d.phase);
          attributes[j + 1] = d.y;
          attributes[j + 2] = d.radius;
          attributes[j + 3] = d.vy * 0.0015;
        });
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, attributes);
        gl.enableVertexAttribArray(0);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        lens.use();
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, drops.length);
        gl.disable(gl.BLEND);
        gl.disableVertexAttribArray(0);
      } else {
        const c = canvas.getContext('2d')!,
          g = c.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, dark ? '#221451' : '#319b8b');
        g.addColorStop(1, dark ? '#ab3965' : '#baeb7c');
        c.fillStyle = g;
        c.fillRect(0, 0, W, H);
        c.globalAlpha = 0.15;
        c.drawImage(mist, 0, 0);
        c.globalAlpha = 1;
        for (const d of drops) {
          const a = c.createRadialGradient(
            d.x - d.radius * 0.4,
            d.y - d.radius * 0.55,
            0,
            d.x,
            d.y,
            d.radius,
          );
          a.addColorStop(0, 'white');
          a.addColorStop(0.35, '#a4e8ff88');
          a.addColorStop(1, '#103258');
          c.fillStyle = a;
          c.beginPath();
          c.arc(d.x, d.y, d.radius, 0, tau);
          c.fill();
        }
      }
      canvas.dataset.merges = String(merges);
      canvas.dataset.sliding = String(slides);
      metric = merges + (zh ? ' 次吞并' : ' merges');
    }
    let raf = 0,
      last = 0,
      sample = 0,
      count = 0,
      ready = false,
      dirty = true;
    function schedule() {
      if (!raf) raf = requestAnimationFrame(frame);
    }
    function frame(now: number) {
      raf = 0;
      p = latest.current;
      const paused = p.runState === 'paused';
      if (!paused) schedule();
      const ratio = Math.max(0.5, min(devicePixelRatio || 1, p.maxDpr));
      const w = host.clientWidth,
        h = host.clientHeight;
      if (!w || !h) return;
      const width = Math.round(w * ratio),
        height = Math.round(h * ratio);
      const changed =
        width !== canvas.width || height !== canvas.height || dark !== (p.theme === 'dark') || dirty;
      if (!changed && !paused && last && now - last < (p.runState === 'ambient' ? 32 : 0)) return;
      const dt = paused || !last ? 0 : min(0.05, (now - last) / 1000) * p.timeScale;
      last = paused ? 0 : now;
      t += dt;
      zh = p.lang === 'zh';
      dark = p.theme === 'dark';
      if (changed && (dirty || canvas.width !== width || canvas.height !== height)) {
        const rebuild = dirty || Math.abs(W - (360 * width) / height) > 1;
        canvas.width = width;
        canvas.height = height;
        H = 360;
        W = (H * width) / height;
        scale = height / H;
        if (rebuild || !gl) resize();
        dirty = false;
      }
      const action = p.action !== lastAction;
      lastAction = p.action;
      draw(dt, action);
      pointer.age += dt;
      pointer.vx = pointer.vy = 0;
      if (!ready) {
        p.onReady?.();
        ready = true;
      }
      if (!sample || paused) {
        sample = now;
        count = 0;
      }
      if (!paused) count++;
      if (!paused && now - sample >= 500) {
        const fps = Math.round((count * 1000) / (now - sample));
        canvas.dataset.fps = String(fps);
        p.onTelemetry?.({ fps, metric });
        count = 0;
        sample = now;
      }
    }
    const observer = new ResizeObserver(schedule);
    observer.observe(host);
    wake.current = schedule;
    schedule();
    return () => {
      wake.current = () => {};
      cancelAnimationFrame(raf);
      observer.disconnect();
      for (const k of events) host.removeEventListener(k, touch);
      host.removeEventListener('pointerleave', leave);
      host.removeEventListener('pointercancel', leave);
      detach();
      canvas.width = canvas.height = 1;
      canvas.remove();
    };
  }, []);
  return <div ref={root} style={{ width: '100%', height: '100%', overflow: 'hidden' }} />;
}
