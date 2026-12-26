import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { run, matrix } from './browser.mjs'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
const dir = process.env.QA_DIR ?? '.qa-reports'
await mkdir(dir, { recursive: true })
await run(async (page) => {
  // Instrument creation, not just DOM counts. An old detached but live context
  // still consumes a browser slot. Weak references avoid pinning old scenes.
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext,
      refs = []
    window.gpuAudit = { peak: 0, created: 0, violations: [] }
    window.activeGPU = () =>
      refs.reduce((count, r) => {
        const gl = r.deref()
        return count + Number(!!gl && !gl.isContextLost())
      }, 0)
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      const gl = get.call(this, type, ...args)
      if (gl && type.startsWith('webgl') && !refs.some((r) => r.deref() === gl)) {
        refs.push(new WeakRef(gl))
        const active = window.activeGPU()
        const s = window.gpuAudit
        s.created++
        s.peak = Math.max(s.peak, active)
        if (active > 6) s.violations.push([active, this.closest('.card')?.dataset.id ?? 'stage'])
      }
      return gl
    }
  })
  await page.mouse.move(2, 2)
  await page.reload({ waitUntil: 'load' })
  const settle = () =>
    page.waitForFunction(
      () =>
        document.querySelectorAll('.card[data-gpu=true][data-ready=true] canvas').length === 6 &&
        !document.querySelector('.card:not([data-state=hibernated]) .snapshot'),
    )
  const resources = () => page.evaluate(() => performance.getEntriesByType('resource').map((r) => r.name))
  await page.waitForFunction(() => document.querySelector('.card[data-ready=true] canvas'))
  await page.waitForTimeout(450)
  const first = await resources()
  assert(
    !first.some((r) =>
      /UavLidar|Hexapod|BoidsSwarm|Turing|FftAcoustic|ScrollLayer|ThinFilm|CrossDomainIpc|MixedCriticality|TwoStageMmu|SocThermal|DendriticFrost|CoalescingRain|AvalancheSnow|AerodynamicAutumn|SakuraHanaikada|DielectricLightning/.test(
        r,
      ),
    ),
    'offscreen modules loaded eagerly',
  )
  assert.equal(await page.locator('.status [aria-live]').innerText(), '33 个引擎运行中')
  assert.equal(
    await page.locator('.repo-link').getAttribute('href'),
    'https://github.com/Baozixu99/OpticVault',
  )
  await page.locator('.actions>button').nth(2).click()
  assert.equal(await page.locator('.status [aria-live]').innerText(), '33 Engines Active')
  await page.locator('.actions>button').nth(2).click()
  const wallBottom = await page
    .locator('.wall')
    .evaluate((el) => Math.ceil(el.getBoundingClientRect().bottom))
  await page.setViewportSize({ width: 1440, height: wallBottom + 10 })
  await settle()
  await matrix(page)
  async function priority() {
    return await page.evaluate(() => {
      const cards = [...document.querySelectorAll('.card[data-gpu=true]')]
      const distance = (e) => {
        const r = e.getBoundingClientRect()
        return Math.hypot(r.x + r.width / 2 - innerWidth / 2, r.y + r.height / 2 - innerHeight / 2)
      }
      const visible = cards.filter(
        (e) => e.getBoundingClientRect().top < innerHeight && e.getBoundingClientRect().bottom > 0,
      )
      const live = visible.filter((e) => e.dataset.ready === 'true')
      const sleeping = visible.filter((e) => e.dataset.state === 'hibernated')
      const worst = Math.max(...live.filter((e) => e.dataset.state !== 'active').map(distance))
      const nearest = Math.min(...sleeping.map(distance))
      return { live: live.length, sleeping: sleeping.length, order: worst <= nearest + 0.01 }
    })
  }
  const all = await priority()
  assert.deepEqual(all, { live: 6, sleeping: 10, order: true })
  const cards = page.locator('.card[data-gpu=true]')
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.card[data-gpu=true][data-state=hibernated]')].every((e) => {
      const img = e.querySelector('img.snapshot')
      return img && img.complete && img.naturalWidth >= 300
    }),
  )
  // React can coalesce both notifications into one render. An unchanged
  // mounted canvas will not call onReady twice when its lease is returned.
  const overflow = page.locator('.card[data-gpu=true][data-state=hibernated]').first()
  await overflow.evaluate((card) => {
    for (const type of ['pointerover', 'pointerout']) {
      card.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'mouse' }))
    }
  })
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  )
  await settle()
  assert.deepEqual(await priority(), all, 'lost a live canvas during a fast hover')
  const ids = await cards.evaluateAll((list) => list.map((e) => e.dataset.id))
  const tested = []
  for (const id of ids) {
    const card = page.locator('.card[data-id="' + id + '"]')
    await card.locator('.surface').hover()
    await page.waitForFunction((id) => {
      const c = document.querySelector('.card[data-id="' + id + '"]')
      return c.dataset.state === 'active' && c.dataset.ready === 'true' && !!c.querySelector('canvas')
    }, id)
    await settle()
    const state = await priority()
    assert(state.order && state.live === 6, id + ' hover priority')
    assert.equal(await page.evaluate(() => window.activeGPU()), 6)
    await card.locator('.launch').click()
    await page.locator('.stage canvas').waitFor()
    await page.waitForFunction(
      () =>
        window.activeGPU() === 1 && document.querySelectorAll('.card[data-state=hibernated]').length === 33,
    )
    await page.locator('.close').click()
    await page.mouse.move(2, 2)
    await settle()
    assert((await priority()).order, id + ' reentry')
    tested.push(id)
  }
  // More than six GPU cards fit here. Shifting only the centre, between observer
  // thresholds, must still change the winner set.
  await page.setViewportSize({ width: 1440, height: 2580 })
  for (const y of [0, 200, 490, 760, 970, 1250, 1570, 1900]) {
    await page.evaluate((y) => scrollTo(0, y), y)
    await page.waitForTimeout(390)
    await settle()
    const state = await priority()
    assert(state.live === 6 && state.order, 'centre priority at ' + y + ' ' + JSON.stringify(state))
  }
  const audit = await page.evaluate(() => window.gpuAudit)
  assert.equal(audit.peak, 6)
  assert.deepEqual(audit.violations, [])
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.mouse.move(1, 1)
  await page.evaluate(() => scrollTo(0, 0))
  const visited = new Set()
  for (let i = 0; i < 16; i++) {
    await page.evaluate((i) => {
      const wall = document.querySelector('.wall')
      const gap = parseFloat(getComputedStyle(wall).rowGap)
      scrollTo(0, wall.offsetTop + (i * (wall.offsetHeight + gap)) / 16 - 90)
    }, i)
    await page.waitForTimeout(430)
    const results = await page.evaluate(() =>
      [...document.querySelectorAll('.card canvas')]
        .map((c) => c.closest('article'))
        .filter((e) => e.dataset.state !== 'hibernated')
        .map((e) => e.dataset.id),
    )
    for (const id of results) visited.add(id)
  }
  assert.equal(visited.size, 33)
  await page.setViewportSize({ width: 1440, height: 2100 })
  const stack = page.locator('[data-id=scroll-layer-exploder]')
  await stack.evaluate((el) => scrollBy(0, el.getBoundingClientRect().top - 40))
  await settle()
  for (const theme of ['light', 'dark']) {
    await page
      .locator('.actions .segment button')
      .nth(theme === 'light' ? 0 : 1)
      .evaluate((b) => b.click())
    await page.waitForTimeout(1800)
    // Capture a real interaction with the five-layer ruler. The wide wall
    // still uses a bounded set of six GPU leases while the observer is focused.
    await stack.locator('.card-title').hover()
    await settle()
    await page.waitForTimeout(430)
    const clip = await page.evaluate(() => {
      const end = document.querySelector('[data-id=procedural-hexapod-gait]').getBoundingClientRect().bottom
      const y = document.querySelector('[data-id=scroll-layer-exploder]').getBoundingClientRect().top
      return { x: 0, y: Math.floor(y - 10), width: innerWidth, height: Math.ceil(end - y + 20) }
    })
    assert(clip.y >= 0 && clip.y + clip.height <= 2100)
    if (process.env.CAPTURE === '1')
      await page.screenshot({
        path: join(dir, theme === 'light' ? '05-wave-light.png' : '06-wave-dark.png'),
        clip,
      })
  }
  // Verify the localized canvas holds its pose but refreshes its labels
  // after the gallery is paused, and the HUD blur is restored after scrolling.
  await page.waitForFunction(() => !document.documentElement.hasAttribute('data-optic-scroll'))
  assert.match(
    await page
      .locator('.launch')
      .first()
      .evaluate((el) => getComputedStyle(el).backdropFilter),
    /blur/,
  )
  const toggle = async (n) =>
    page
      .locator('.actions>button')
      .nth(n)
      .evaluate((b) => b.click())
  // A fresh GPU raster can vary by a few antialiasing levels. Compare exact
  // coordinates across redraws and require byte-identical pixels while idle.
  const arm = page.locator('[data-id=embodied-vla-affordance] canvas')
  await arm.evaluate((canvas) => {
    const ctx = canvas.getContext('2d')
    for (const key of [
      'clearRect',
      'setTransform',
      'moveTo',
      'lineTo',
      'ellipse',
      'fillRect',
      'roundRect',
      'fillText',
    ]) {
      const draw = ctx[key]
      ctx[key] = function (...args) {
        if (key === 'clearRect') canvas.calls = []
        canvas.calls?.push([key, ...args])
        return draw.apply(this, args)
      }
    }
  })
  const digest = (s) => createHash('sha256').update(s).digest('hex')
  const pixels = async () => digest(await arm.evaluate((c) => c.toDataURL()))
  const pose = async (lang, label) => {
    await page.waitForFunction((lang) => document.documentElement.lang.startsWith(lang), lang)
    const calls = await arm.evaluate((c) => c.calls)
    const geometry = calls.filter(([key]) => key !== 'roundRect' && key !== 'fillText')
    assert(geometry.length > 300)
    assert(calls.some(([key, text]) => key === 'fillText' && text.startsWith(label)))
    return {
      geometry: digest(JSON.stringify(geometry)),
      frame: digest(JSON.stringify(calls)),
      pixels: await pixels(),
    }
  }
  await toggle(1)
  await page.locator('[data-id=embodied-vla-affordance][data-state=paused]').waitFor()
  const zh = await pose('zh', '候选')
  await toggle(2)
  const en = await pose('en', 'ROLLOUTS')
  assert.equal(en.geometry, zh.geometry, 'translation moved the paused arm')
  assert.notEqual(zh.pixels, en.pixels, 'paused arm labels were not translated')
  await page.waitForTimeout(250)
  assert.equal(await pixels(), en.pixels, 'paused arm moved')
  await toggle(2)
  const restored = await pose('zh', '候选')
  assert.equal(restored.frame, zh.frame, 'paused geometry or labels changed on round trip')
  await page.waitForTimeout(250)
  assert.equal(await pixels(), restored.pixels, 'paused arm moved after translation')
  const totals = await page.evaluate(() => window.gpuAudit)
  console.log({ initialResources: first.length, visited: visited.size, ...totals })
  assert.deepEqual(totals.violations, [])
  await writeFile(
    join(dir, 'guard.json'),
    JSON.stringify({ tested, visited: [...visited], ...totals }, null, 2) + '\n',
  )
})
