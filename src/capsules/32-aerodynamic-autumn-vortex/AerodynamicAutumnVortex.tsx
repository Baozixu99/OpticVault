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
  wind?: number;
  inertia?: number;
  lift?: number;
};
const defaults = {
  wind: 0.28,
  inertia: 1,
  lift: 1,
  theme: 'light',
  lang: 'en',
  timeScale: 1,
  maxDpr: 2,
  runState: 'active',
  action: 0,
} as const;
export default function AerodynamicAutumnVortex(props: Props) {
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
    // The two silhouettes and veins share a petiole at (0, 9).
    const fan = new Path2D(
      'M0 9 Q-2 4 -11 0 C-14 -6 -8 -11 -2 -10 Q-1 -8 0 -4 Q1 -6 2 -11 C7 -12 15 -6 12 -1 Q4 3 0 9 M0 8 L1 15',
    );
    const maple = new Path2D(
      'M0 8 Q-4 7 -8 9 L-6 6 L-13 2 L-10 0 L-12 -6 L-5 -3 L-6 -9 L-3 -7 L0 -14 L3 -7 L6 -9 L5 -3 L12 -6 L10 0 L13 2 L6 6 L8 9 Q4 7 0 8 L1 14',
    );
    const veins = new Path2D();
    for (let j = -2; j <= 2; j++) {
      veins.moveTo(0, 8);
      veins.quadraticCurveTo(j * 1.6, 1, j * 4.7, -10 + abs(j) * 3.8);
    }
    const make = (landed: boolean) => ({
      x: r() * W,
      y: landed ? 0 : r() * 310,
      z: r(),
      vx: r() * 26,
      vy: 30 + r() * 16,
      vz: 0,
      pitch: r() * tau,
      roll: r() * tau,
      yaw: r() * tau,
      omega: (r() - 0.5) * 9,
      spin: r() * 3 - 1.5,
      red: r() < 0.48,
      inertia: 0.55 + 1.62 * r(),
      size: 0.69 + r() * 0.76,
    });
    type Leaf = ReturnType<typeof make>;
    const bed: Array<Leaf | undefined> = [],
      air: Leaf[] = [];
    let head = 0,
      landings = 0,
      lifted = 0,
      wx = 0,
      drift = 0,
      power = 0,
      oldW = 0;
    const floor = (z: number) => 296 + z * 58;
    function backdrop() {
      const c = bg;
      c.fillStyle = dark
        ? gradient(c, 0, H, '#151333', '#613249', '#2a203b')
        : gradient(c, 0, H, '#ffce80', '#fff6d4', '#bd7554');
      c.fillRect(0, 0, W, H);
      glow(c, W * 0.62, 109, 195, dark ? '#ffc5679a' : '#ffffefff');
      for (let k = 0; k < 3; k++) {
        for (let i = 0; i < 14; i++) {
          const x = r() * W,
            y = 290 + r() * 24;
          c.lineWidth = 2 + r() * 7;
          c.strokeStyle = dark ? '#160f284d' : '#80411f36';
          c.beginPath();
          c.moveTo(x, y);
          c.quadraticCurveTo(x + 16, 163, x - 14, -15);
          c.stroke();
        }
        for (let i = 0; i < 130; i++)
          glow(c, r() * W, r() ** 2 * 245, 12 + r() * 58, r() < 0.42 ? '#e7442052' : '#ffbc3842');
      }
      c.fillStyle = gradient(c, 277, H, dark ? '#371735' : '#ab6237', dark ? '#160e20' : '#623729');
      c.fillRect(0, 277, W, 83);
      for (let i = 0; i < 40; i++) glow(c, r() * W, r() * 280, 3 + r() * 20, '#ffedb679');
      if (!bed.length) {
        for (let j = 0; j < 450; j++) {
          const v = make(true);
          v.y = floor(v.z);
          bed.push(v);
        }
        for (let j = 0; j < 87; j++) air.push(make(false));
      } else for (const v of [...bed, ...air]) if (v) v.x *= W / oldW;
      oldW = W;
    }
    function paint(v: Leaf, rest: boolean) {
      const c = ctx,
        sz = v.size * (0.54 + v.z * 0.56),
        a = v.pitch,
        b = v.roll;
      const normal = cos(a) * cos(b),
        light = clamp(0.5 + 0.5 * (0.7 * normal - 0.43 * sin(a) + 0.4 * sin(b)));
      c.save();
      c.translate(v.x, v.y);
      if (rest) {
        c.fillStyle = '#240a1a57';
        c.beginPath();
        c.ellipse(3, 4, 14 * sz, 4 * sz, 0, 0, tau);
        c.fill();
      }
      c.rotate(v.yaw);
      c.transform(sz * cos(b), sz * sin(a) * sin(b), 0, sz * cos(a) * (rest ? 0.87 : 1), 0, 0);
      c.fillStyle =
        'hsl(' +
        (v.red ? 6 + 12 * light : 31 + 19 * light) +
        ' 95% ' +
        ((dark ? 32 : 37) + 29 * light) +
        '%)';
      const leaf = v.red ? maple : fan;
      c.fill(leaf);
      c.lineWidth = 0.67;
      c.strokeStyle = v.red ? '#742331aa' : '#a352218c';
      c.stroke(leaf);
      c.strokeStyle = 'rgba(255,246,192,' + (0.22 + light * 0.45) + ')';
      c.stroke(veins);
      c.restore();
    }
    function integrate(v: Leaf, dt: number) {
      const x = v.x - wx,
        z = (v.z - 0.7) * 125,
        d = x * x + z * z;
      const influence = exp(-d / 10100) * power;
      const u = v.vx - p.wind * 92 - 17 * sin(t * 1.4 + v.y * 0.02) + z * influence * 3.7;
      const w = v.vy + influence * 228;
      const cs = cos(v.pitch),
        sn = sin(v.pitch);
      const tang = u * cs + w * sn,
        normal = w * cs - u * sn,
        speed = max(1, hypot(u, w));
      // Translational and rotational circulation, with quadratic plate drag.
      const gamma = (1.32 * tang * normal) / speed - 4.2 * v.omega;
      const drag = 0.071 * normal * abs(normal);
      v.vx += dt * (sn * drag - 0.047 * gamma * w - 0.009 * u * speed - x * influence * 9);
      v.vy += dt * (189 - cs * drag + 0.047 * gamma * u - 0.009 * w * speed);
      const inertia = v.inertia * p.inertia;
      const torque =
        -0.009 * tang * normal + 0.12 * v.omega * abs(normal) - 0.39 * abs(v.omega) * v.omega - 1.5 * v.omega;
      v.omega = clamp(v.omega + (dt * torque) / inertia, -12, 12);
      v.pitch += dt * v.omega;
      v.spin += dt * (0.032 * u + influence * 5 - v.spin * 0.7);
      v.roll += dt * v.spin;
      v.yaw += dt * (0.27 * v.omega + influence * 2);
      v.vz += dt * (influence * (x * 0.067 - z * 0.01) - v.vz * 2);
      v.z += dt * v.vz;
      if (v.z > 1 || v.z < 0) {
        v.vz *= -0.54;
        v.z = clamp(v.z);
      }
      v.x = (v.x + v.vx * dt + W) % W;
      v.y += v.vy * dt;
    }
    function draw(dt: number, _action: boolean) {
      begin();
      const speed = hypot(pointer.vx, pointer.vy);
      if (pointer.y > H * 0.65 && pointer.age < 0.2 && speed > 3) {
        wx = pointer.x;
        drift = clamp(pointer.vx * 3, -90, 90);
        power = clamp(speed / 14, 0.68, 1.25) * p.lift;
      }
      wx += dt * drift;
      power *= exp(-dt * 1.5);
      if (power > 0.25)
        for (let j = 0; j < bed.length; j++) {
          const v = bed[j];
          if (!v || abs(v.x - wx) > 95 || r() > dt * power * 10) continue;
          v.vy = -105 - r() * 141;
          v.vx = drift + sin(j) * 78;
          v.omega = 12 * r() - 6;
          v.spin = r() * 8 - 4;
          bed[j] = undefined;
          air.push(v);
          lifted++;
        }
      if (power > 0.1) {
        const c = ctx;
        c.strokeStyle = '#ffd68860';
        for (let i = 0; i < 6; i++) {
          c.beginPath();
          c.ellipse(wx, 300 - i * 33, 68 + i * 4, 8, -0.13, t * 7 + i, t * 7 + i + 2.7);
          c.stroke();
        }
      }
      for (let j = air.length - 1; j >= 0; j--) {
        const v = air[j],
          steps = Math.ceil(dt * 120);
        for (let i = 0; i < steps; i++) integrate(v, dt / steps);
        if (v.y >= floor(v.z)) {
          v.y = floor(v.z);
          air.splice(j, 1);
          // Refill lifted slots before recycling the oldest ground contact.
          const gap = bed.indexOf(undefined);
          if (gap >= 0) bed[gap] = v;
          else {
            bed[head] = v;
            head = (head + 1) % bed.length;
          }
          landings++;
        }
      }
      while (air.length < 87) {
        const v = make(false);
        v.y = -15 - r() * 84;
        air.push(v);
      }
      let count = 0;
      for (let j = 0; j < bed.length; j++) {
        const v = bed[(head + j) % bed.length];
        if (v) {
          count++;
          paint(v, true);
        }
      }
      for (const v of air) paint(v, false);
      Object.assign(canvas.dataset, { ground: count, lifted, landings, air: air.length });
      metric = count + (zh ? ' 片落叶' : ' grounded');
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
