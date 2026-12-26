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
  current?: number;
  bond?: number;
  breeze?: number;
};
const defaults = {
  current: 1,
  bond: 1,
  breeze: 0.35,
  theme: 'light',
  lang: 'en',
  timeScale: 1,
  maxDpr: 2,
  runState: 'active',
  action: 0,
} as const;
export default function SakuraHanaikadaStream(props: Props) {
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
    const { sin, cos, PI, random: r, hypot, min, max, exp } = Math;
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
    const ctx = canvas.getContext('2d')!;
    const sky = document.createElement('canvas'),
      bg = sky.getContext('2d')!;
    function resize() {
      sky.width = canvas.width;
      sky.height = canvas.height;
      bg.setTransform(scale, 0, 0, scale, 0, 0);
      backdrop();
    }
    function begin() {
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.drawImage(sky, 0, 0, W, H);
    }
    function gradient(c: CanvasRenderingContext2D, y: number, end: number, ...colors: string[]) {
      const g = c.createLinearGradient(0, y, 0, end);
      colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
      return g;
    }
    function glow(c: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
      const g = c.createRadialGradient(x, y, 0, x, y, size);
      g.addColorStop(0, color);
      g.addColorStop(1, color.slice(0, 7) + '00');
      c.fillStyle = g;
      c.fillRect(x - size, y - size, 2 * size, 2 * size);
    }
    const petal = new Path2D('M0 7 C-11 0 -6 -8 -2 -8 L0 -5 L2 -8 C8 -7 8 1 0 7');
    const rocks = [
      [0.18, 0.39, 28],
      [0.52, 0.69, 42],
      [0.78, 0.25, 23],
    ];
    const rings: Array<{ x: number; z: number; age: number }> = [];
    const petals = Array.from({ length: 430 }, (_, j) => ({
      x: r(),
      z: r() * 300,
      height: j < 100 ? 20 + r() * 350 : 0,
      a: r() * tau,
      b: r() * tau,
      f: 0.57 + r() * 0.6,
      vx: 0,
      vz: 0,
    }));
    let contacts = 0,
      oldW = 0,
      gust = 0,
      stir = 0,
      swirls = 0,
      pairs = 0;
    const water = (z: number) => 125 + z * 0.76;
    function backdrop() {
      const c = bg;
      c.fillStyle = dark
        ? gradient(c, 0, H, '#17234b', '#885684', '#315287')
        : gradient(c, 0, H, '#bde3ee', '#ffe1eb', '#f79fba');
      c.fillRect(0, 0, W, H);
      for (let j = 0; j < 80; j++)
        glow(c, r() * W, r() * 120, 7 + r() * 39, dark ? '#ffc1e864' : '#fffbf4b4');
      const branch = (x: number, y: number, l: number, angle: number, k: number) => {
        c.strokeStyle = dark ? '#261d40' : '#78424a';
        c.lineWidth = k * k * 0.72;
        c.beginPath();
        c.moveTo(x, y);
        const u = x + l * cos(angle),
          v = y + l * sin(angle);
        c.quadraticCurveTo(x + l * 0.5, y - 10, u, v);
        c.stroke();
        if (k > 1) {
          branch(u, v, l * 0.75, angle - 0.38, k - 1);
          branch(u, v, l * 0.69, angle + 0.53, k - 1);
        }
        if (k < 4)
          for (let i = 0; i < 35; i++) {
            const a = u + (r() - 0.5) * 51,
              b = v + (r() - 0.5) * 40;
            c.fillStyle = ['#ea629a', '#ffa6c6', '#ffd5ec', '#ffeff7'][i % 4];
            c.beginPath();
            c.ellipse(a, b, r() * 5 + 2, 3, i, 0, tau);
            c.fill();
          }
      };
      branch(-18, 10, W * 0.15, 0.28, 5);
      c.fillStyle = dark
        ? gradient(c, 125, H, '#825e89', '#183866', '#082444')
        : gradient(c, 125, H, '#f8cddd', '#68c6cb', '#277294');
      c.fillRect(0, 125, W, H);
      for (let j = 0; j < 900; j++) {
        c.fillStyle = j % 2 ? '#ffdeed31' : '#d6ffff2e';
        c.fillRect(r() * W, 125 + r() * 235, 2 + r() * 34, r() * 2);
      }
      for (const [a, b, radius] of rocks) {
        const x = a * W,
          y = water(b * 300);
        c.fillStyle = '#072a4180';
        c.beginPath();
        c.ellipse(x + 6, y + 5, radius + 9, radius * 0.72, 0, 0, tau);
        c.fill();
        const g = c.createRadialGradient(x - radius * 0.4, y - radius * 0.65, 1, x, y, radius * 1.1);
        g.addColorStop(0, dark ? '#987c9f' : '#ffecda');
        g.addColorStop(0.5, dark ? '#424372' : '#8896a0');
        g.addColorStop(1, '#162c47');
        c.fillStyle = g;
        c.beginPath();
        c.ellipse(x, y - radius * 0.32, radius, radius * 0.8, -0.23, 0, tau);
        c.fill();
        c.strokeStyle = '#daf9ff9e';
        c.lineWidth = 1.5;
        c.beginPath();
        c.ellipse(x, y, radius + 4, radius * 0.64, 0, 0.4, 4);
        c.stroke();
      }
      for (const v of petals) v.x *= W / (oldW || 1);
      oldW = W;
    }
    function draw(dt: number, _action: boolean) {
      begin();
      const c = ctx,
        u = 51 * p.current;
      const velocity = hypot(pointer.vx, pointer.vy);
      if (velocity > 2 && pointer.age < 0.14) {
        if (pointer.y < 125) gust = clamp(pointer.vx * 7, -177, 177);
        else {
          stir = 1;
          swirls++;
          rings.push({ x: pointer.x, z: (pointer.y - 125) / 0.76, age: 0 });
        }
      }
      gust *= exp(-dt * 2);
      stir *= exp(-dt * 2.5);
      // Potential flow around a cylinder, with a staggered pair of advected wake eddies.
      function flow(x: number, z: number) {
        let dx = u + 4 * sin(z * 0.05 + t),
          dz = 4 * cos(x * 0.041 + t);
        for (const [a, b, radius] of rocks) {
          const X = x - a * W,
            Z = z - b * 300,
            d2 = max(radius * radius, X * X + Z * Z),
            q = (radius * radius) / d2;
          dx -= (u * q * (X * X - Z * Z)) / d2;
          dz -= (2 * u * q * X * Z) / d2;
          for (const sign of [-1, 1]) {
            const phase = (t * 0.37 + (sign + 1) * 0.25) % 1;
            const A = X - radius * (1.26 + phase * 2.4),
              B = Z - sign * radius * 0.62;
            const w = exp(-(A * A + B * B) / (1.38 * radius * radius)) * sin(PI * phase);
            dx -= w * (u * 1.7 - sign * B * 4);
            dz -= w * (sign * A * 4 + B * 0.85);
          }
        }
        if (stir > 0.02)
          for (const sign of [-1, 1]) {
            const A = x - pointer.x - sign * 30,
              B = z - (pointer.y - 125) / 0.76;
            const w = stir * exp(-(A * A + B * B) / 5300);
            dx += w * (A * 4 - sign * B * 6);
            dz += w * (B * 4 + sign * A * 6);
          }
        return [dx, dz];
      }
      for (let i = 0; i < 104; i++) {
        let x = (i * 31 + t * u * 0.75) % W,
          z = (i * 149) % 300;
        c.beginPath();
        c.moveTo(x, water(z));
        for (let k = 0; k < 8; k++) {
          const [a, b] = flow(x, z);
          x += a * 0.09;
          z += b * 0.09;
          c.lineTo(x, water(z));
        }
        c.strokeStyle = i % 3 ? '#b3fffe3d' : '#ffebfa88';
        c.lineWidth = i % 3 ? 0.7 : 1.2;
        c.stroke();
      }
      const grid = new Map<number, typeof petals>();
      pairs = 0;
      for (const v of petals)
        if (!v.height) {
          const [a, b] = flow(v.x, v.z);
          v.vx = a;
          v.vz = b;
          const key = Math.floor(v.x / 22) + 4096 * Math.floor(v.z / 22);
          for (const j of [-4096, 0, 4096])
            for (const k of [-1, 0, 1]) {
              const bucket = grid.get(key + j + k);
              if (!bucket) continue;
              for (const other of bucket) {
                const x = other.x - v.x,
                  z = other.z - v.z,
                  d = hypot(x, z);
                if (d >= 22 || !d) continue;
                if (d < 12) pairs++;
                const force = d < 9 ? (d - 9) * 6 : p.bond * 13 * exp((8 - d) * 0.13);
                v.vx += (force * x) / d;
                v.vz += (force * z) / d;
                other.vx -= (force * x) / d;
                other.vz -= (force * z) / d;
              }
            }
          if (!grid.has(key)) grid.set(key, []);
          grid.get(key)!.push(v);
        }
      let floating = 0;
      for (const v of petals) {
        if (v.height) {
          v.height = max(0, v.height - dt * (34 + 42 * v.f + 11 * sin(t + v.a)));
          v.x = (v.x + dt * (p.breeze * 60 + gust + 27 * sin(t * 2 + v.b)) + W) % W;
          v.a += dt * (1.4 + v.f);
          v.b += dt * 4;
          if (!v.height) {
            contacts++;
            rings.push({ x: v.x, z: v.z, age: 0 });
          }
        } else {
          floating++;
          v.x += dt * v.vx;
          v.z = clamp(v.z + dt * v.vz, 1, 300);
          v.a += dt * (v.vz * 0.06 + 0.3);
          for (const [a, b, radius] of rocks) {
            const x = v.x - W * a,
              z = v.z - b * 300,
              d = hypot(x, z);
            if (d < radius + 2 && d) {
              v.x = a * W + (x * (radius + 2)) / d;
              v.z = b * 300 + (z * (radius + 2)) / d;
            }
          }
          if (v.x > W + 10 || v.x < -12) {
            v.x = r() * W * 0.8;

            v.z = r() * 300;
            v.height = water(v.z) + 12;
          }
        }
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const ring = rings[i];
        ring.age += dt;
        ring.x += dt * u * 0.52;
        if (ring.age > 1.25) {
          rings.splice(i, 1);
          continue;
        }
        c.globalAlpha = 1 - ring.age * 0.8;
        c.strokeStyle = '#fff8fd';
        for (const f of [1, 0.67]) {
          const size = 2 + ring.age * 40 * f;
          c.beginPath();
          c.ellipse(ring.x, water(ring.z), size, size * 0.47, 0, 0, tau);
          c.stroke();
        }
        glow(c, ring.x, water(ring.z), 12, '#ffb6d599');
      }
      c.globalAlpha = 1;
      const pink = c.createLinearGradient(-4, -6, 3, 7);
      pink.addColorStop(0, '#fffaff');
      pink.addColorStop(0.52, '#ffbddb');
      pink.addColorStop(1, '#ed4489');
      for (const v of petals) {
        const x = v.x,
          y = water(v.z) - v.height;
        if (y < -10) continue;
        c.save();
        c.translate(x, y);
        c.scale(v.f, (v.height ? 0.98 : 0.62) * v.f);
        c.rotate(v.a);
        if (v.height) c.scale(cos(v.b), 1);
        else {
          c.fillStyle = '#32235047';
          c.translate(1, 3);
          c.fill(petal);
          c.translate(-1, -3);
        }
        c.fillStyle = pink;
        c.fill(petal);
        c.restore();
      }
      Object.assign(canvas.dataset, { contacts, floating, pairs, swirls, rings: rings.length });
      metric = floating + (zh ? ' 片漂浮' : ' afloat');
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
      if (changed) {
        canvas.width = width;
        canvas.height = height;
        H = 360;
        W = (H * width) / height;
        scale = height / H;
        resize();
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

      canvas.width = canvas.height = 1;
      canvas.remove();
    };
  }, []);
  return <div ref={root} style={{ width: '100%', height: '100%', overflow: 'hidden' }} />;
}
