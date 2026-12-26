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
  eta?: number;
  frequency?: number;
  slant?: number;
};
const defaults = {
  eta: 3,
  frequency: 1,
  slant: 0.28,
  theme: 'light',
  lang: 'en',
  timeScale: 1,
  maxDpr: 2,
  runState: 'active',
  action: 0,
} as const;
export default function DielectricLightningStorm(props: Props) {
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
    const cols = 65,
      rows = 57,
      cells = cols * rows;
    const potential = new Float32Array(cells),
      parent = new Int32Array(cells),
      weight = new Float32Array(cells);
    const fringe = new Set<number>();
    const points = new Map<number, [number, number]>();
    const branches = new Map<number, number[]>(),
      channel = new Set<number>();
    const rain = Array.from({ length: 330 }, () => [r(), r(), r()]);
    const clouds = document.createElement('canvas'),
      cc = clouds.getContext('2d')!;
    let credit = 0,
      target = 0,
      strikes = 0,
      age = 0,
      flash = 0,
      rod = false,
      x0 = 0,
      y0 = 0,
      steps = 0,
      extras = 1,
      peak = 0;
    function split(x: number, y: number, u: number, v: number, k: number, path: number[]) {
      if (!k) {
        path.push(u, v);
        return;
      }
      const dx = (r() - 0.5) * 0.52,
        a = (x + u) / 2 + (v - y) * dx,
        b = (y + v) / 2 + (x - u) * dx;
      split(x, y, a, b, k - 1, path);
      split(a, b, u, v, k - 1, path);
    }
    function add(i: number, from: number) {
      parent[i] = from;
      potential[i] = 0;
      fringe.delete(i);
      const x = i % cols,
        y = Math.floor(i / cols);
      const point: [number, number] =
        i === target
          ? [x0, y0]
          : [((x + 0.56 * (r() - 0.5)) * W) / (cols - 1), ((y + 0.55 * (r() - 0.5)) * H) / (rows - 1)];
      points.set(i, point);
      if (i !== from) {
        const a = points.get(from)!,
          line = [...a];
        split(...a, ...point, 2, line);
        branches.set(i, line);
      }
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++) {
          const j = i + dx + dy * cols;
          if (x + dx > 0 && x + dx < cols - 1 && y + dy > 0 && y + dy < rows - 1 && parent[j] === -1)
            fringe.add(j);
        }
    }
    function strike(x: number, y: number, pin: boolean) {
      rod = pin;
      age = 0;
      flash = 0;
      steps = 0;
      extras = r() > 0.5 ? 1 : 2;
      x0 = x;
      y0 = y;
      const X = clamp(Math.round((x / W) * 64), 1, 63),
        Y = clamp(Math.round((y / H) * 56), 1, 55);
      target = Y * cols + X;
      parent.fill(-1);
      points.clear();
      branches.clear();
      channel.clear();
      fringe.clear();
      const start = clamp(Math.round(X + (r() - 0.5) * 22), 8, 55);
      for (let i = 0; i < cells; i++) {
        const dy = Math.floor(i / cols);
        potential[i] = pin ? Math.min(1, 5 / (hypot(X - (i % cols), Y - dy) + 2)) : clamp((dy - 7) / (Y - 7));
      }
      const origin = start + cols * 6 === target ? start + cols * 5 : start + cols * 6;
      add(origin, origin);
    }
    function click(e: PointerEvent) {
      const b = canvas.getBoundingClientRect();
      strike(((e.clientX - b.left) * W) / b.width, ((e.clientY - b.top) * H) / b.height, true);
    }
    canvas.onpointerdown = click;
    function advance() {
      // Dirichlet electrodes, conductive branches at zero. Gauss–Seidel sweeps
      // continue from the previous potential after each new conducting cell.
      potential[target] = 1;
      for (let pass = 0; pass < 6; pass++) {
        // Insulating side walls prevent spurious strikes along the grid border.
        for (let i = cols; i < cells - cols; i += cols) {
          potential[i] = potential[i + 1];
          potential[i + cols - 1] = potential[i + cols - 2];
        }
        for (let y = 1; y < rows - 1; y++)
          for (let x = 1; x < cols - 1; x++) {
            const i = y * cols + x;
            if (parent[i] >= 0 || i === target || (!rod && y >= Math.floor(target / cols))) continue;
            potential[i] =
              (potential[i - 1] + potential[i + 1] + potential[i - cols] + potential[i + cols]) * 0.25;
          }
      }
      let total = 0;
      for (const i of fringe) {
        const d = hypot((target % cols) - (i % cols), Math.floor(target / cols) - Math.floor(i / cols));
        weight[i] = potential[i] ** p.eta * (rod ? 1 + 380 / (1 + d * d) : 1);
        total += weight[i];
      }
      let threshold = r() * total,
        pick = 0;
      for (const i of fringe) {
        threshold -= weight[i];
        if (threshold <= 0) {
          pick = i;
          break;
        }
      }
      if (fringe.has(target)) pick = target;
      if (!pick || steps > 135) {
        let best = Infinity;
        for (const i of fringe) {
          const d = hypot((target % cols) - (i % cols), Math.floor(target / cols) - Math.floor(i / cols));
          if (d < best) {
            best = d;
            pick = i;
          }
        }
      }
      let anchor = pick;
      for (const offset of [-cols, -cols + 1, -cols - 1, 1, -1, cols, cols + 1, cols - 1])
        if (parent[pick + offset] >= 0) {
          anchor = pick + offset;
          break;
        }
      add(pick, anchor);
      steps++;
      if (pick === target || (!rod && Math.floor(pick / cols) >= Math.floor(target / cols))) {
        let j = pick;
        while (parent[j] !== j) {
          channel.add(j);
          j = parent[j];
        }
        [x0, y0] = points.get(pick)!;
        age = 0;
        strikes++;
      }
    }
    function backdrop() {
      bg.fillStyle = dark
        ? gradient(bg, 0, H, '#090b23', '#3e386a', '#5262a0')
        : gradient(bg, 0, H, '#9BB0CA', '#C8D6E6');
      bg.fillRect(0, 0, W, H);
      for (let i = 0; i < 3; i++) {
        bg.fillStyle = dark ? '#181c39' : '#586f89';
        bg.beginPath();
        for (let x = 0; x <= W; x += 2)
          bg.lineTo(x, 290 - 9 * sin(x * 0.034 + i) - 7 * cos(x * 0.018) - r() * 4);
        bg.lineTo(W, H);
        bg.lineTo(0, H);
        bg.fill();
      }
      bg.fillStyle = gradient(bg, 300, H, dark ? '#423876' : '#809aba', dark ? '#080c24' : '#253b5c');
      bg.fillRect(0, 300, W, 60);
      clouds.width = canvas.width;
      clouds.height = canvas.height;
      cc.setTransform(scale, 0, 0, scale, 0, 0);
      for (let i = 0; i < 220; i++) {
        const x = r() * W,
          y = 90 - 95 * r() + 20 * sin(x * 0.038),
          rad = 24 + 34 * r();
        const g = cc.createRadialGradient(x, y - 5, 1, x, y, rad);
        g.addColorStop(0, dark ? '#121734' : '#394f70');
        g.addColorStop(0.48, dark ? '#22244b' : '#687f9c');
        g.addColorStop(0.81, dark ? '#4c508034' : '#e3f2ff4c');
        g.addColorStop(1, '#8290bf00');
        cc.fillStyle = g;
        cc.fillRect(x - rad, y - rad, rad * 2, 2 * rad);
      }
      strike(W * 0.55, 300, false);
    }
    function draw(dt: number, action: boolean) {
      if (action) strike(W * (0.25 + r() * 0.5), 300, false);
      if (!channel.size && dt) {
        credit += dt * 150 * p.frequency;
        const goal = steps + Math.floor(credit);
        credit %= 1;
        while (steps < goal && !channel.size) advance();
      } else if (channel.size) {
        age += dt;
        if (age > max(0.91, 2.15 / p.frequency)) strike(W * (0.22 + r() * 0.56), 300, false);
      }
      flash = 0;
      if (channel.size)
        for (let i = 0; i <= extras; i++) {
          const u = age - i * 0.245;
          if (u >= 0) flash += exp(-max(0, u - 0.115) * 8) / (1 + i * 0.35);
        }
      flash = clamp(flash);
      peak = max(peak, flash);
      begin();
      const c = ctx,
        offset = sin(t * 0.43) * W * 0.06;
      c.drawImage(clouds, offset - W * 0.07, 0, W * 1.14, H);
      c.globalAlpha = 0.54;
      c.drawImage(clouds, -offset - W * 0.1, -22, W * 1.24, H * 0.95);
      c.globalAlpha = 1;
      const rootPoint = points.values().next().value!;
      c.globalAlpha = 0.18 + 0.74 * flash;
      for (const radius of [178, 97, 41]) glow(c, rootPoint[0], 83, radius, dark ? '#918affaa' : '#e9f6ffab');
      c.globalAlpha = 1;
      if (rod && !channel.size) {
        glow(c, x0, y0, 29, '#ffd07bcc');
        c.strokeStyle = '#ffcb7a';
        c.beginPath();
        c.arc(x0, y0, 8, 0, tau);
        c.stroke();
      }
      const progress = clamp(age * 17);
      for (const main of [false, true]) {
        c.beginPath();
        for (const [i, line] of branches) {
          if (main !== channel.has(i)) continue;

          c.moveTo(line[0], line[1]);
          for (let j = 2; j < line.length; j += 2) c.lineTo(line[j], line[j + 1]);
        }
        c.globalAlpha = main ? min(1, 0.06 + flash * 2.4) : channel.size ? exp(-age * 2.4) : 0.62;
        c.lineJoin = 'round';
        c.lineWidth = main ? 4.5 : 1.48;
        c.shadowBlur = main ? 14 : 4;
        c.shadowColor = dark ? '#a3acff' : '#553cff';
        c.strokeStyle = dark ? '#acaafa' : '#4235e0';
        c.stroke();
        if (main) {
          // The ionized path remains visible ahead of the advancing hot core.
          if (progress < 1) {
            c.beginPath();
            let drawn = 0;
            for (const node of channel) {
              const path = branches.get(node)!;
              c.moveTo(path[0], path[1]);
              for (let i = 2; i < path.length; i += 2) c.lineTo(path[i], path[i + 1]);
              if (++drawn > progress * channel.size) break;
            }
          }
          c.lineWidth = 2.1;
          c.strokeStyle = '#fafbff';
          c.stroke();
        }
        c.shadowBlur = 0;
      }
      c.globalAlpha = 1;
      if (channel.size) {
        c.globalAlpha = flash;
        glow(c, x0, y0, 62, '#d6cfffed');
        c.globalAlpha = 1;
      }
      c.strokeStyle = dark ? '#ecfaff' : '#405785';
      c.globalAlpha = 0.18 + flash * 0.56;
      c.lineWidth = 0.83;
      c.beginPath();
      for (const [a, b, d] of rain) {
        const y = ((b + t * (0.65 + d)) % 1) * H,
          x = (a * W + y * p.slant + W) % W;
        c.moveTo(x, y);
        c.lineTo(x + 10 * p.slant, 10 * d + y);
      }
      c.stroke();
      for (let i = 0; i < 310; i++) {
        const y = i % 60,
          x = (i * 89.7 + t * 6) % W;
        c.globalAlpha = 0.34;
        c.fillStyle = '#b1d5ed';
        c.fillRect(x, 300 + y, 6 * sin(i + t) + 6, 0.72);
        if (channel.size && i < 60) {
          c.globalAlpha = flash ** 0.6 * (0.9 - y / 94);
          c.fillStyle = '#f7f5ff';
          c.fillRect(x0 + sin(y * 3 + t * 8) * (y * 0.32 + 3) - 6, 300 + y, 10 + 9 * sin(y * 13), 0.81);
        }
      }
      c.globalAlpha = 1;
      Object.assign(canvas.dataset, {
        strikes,
        flash,
        peak,
        branches: branches.size,
        channel: channel.size,
        hitX: x0 / W,
        hitY: y0 / H,
      });
      metric = strikes + (zh ? ' 次回击' : ' strokes');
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
