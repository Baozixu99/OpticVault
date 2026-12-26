import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium, webkit } from 'playwright'
import { preview } from 'vite'
import { executable } from './browser.mjs'
import { gesture, swipeCards } from './check-touch.mjs'

const out = process.env.QA_DIR ?? '.qa-reports'
const id = 'cross-domain-ipc-ring'
const devices = { chromium, webkit }
const targets = process.argv.slice(2)
if (!targets.length) targets.push(...Object.keys(devices))
for (const name of targets) assert(Object.hasOwn(devices, name))
const server = await preview({ preview: { host: '127.0.0.1', port: 4180 } })
const site = server.resolvedUrls.local[0]

// Keep retired contexts alive only until their teardown can be checked. A DOM
// count alone misses detached canvases and cannot prove context release.
function observe() {
  const get = HTMLCanvasElement.prototype.getContext
  const open = new Set()
  const stats = { created: 0, retired: 0, peak: 0, live: 0, violations: [] }
  window.audit = () => {
    for (const gl of open) {
      if (!gl.isContextLost()) continue
      open.delete(gl)
      const { width, height } = gl.canvas
      if (width !== 1 || height !== 1) stats.violations.push([width, height])
      stats.retired++
    }
    stats.live = open.size
    stats.peak = Math.max(open.size, stats.peak)
    return stats
  }
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const gl = get.call(this, type, ...rest)
    if (gl && type.startsWith('webgl') && !open.has(gl)) {
      open.add(gl)
      stats.created++
      window.audit()
    }
    return gl
  }
}
async function fit(page) {
  const overflow = await page.evaluate(() => {
    const list = [
      document.documentElement,
      ...document.querySelectorAll('.topbar,.wall,dialog,dialog .workbench,.showreel,.reel-plate'),
    ]
    return list
      .filter((el) => el.scrollWidth > el.clientWidth + 1)
      .map((el) => [el.className, el.scrollWidth, el.clientWidth])
  })
  assert.deepEqual(overflow, [], 'overflow ' + JSON.stringify(overflow))
}
async function pinch(page, session, selector) {
  const { x, y, width, height } = await page.locator(selector).boundingBox()
  const fingers = (dx) => [-dx, dx].map((v, id) => ({ id, x: x + width / 2 + v, y: y + height / 2 }))
  await gesture(session, fingers(45), fingers(74))
  await page.waitForFunction((selector) => +document.querySelector(selector).dataset.zoom > 1, selector)
  assert.equal(await page.locator(selector).getAttribute('data-urgent'), '0')
}
async function test(name) {
  const browser = await devices[name].launch(name === 'chromium' ? { executablePath: executable() } : {})
  const faults = []
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
    })
    const session = name === 'chromium' ? await page.context().newCDPSession(page) : null
    page.setDefaultTimeout(18000)
    page.on('pageerror', (e) => faults.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') faults.push(m.text())
    })
    page.on('response', (r) => {
      if (r.status() >= 400) faults.push(r.url())
    })
    page.on('request', (r) => {
      if (/^https?:/.test(r.url()) && !r.url().startsWith(site)) faults.push(r.url())
    })
    await page.addInitScript(observe)
    await page.goto(site)
    const first = page.locator('.card[data-ready=true] canvas').first()
    await first.waitFor()
    assert.equal(await page.locator('.card').count(), 33)
    assert(
      await page.evaluate(
        () =>
          innerWidth === 390 &&
          devicePixelRatio === 3 &&
          matchMedia('(pointer: coarse)').matches &&
          'ontouchstart' in window,
      ),
    )
    await fit(page)
    const ratio = (canvas) => canvas.evaluate((c) => c.width / c.getBoundingClientRect().width)
    const ambient = await ratio(first)
    assert(ambient > 0 && ambient <= 1.02, 'ambient DPR ' + ambient)
    if (session) await swipeCards(page, session)
    // Pause on adjacent GPU cards. A fast fling may legitimately skip both.
    const pair = page.locator('.card[data-id=raymarched-metaballs]')
    await pair.evaluate((el) => scrollBy(0, el.getBoundingClientRect().bottom - innerHeight / 2))
    await page.waitForFunction(
      () =>
        window.audit().live === 2 &&
        document.querySelectorAll('.card[data-gpu=true][data-ready=true] canvas').length === 2,
    )
    // Walk both directions with stops and with a continuous fling.
    await page.evaluate(() => scrollTo(0, 0))
    for (const direction of [1, -1]) {
      await page.evaluate(
        (dir) =>
          new Promise((resolve) => {
            const end = document.documentElement.scrollHeight - innerHeight
            const begin = performance.now()
            function tick(t) {
              const f = Math.max(0, Math.min(1, (t - begin) / 2600))
              scrollTo(0, end * (dir > 0 ? f : 1 - f))
              if (f === 1) resolve()
              else requestAnimationFrame(tick)
            }
            requestAnimationFrame(tick)
          }),
        direction,
      )
      await page.waitForFunction(
        (dir) =>
          dir > 0
            ? Math.abs(document.documentElement.scrollHeight - innerHeight - scrollY) < 2
            : scrollY === 0,
        direction,
      )
      const selector = direction === 1 ? 'sakura-hanaikada-stream' : 'omni-modal-astrolabe'
      await page
        .locator('.card[data-id=' + selector + '][data-ready=true] canvas')
        .first()
        .waitFor()
    }
    const live = page.locator('.card[data-id=' + id + ']')
    await live.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }))
    await live.locator('canvas').waitFor()
    await live.locator('.launch').tap()
    const stage = page.locator('.stage canvas')
    await stage.waitFor()
    await page.waitForFunction(
      () => document.querySelector('.stage canvas')?.dataset.rtHead && window.audit().live === 1,
    )
    const active = await ratio(stage)
    assert(active > 1.4 && active <= 1.52, 'active DPR ' + active)
    assert.equal(await stage.evaluate((c) => getComputedStyle(c).touchAction), 'none')
    if (session) {
      await pinch(page, session, '.stage canvas')
      await page.waitForFunction(() => new URL(location.href).searchParams.has('p'))
      assert(+(await page.locator('input[name=zoom]').inputValue()) > 1)
    }
    for (const width of [375, 390, 430]) {
      await page.setViewportSize({ width, height: 844 })
      await fit(page)
    }
    await page.locator('.drawer-toggle').tap()
    assert(await page.locator('#lab-settings').isHidden())
    await page.locator('.drawer-toggle').tap()
    await page.locator('#lab-settings').waitFor()
    await page.locator('dialog .close').tap()
    await live.locator('canvas').waitFor()
    await page.waitForTimeout(450)
    for (const width of [375, 430, 390]) {
      await page.setViewportSize({ width, height: 844 })
      await fit(page)
    }
    const stats = await page.evaluate(() => window.audit())
    console.log(name, browser.version(), { ambient, active, ...stats })
    assert.equal(stats.peak, 2)
    assert(stats.retired >= 3 && stats.live > 0)
    assert.deepEqual(stats.violations, [])
    await page.goto(site + '?embed=' + id)
    await page.locator('.embed canvas[data-zoom]').waitFor()
    if (session) await pinch(page, session, '.embed canvas')
    await page.goto(site + '?embed=' + id + '&touch=scroll')
    assert.match(
      await page.locator('.embed canvas').evaluate((c) => getComputedStyle(c).touchAction),
      /pan-y/,
    )
    await page.goto(site + '?showreel=1&lang=zh')
    await page.waitForFunction(() => document.querySelectorAll('.reel-shot canvas').length === 4)
    await page.locator('.reel-shot[data-order="10"] canvas').waitFor()
    await page.waitForFunction(() => window.audit().live === 2)
    assert.equal(await page.evaluate(() => window.audit().peak), 2)
    await fit(page)
    await page.setViewportSize({ width: 800, height: 720 })
    await page.locator('.reel-shot[data-order="24"] canvas').waitFor()
    await page.waitForFunction(() => window.audit().live === 3)
    await page.setViewportSize({ width: 375, height: 812 })
    await page.locator('.reel-shot[data-order="10"] canvas').waitFor()
    await page.waitForFunction(() => window.audit().live === 2)
    assert.deepEqual(await page.evaluate(() => window.audit().violations), [])
    await fit(page)
    console.log(name, 'showreel: 4 scenes, 2 → 3 → 2 live WebGL contexts')
    // Resize a loaded wall with enough visible GPU cards to exercise promotion
    // and demotion. No scroll or intersection event should be needed.
    await page.setViewportSize({ width: 800, height: 3000 })
    await page.goto(site)
    for (const [width, count] of [
      [800, 3],
      [730, 2],
      [1024, 3],
      [1100, 2],
    ]) {
      await page.setViewportSize({ width, height: 3000 })
      await page.waitForFunction(
        (n) =>
          window.audit().live === n &&
          document.querySelectorAll('.card[data-gpu=true][data-ready=true] canvas').length === n,
        count,
      )
      await fit(page)
    }
    // Simulate the low-memory hint independently of screen size and pointer.
    await page.addInitScript(() => Object.defineProperty(navigator, 'deviceMemory', { value: 4 }))
    await page.setViewportSize({ width: 900, height: 3000 })
    await page.reload()
    await page.waitForFunction(
      () => document.querySelectorAll('.card[data-gpu=true][data-ready=true] canvas').length === 2,
    )
    assert.equal(await page.evaluate(() => window.audit().peak), 2)
    assert.deepEqual(faults, [])
    return { name, version: browser.version(), ambient, active, ...stats }
  } finally {
    if (faults.length) console.error(faults.slice(0, 6))
    await browser.close()
  }
}
try {
  const results = []
  for (const target of targets) results.push(await test(target))
  await mkdir(out, { recursive: true })
  await writeFile(join(out, 'mobile.json'), JSON.stringify(results, null, 2) + '\n')
  console.log('Mobile checks passed. Browser emulation does not measure physical VRAM.')
} finally {
  server.httpServer.close()
}
