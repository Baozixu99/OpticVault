import assert from 'node:assert/strict'
import { run } from './browser.mjs'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const dir = process.env.QA_DIR ?? '.qa-reports'
await mkdir(dir, { recursive: true })
// Measure a first visit, then a return after the new engines have come alive.
// Collect every animation-frame interval, without capping or averaging out stalls.
await run(async (page) => {
  await page.mouse.move(2, 2)
  const ready = (id) =>
    page.waitForFunction((id) => {
      const el = document.querySelector('[data-id="' + id + '"]')
      return el.dataset.ready === 'true' && !!el.querySelector('canvas')
    }, id)
  const runs = []
  await ready('omni-modal-astrolabe')
  await page.waitForTimeout(900)
  for (const down of [true, false]) {
    const result = await page.evaluate(async (down) => {
      const limit = document.documentElement.scrollHeight - innerHeight
      const frames = []
      const from = scrollY
      const target = down ? limit : 0
      await new Promise((resolve) => {
        const frame = (t) => {
          frames.push(t)
          const u = Math.min(1, (t - frames[0]) / 3200)
          scrollTo(0, from + (target - from) * u)
          if (u < 1) requestAnimationFrame(frame)
          else resolve()
        }
        requestAnimationFrame(frame)
      })
      const dt = frames.slice(1).map((t, i) => t - frames[i])
      const ordered = [...dt].sort((a, b) => a - b)
      const missed = dt.flatMap((ms, i) =>
        ms <= 1000 / 60 ? [] : [{ atMs: +(frames[i] - frames[0]).toFixed(1), intervalMs: +ms.toFixed(1) }],
      )
      return {
        from,
        to: scrollY,
        limit,
        frames: dt.length,
        fps: +((1000 * dt.length) / (frames.at(-1) - frames[0])).toFixed(1),
        p95ms: +ordered[Math.floor(0.95 * dt.length)].toFixed(1),
        maxMs: +ordered.at(-1).toFixed(1),
        within60HzBudget: +(100 * (1 - missed.length / dt.length)).toFixed(2),
        missed,
      }
    }, down)
    assert(result.limit > 2500)
    assert.equal(result.from, down ? 0 : result.limit)
    assert.equal(result.to, down ? result.limit : 0)
    if (down) {
      await ready('sakura-hanaikada-stream')
      await ready('aerodynamic-autumn-vortex')
      await ready('dendritic-frost-breath')
      await ready('dielectric-lightning-storm')
    } else await ready('omni-modal-astrolabe')
    await page.waitForTimeout(900)
    runs.push(result)
    console.log(down ? 'First descent' : 'Return', result)
  }
  // Verify intermediate rows separately so these visits do not change either timed scroll.
  for (const id of [
    'uav-lidar-esdf-planner',
    'cross-domain-ipc-ring',
    'soc-thermal-diffusion',
    'mixed-criticality-scheduler',
    'two-stage-mmu-walker',
    'coalescing-raindrop-bokeh',
    'avalanche-snow-accumulation',
  ]) {
    await page.locator('[data-id="' + id + '"]').evaluate((el) => el.scrollIntoView({ block: 'center' }))
    // These two legacy Canvas scenes do not emit the GPU-ready callback.
    if (id === 'mixed-criticality-scheduler' || id === 'two-stage-mmu-walker') {
      await page.locator('[data-id="' + id + '"]:not([data-state=hibernated]) canvas').waitFor()
    } else await ready(id)
  }
  await writeFile(join(dir, 'scroll.json'), JSON.stringify(runs, null, 2) + '\n')
})
