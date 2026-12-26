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
  snowfall?: number;
  repose?: number;
  wind?: number;
  solar?: boolean;
};
const defaults = {
  snowfall: 1,
  repose: 38,
  wind: 0.2,
  solar: false,
  theme: 'light',
  lang: 'en',
  timeScale: 1,
  maxDpr: 2,
  runState: 'active',
  action: 0,
} as const;
export default function AvalancheSnowAccumulation(props: Props) {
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
    const crystal = document.createElement('canvas'),
      ice = crystal.getContext('2d')!;
    crystal.width = crystal.height = 64;
    ice.translate(32, 32);
    ice.lineWidth = 2.6;
    ice.strokeStyle = 'white';
    ice.shadowBlur = 4;
    ice.shadowColor = '#75cbff';
    for (let i = 0; i < 6; i++) {
      ice.beginPath();
      ice.moveTo(0, 0);
      ice.lineTo(0, -29);
      for (let j = 1; j <= 3; j++)
        for (const sign of [-1, 1]) {
          ice.moveTo(0, -j * 6);
          ice.lineTo(sign * 9, -j * 6 - 7);
          ice.moveTo(sign * 5, -j * 6 - 4);
          ice.lineTo(sign * 5, -j * 6 - 8);
        }
      ice.stroke();
      ice.rotate(PI / 3);
    }
    const flakes = Array.from({ length: 2740 }, (_, i) => ({
      x: r(),
      y: r() * H,
      vx: 0,
      vy: 0,
      a: r() * tau,
      layer: i % 5 < 2 ? 0 : 3,
      z: i < 1580 ? 0.3 : i < 2520 ? 0.62 : 1,
    }));
    const shelves = [
      [0.07, 0.57, 0.32],
      [0.45, 0.94, 0.51],
      [0.13, 0.68, 0.7],
      [0, 1, 0.956],
    ].map(([l, b, y]) => ({ l, b, y: y * H, h: new Float64Array(Math.ceil((b - l) * 420)), dx: 0 }));
    type Clump = { x: number; y: number; vx: number; vy: number; mass: number; start: number };
    const spills: Clump[] = [],
      dust: Clump[] = [];
    let width = 0,
      avalanches = 0,
      melt = 0,
      storm = 0,
      input = 0,
      initial = 0,
      cleared = 0;
    function mass() {
      return (
        shelves.reduce((sum, k) => sum + k.h.reduce((s, v) => s + v * k.dx, 0), 0) +
        spills.reduce((s, v) => s + v.mass, 0)
      );
    }
    function clear() {
      cleared += mass();
      spills.length = 0;
      for (const k of shelves) k.h.fill(0);
    }
    canvas.ondblclick = clear;
    function backdrop() {
      const c = bg;
      c.fillStyle = dark
        ? gradient(c, 0, H, '#08152e', '#193958', '#405b79')
        : gradient(c, 0, H, '#DAE7F6', '#EDF3FB');
      c.fillRect(0, 0, W, H);
      glow(c, 0.7 * W, 70, 140, dark ? '#31719788' : '#ffffffed');
      // Broken ridge lines and snowy conifers in three atmospheric layers.
      for (let k = 0; k < 3; k++) {
        const profile = (x: number) =>
          H *
          (0.35 +
            k * 0.176 +
            0.1 * cos((11 * x) / W + k * 3) +
            0.032 * sin(x * 0.12 + k) +
            0.012 * sin(0.39 * x));
        c.fillStyle = dark ? ['#163056', '#102743', '#0b192f'][k] : ['#b0cce5', '#91b6d8', '#6d96bd'][k];
        c.beginPath();
        c.moveTo(0, H);
        for (let x = 0; x < W; x += 2) c.lineTo(x, profile(x));
        c.lineTo(W, H);
        c.fill();
        for (let i = 0; i < 150; i++) {
          const x = r() * W,
            y = profile(x) + 7,
            h = (0.3 + r()) * (k ? 24 + k * 9 : 7);
          for (let j = 0; j < 4; j++) {
            const w = h * (0.065 + j * 0.042);
            c.beginPath();
            c.moveTo(x - w * 1.52, y - h * (0.56 - j * 0.19));
            c.lineTo(x, y - h + j * h * 0.17);
            c.lineTo(x + w * 1.52, y - h * (0.56 - j * 0.19));
            c.fill();
          }
        }
      }
      if (dark) {
        const x = 0.77 * W;
        const g = c.createLinearGradient(x, 43, x * 0.54, H);
        g.addColorStop(0, '#fff7b977');
        g.addColorStop(0.35, '#ffc06a65');
        g.addColorStop(1, '#ffca7b09');
        c.filter = 'blur(8px)';
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(x - 10, 40);
        c.lineTo(x + 8, 40);
        c.lineTo(x + 0.12 * W, H);
        c.lineTo(0, H);
        c.fill();
        c.filter = 'none';
        c.strokeStyle = '#061630';
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(x + 42, -2);
        c.lineTo(x, 21);
        c.lineTo(x, 38);
        c.stroke();
        c.fillStyle = '#ffeba8';
        c.fillRect(x - 11, 37, 22, 5);
        glow(c, x, 40, 58, '#ffb754e8');
      }
      for (const k of shelves) {
        k.dx = ((k.b - k.l) * W) / k.h.length;
        const x = k.l * W,
          w = (k.b - k.l) * W;
        c.fillStyle = gradient(
          c,
          k.y,
          k.y + 13,
          '#bceeff',
          dark ? '#265079' : '#6384a6',
          dark ? '#0d1b33' : '#2c547d',
        );
        c.fillRect(x, k.y, w, k.b === 1 ? 32 : 12);
        c.fillStyle = '#ebffff99';
        c.fillRect(x + 1, k.y + 1, w - 2, 0.9);
        for (let j = 0; j < Math.ceil(w / 6); j++) {
          const X = x + r() * w,
            h = r() ** 3 * 11;
          c.fillStyle = dark ? '#7edaff52' : '#dbefff77';
          c.beginPath();
          c.moveTo(X - 1, k.y + 11);
          c.lineTo(X + 0.4, k.y + 12 + h);
          c.lineTo(X + 2, k.y + 10);
          c.fill();
        }
        if (!width)
          k.h.forEach((_, i) => {
            k.h[i] = 10 + 2.5 * sin(i * 0.052) + 1.7 * cos(i * 0.093) + 3 * cos(i * 0.035);
          });
      }
      if (!width) {
        for (const f of flakes) f.x *= W;
        initial = mass();
      } else if (width !== W) {
        for (const f of flakes) f.x *= W / width;
        for (const k of shelves) for (let i = 0; i < k.h.length; i++) k.h[i] *= width / W;
      }
      width = W;
    }
    function deposit(x: number, from: number, to: number, v: number, start: number) {
      for (let j = start; j < shelves.length; j++) {
        const k = shelves[j],
          i = Math.floor((x - k.l * W) / k.dx);
        if (i < 0 || i >= k.h.length || from > k.y || to < k.y - k.h[i]) continue;
        k.h[i] += v / k.dx;
        return true;
      }
      return false;
    }
    function shed(layer: number, i: number, depth: number, kick: number) {
      const k = shelves[layer],
        x = k.l * W + (i + 0.5) * k.dx;
      const clump = {
        x,
        y: k.y - k.h[i] + depth / 2,
        vx: kick,
        vy: -15 - r() * 30,
        mass: depth * k.dx,
        start: layer + 1,
      };
      spills.push(clump);
      k.h[i] -= depth;
      for (let j = 0; j < 3; j++) dust.push({ ...clump, vx: kick + r() * 50 - 25, vy: -r() * 65, mass: r() });
    }
    function draw(dt: number, action: boolean) {
      begin();
      const c = ctx;
      if (action) storm = 3;
      storm = max(0, storm - dt);
      const rate = p.snowfall * (storm ? 3 : 1),
        wind = p.wind * 55 + sin(t) * 8;
      const impulse = hypot(pointer.vx, pointer.vy),
        beam = pointer.age < 3 ? pointer.x : W * (0.5 + 0.25 * sin(t * 0.7));

      if (dt) {
        for (const [layer, k] of shelves.entries()) {
          const slope = Math.tan((p.repose * PI) / 180) * k.dx,
            arr = k.h;
          let blown = false;
          for (let i = 0; i < arr.length; i++) {
            const x = k.l * W + (i + 0.5) * k.dx;
            if (layer === 3 && arr[i] > 42) {
              const drain = (arr[i] - 42) * dt * 0.8;
              melt += drain * k.dx;
              arr[i] -= drain;
            }
            if (p.solar) {
              const amount = min(arr[i], dt * 25 * exp(-((x - beam) ** 2) / 640));
              arr[i] -= amount;
              melt += amount * k.dx;
            }
            if (
              layer < 3 &&
              arr[i] > 1 &&
              impulse > 5 &&
              hypot(x - pointer.x, k.y - pointer.y - arr[i]) < 52
            ) {
              shed(layer, i, arr[i] * 0.82, clamp(pointer.vx * 3, -160, 160));
              blown = true;
            }
          }
          if (blown) avalanches++;
          // Equal and opposite flux between columns. Reverse the sweep to avoid bias.
          let slip = 0;
          for (let pass = 0; pass < 4; pass++)
            for (let j = 1; j < arr.length; j++) {
              const i = pass % 2 ? arr.length - j : j,
                diff = arr[i] - arr[i - 1];
              if (abs(diff) > slope) {
                const q = (abs(diff) - slope) * 0.5 * Math.sign(diff);
                arr[i] -= q;
                arr[i - 1] += q;
                slip += abs(q) * k.dx;
              }
            }
          if (slip > 6) avalanches++;
          if (layer < 3)
            for (const end of [0, arr.length - 1]) {
              if (arr[end] > (storm ? 10 : 15)) {
                avalanches++;
                const sign = end ? 1 : -1;
                for (let j = 0; j < 14; j++) {
                  const i = end - j * sign;
                  shed(layer, i, arr[i] * (0.83 - j * 0.043), sign * (22 + r() * 24));
                }
              }
            }
        }
        for (let j = spills.length - 1; j >= 0; j--) {
          const b = spills[j],
            y = b.y;
          b.vy += 330 * dt;
          b.y += dt * b.vy;
          b.x = clamp(b.x + b.vx * dt, 0.01, W - 0.01);
          if (deposit(b.x, y, b.y, b.mass, b.start)) spills.splice(j, 1);
        }
      }
      for (const k of shelves) {
        const x = k.l * W;
        c.fillStyle = dark
          ? gradient(c, k.y - 19, k.y, '#ffe6be', '#81b7db', '#214578')
          : gradient(c, k.y - 16, k.y, '#ffffff', '#B8D8F8', '#709bc7');
        c.beginPath();
        k.h.forEach((v, i) => c.lineTo(x + (i + 0.5) * k.dx, k.y - v));
        c.lineTo(k.b * W, k.y);
        c.lineTo(x, k.y);
        c.fill();
        c.beginPath();
        k.h.forEach((v, i) => c.lineTo(x + (i + 0.5) * k.dx, k.y - v));
        c.strokeStyle = dark ? '#ffe7c7' : 'white';
        c.lineWidth = 2;
        c.stroke();
        for (let i = 6; i < k.h.length; i += 17) {
          const a = sin(3 * t + i * 13);
          if (a < 0.87 || !k.h[i]) continue;
          c.fillStyle = '#ffffff';
          const X = x + i * k.dx,
            Y = k.y - k.h[i] - 1;
          c.fillRect(X - 3, Y, 6, 0.8);
          c.fillRect(X, Y - 3, 0.8, 6);
        }
      }
      if (p.solar) {
        glow(c, beam, 130, 105, '#ffdc7c88');
        c.fillStyle = '#ffe58540';
        c.fillRect(beam - 19, 0, 38, H);
      }
      for (const f of flakes) {
        const y = f.y,
          z = f.z;
        // Stream function sin(ax+t) sin(by-t), differentiated in opposite axes.
        const a = f.x * 0.027 + t * 0.81,
          b = y * 0.032 - t * 0.64;
        const near = pointer.age < 0.2 ? exp(-((f.x - pointer.x) ** 2 + (y - pointer.y) ** 2) / 3900) : 0;
        f.vx +=
          (wind + 26 * sin(a) * cos(b) + 16 * sin(4 * t + f.a) - f.vx) * min(1, dt * 3) +
          near * pointer.vx * 2;
        f.vy += (16 + z * 39 - 20 * cos(a) * sin(b) + rate * 6 - f.vy) * min(1, dt * 3) - near * impulse * 2;
        f.x = (((f.x + f.vx * dt * (0.48 + z)) % W) + W) % W;
        f.y += f.vy * dt;
        const vol = (0.15 + z * 0.47) * rate;
        if (dt && deposit(f.x, y, f.y, vol, f.layer)) {
          input += vol;
          f.y = -r() * 24;
          f.x = r() * W;
        }
        if (f.y > H) {
          f.y = 0;
          f.x = r() * W;
        }
        const lit = dark && abs(f.x - (0.77 * W - 0.41 * (f.y - 40))) < f.y * 0.38;
        const size = (lit ? 1.5 : 1) * z;
        if (z === 1) {
          c.globalAlpha = lit ? 1 : 0.84;
          const d = (5 + 4 * sin(t + f.a) ** 2) * size;
          c.drawImage(crystal, f.x - d / 2, f.y - d / 2, d, d);
        } else {
          c.globalAlpha = lit ? 0.95 : z + 0.12;
          c.fillStyle = lit ? '#fff2bf' : 'white';
          c.fillRect(f.x, f.y, size * 2, size * 2.7);
        }
      }
      c.globalAlpha = 1;
      c.fillStyle = 'white';
      for (const b of spills) {
        c.beginPath();
        c.arc(b.x, b.y, Math.sqrt(b.mass), 0, tau);
        c.fill();
      }
      for (let i = dust.length - 1; i >= 0; i--) {
        const d = dust[i];
        d.mass -= dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vy += 108 * dt;
        if (d.mass < 0) dust.splice(i, 1);
        else {
          c.globalAlpha = d.mass;
          c.fillRect(d.x, d.y, 2, 2);
        }
      }
      c.globalAlpha = 1;
      const depth = shelves[3].h.reduce((a, b) => a + b) / 420;
      Object.assign(canvas.dataset, {
        snow: depth.toFixed(3),
        avalanches,
        melt,
        flakes: flakes.length,
        balance: mass() + melt + cleared - input - initial,
        volume: mass(),
        airborne: spills.length,
        storm,
        cleared,
      });
      metric = depth.toFixed(1) + ' px · ' + avalanches + (zh ? ' 次雪崩' : ' slips');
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
