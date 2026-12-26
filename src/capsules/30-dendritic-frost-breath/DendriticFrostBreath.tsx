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
  cold?: number;
  humidity?: number;
  breath?: number;
};
const defaults = {
  cold: 1,
  humidity: 0.8,
  breath: 0.16,
  theme: 'light',
  lang: 'en',
  timeScale: 1,
  maxDpr: 2,
  runState: 'active',
  action: 0,
} as const;
export default function DendriticFrostBreath(props: Props) {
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
    const { sin, cos, PI, random: r, min, max, exp } = Math;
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
 vec2 q=(p+vec2(.016*time*(i==1?1.:-.12),j*1.47))*vec2(4.+j*2.,3.+j);
 vec2 id=floor(q);float h=hash(id+j);vec2 d=fract(q)-.24-.52*vec2(h,hash(id+4.));
 float rad=.095+.133*hash(id+.6);float l=length(d)/rad;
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
    // R = ice fraction, G = supersaturation, B = heat, A = nucleation affinity.
    let N = 0,
      M = 0,
      source = 0,
      coverage = 0,
      measured = -1,
      front = 0;
    const fields: WebGLTexture[] = [],
      targets: WebGLFramebuffer[] = [];
    let stepper: ReturnType<typeof program>, shade: typeof stepper, sampleIce: typeof stepper;
    const stats = new Uint8Array(64 * 64 * 4);
    const seed = document.createElement('canvas'),
      s = seed.getContext('2d', { willReadFrequently: true })!;
    function nuclei() {
      seed.width = N;
      seed.height = M;
      s.strokeStyle = 'white';
      function arm(x: number, y: number, a: number, l: number, depth: number) {
        const dx = cos(a) * l,
          dy = sin(a) * l;
        s.lineWidth = depth * 1.6 + 1;
        s.beginPath();
        s.moveTo(x, y);
        s.lineTo(x + dx, y + dy);
        s.stroke();
        if (depth)
          for (let k = 1; k <= 7; k++) {
            const f = k / 8;
            for (const sign of [-1, 1])
              if (r() > 0.14)
                arm(
                  x + f * dx,
                  y + f * dy,
                  a + (sign * PI) / 3,
                  l * (0.47 - f * 0.35) * (0.7 + r() * 0.45),
                  depth - 1,
                );
          }
      }
      const count = Math.ceil((3 * N) / M);
      for (let j = 0; j < count + 8; j++) {
        const x = j < count ? ((j + 0.3) * N) / count : j < count + 4 ? 0.01 * N : 0.99 * N,
          y = j < count ? (j % 2 ? 0.95 : 0.045) * M : ((((j - count) % 4) + 0.5) * M) / 4;
        for (let i = 0; i < 6; i++) arm(x, y, (i * PI) / 3 + 0.13, M * (0.18 + r() * 0.18), 2);
      }
      for (let j = 0; j < Math.ceil((N / M) * 2); j++) {
        const x = j ? r() * N : 0.48 * N,
          y = j ? r() * M : 0.5 * M;
        for (let i = 0; i < 6; i++) arm(x, y, (i * PI) / 3 + 0.13, M * (j ? 0.08 + r() * 0.09 : 0.275), 2);
      }
    }
    function setup() {
      N = Math.round(clamp(W * 1.3, 300, 1024));
      M = 480;
      nuclei();
      const pixels = s.getImageData(0, 0, N, M).data;
      for (let i = 0; i < pixels.length; i += 4) {
        const a = pixels[i + 3],
          x = (i / 4) % N,
          y = Math.floor(i / 4 / N);
        pixels[i] = a * (0.08 + 0.36 * r());
        pixels[i + 1] = 190;
        pixels[i + 2] = 0;
        pixels[i + 3] = max(a, min(x, N - x, y, M - y) < 2 ? 255 : r() * 9);
      }
      function allocate(i: number, w: number, h: number, half: boolean) {
        const tex = texture();
        fields[i] = tex;
        if (half)
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA16F,
            w,
            h,
            0,
            gl.RGBA,
            gl.FLOAT,
            Float32Array.from(pixels, (v) => v / 255),
          );
        else
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA8,
            w,
            h,
            0,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            i < 2 ? new Uint8Array(pixels.buffer) : null,
          );
        const f = gl.createFramebuffer()!;
        targets[i] = f;
        garbage.push(() => gl.deleteFramebuffer(f));
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      }
      const pair = (half: boolean) => allocate(0, N, M, half) && allocate(1, N, M, half);
      const half = !!gl.getExtension('EXT_color_buffer_float') && pair(true);
      if ((!half && !pair(false)) || !allocate(2, 64, 64, false)) throw Error('FBO');
      canvas.dataset.format = half ? 'RGBA16F' : 'RGBA8';
      const common = `uniform sampler2D state;
 vec4 cell(vec2 offset){return texture(state,uv+offset/vec2(textureSize(state,0)));}`;
      const flatVertex = vertex.replace('vec2(q.x,1.-q.y)', 'q');
      stepper = program(
        common +
          `
 uniform vec4 climate;uniform vec4 finger;
 void main(){
 vec4 c=cell(vec2(0)),l=cell(vec2(-1,0)),r=cell(vec2(1,0)),u=cell(vec2(0,-1)),d=cell(vec2(0,1));
 vec3 avg=(l.rgb+r.rgb+u.rgb+d.rgb)*.25;
 vec2 grad=vec2(r.r-l.r,d.r-u.r);
 float axis=.55+.45*cos(6.*(atan(grad.y,grad.x+.00001)-.13));
 float vapor=c.g+.33*(avg.g-c.g)+.027*(climate.y-c.g);
 float heat=max(0.,c.b+.39*(avg.b-c.b)-.005*climate.x-.009*c.b);
 vec2 pos=uv*view.xy;
 vec2 path=finger.zw-finger.xy;
 float dist=length(pos-finger.xy-path*clamp(dot(pos-finger.xy,path)/max(.001,dot(path,path)),0.,1.));
 heat=max(heat,1.-smoothstep(.48,1.,dist/climate.z));
 // Trace the advancing front from the window frame and interior seeds.
 float edge=min(min(uv.x,1.-uv.x)*view.x/view.y,min(uv.y,1.-uv.y));
 float arrival=1.8*min(edge,length((uv-vec2(.48,.50))*vec2(view.x/view.y,1.)))*2.5;
 float affinity=max(c.a,max(max(l.a,r.a),max(u.a,d.a))*.46);
 float birth=smoothstep(.04,.32,avg.r+c.a*.54);
 float capacity=clamp(c.a*.96+avg.r*(.32+.26*axis)+.34*affinity,0.,1.);
 float attach=(.025+.061*affinity+.036*axis*length(grad))*birth*max(.0,capacity-c.r);
 float growth=smoothstep(arrival-.24,arrival+.12,time)*attach*climate.x*vapor*(1.-smoothstep(.05,.29,heat));
 float delta=clamp((growth-.64*smoothstep(.24,.62,heat))*climate.w,-c.r,1.-c.r);
 outColor=clamp(vec4(c.r+delta,vapor-delta*.6,heat+delta*.025,c.a),0.,1.);
 }`,
        flatVertex,
      );
      sampleIce = program('uniform sampler2D state;void main(){outColor=texture(state,uv);}');
      shade = program(
        common +
          `
 void main(){
 vec4 c=cell(vec2(0));
 vec2 a=cell(vec2(1,0)).rb-cell(vec2(-1,0)).rb;
 vec2 b=cell(vec2(0,1)).rb-cell(vec2(0,-1)).rb;
 vec2 tilt=vec2(a.x,b.x)+vec2(a.y,b.y)*4.;
 vec3 n=normalize(vec3(tilt*1.65,1.));
 float rim=smoothstep(.04,.35,c.b)*(1.-smoothstep(.35,.55,c.b));
 vec2 offset=refract(vec3(0,0,-1),n,.75).xy*.19;
 vec3 col=scene(uv+offset,.06+.2*c.r);col=mix(col,night?vec3(.012,.046,.137):vec3(.21,.48,.72),.62*(1.-smoothstep(.12,.39,c.b)));
 float l=dot(n,normalize(vec3(-.6,-.7,.5)));
 vec3 hue=vec3(.095,.09,.07)*cos(9.*n.z+uv.x*13.+vec3(0,2,4));
 vec3 ice=mix(night?vec3(.025,.19,.47):vec3(.14,.4,.69),vec3(.79,.99,1.),clamp(.32+.67*l,0.,1.))+hue;
 col=mix(col,ice,min(1.,c.r*1.29));
 col+=vec3(.43,.79,1.)*(pow(max(l,0.),8.)+.47*rim);
 col*=1.-.24*length(tilt)*.45;
 outColor=vec4(col,1.);
 }`,
      );
      front = 0;
      measured = -1;
    }
    const heatMask = document.createElement('canvas'),
      mask = heatMask.getContext('2d', { willReadFrequently: true })!;
    function reset() {
      if (!gl) {
        N = heatMask.width = Math.ceil(W);
        M = heatMask.height = H;
        nuclei();
      }
    }
    function draw(dt: number, _action: boolean) {
      if (gl?.isContextLost()) return;
      const hot = pointer.age < 0.14 || pointer.down;
      if (gl) {
        const render = (pass: typeof shade, f: WebGLFramebuffer | null, w: number, h: number) => {
          gl.bindFramebuffer(gl.FRAMEBUFFER, f);
          gl.viewport(0, 0, w, h);
          gl.bindTexture(gl.TEXTURE_2D, fields[source]);
          pass.use();
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        };
        front += dt * 60;
        if (front >= 1) {
          stepper.use();
          gl.uniform4f(stepper.loc('climate'), p.cold, p.humidity, H * p.breath, 1);
          const x = hot ? pointer.x : -500,
            y = hot ? pointer.y : -500;
          gl.uniform4f(stepper.loc('finger'), x, y, x - pointer.vx, y - pointer.vy);
          while (front >= 1) {
            render(stepper, targets[1 - source], N, M);
            source = 1 - source;
            front--;
          }
        }
        if (t - measured > 0.16) {
          render(sampleIce, targets[2], 64, 64);
          gl.readPixels(0, 0, 64, 64, gl.RGBA, gl.UNSIGNED_BYTE, stats);
          let total = 0;
          for (let i = 0; i < stats.length; i += 4) total += stats[i];
          coverage = (100 * total) / 4096 / 255;
          measured = t;
        }
        render(shade, null, canvas.width, canvas.height);
      } else {
        const c = canvas.getContext('2d')!;
        mask.globalCompositeOperation = 'source-over';
        mask.globalAlpha = 1 - exp(-dt * p.cold * p.humidity * 2);
        mask.drawImage(seed, 0, 0);
        if (hot) {
          mask.globalCompositeOperation = 'destination-out';
          mask.globalAlpha = 1;
          mask.beginPath();
          mask.arc(pointer.x, pointer.y, H * p.breath, 0, tau);
          mask.fill();
        }
        c.fillStyle = dark ? '#103259' : '#4588bf';
        c.fillRect(0, 0, W, H);
        c.drawImage(heatMask, 0, 0);
        if (t - measured > 0.2) {
          const a = mask.getImageData(0, 0, N, M).data;
          let sum = 0;
          for (let i = 3; i < a.length; i += 4) sum += a[i];
          coverage = (100 * sum) / N / M / 255;
          measured = t;
        }
      }
      metric = coverage.toFixed(1) + (zh ? '% 冰晶' : '% ice');
      canvas.dataset.ice = coverage.toFixed(3);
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
