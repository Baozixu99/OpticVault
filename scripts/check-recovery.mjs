import assert from 'node:assert/strict'
import { run } from './browser.mjs'

// Exercise every GPU scene under the same observer, including the cards that
// would be offscreen on a shorter monitor. Retain each set of old contexts only
// until disposal has been verified.
await run(async (page) => {
  await page.setViewportSize({ width: 1440, height: 1830 })
  await page.mouse.move(3, 3)
  const cdp = await page.context().newCDPSession(page)
  async function memory() {
    await cdp.send('HeapProfiler.collectGarbage')
    const { nodes, jsEventListeners } = await cdp.send('Memory.getDOMCounters')
    const { usedSize } = await cdp.send('Runtime.getHeapUsage')
    return { nodes, jsEventListeners, heapMiB: +(usedSize / 1048576).toFixed(2) }
  }
  const ready = async () => {
    await page.waitForFunction(
      () =>
        document.querySelectorAll('.card[data-gpu=true][data-ready=true] canvas').length === 5 &&
        !document.querySelector('.card:not([data-state=hibernated]) .snapshot'),
    )
  }
  await ready()
  const signatures = () =>
    page.evaluate(() => {
      const small = document.createElement('canvas')
      small.width = 112
      small.height = 84
      const ctx = small.getContext('2d', { willReadFrequently: true })
      return [...document.querySelectorAll('.card[data-gpu=true] canvas')].map((canvas) => {
        const gl = canvas.getContext('webgl2')
        if (!gl || gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw Error('Invalid GPU context')
        ctx.clearRect(0, 0, 112, 84)
        ctx.drawImage(canvas, 0, 0, 112, 84)
        const { data } = ctx.getImageData(0, 0, 112, 84)
        let min = 255,
          max = 0,
          hash = 0
        for (let i = 0; i < data.length; i += 4) {
          const v = ((data[i] + data[i + 1] + data[i + 2]) * data[i + 3]) / 765
          min = Math.min(min, v)
          max = Math.max(max, v)
          hash = Math.imul(hash ^ data[i] ^ data[i + 3], 16777619)
        }
        return { id: canvas.closest('article').dataset.id, contrast: max - min, hash }
      })
    })
  const rounds = 20
  const readings = []
  await page.evaluate(() => {
    window.auditGaps = new Set()
    window.retired = []
    const observe = () => {
      for (const el of document.querySelectorAll('.card[data-gpu=true]')) {
        if (el.dataset.state === 'hibernated') continue
        if (el.dataset.ready !== 'true' && !el.querySelector('.snapshot:not(.restoring)'))
          window.auditGaps.add(el.dataset.id)
      }
      window.auditFrame = requestAnimationFrame(observe)
    }
    observe()
  })
  for (let n = 0; n < rounds; n++) {
    if (n === 10) {
      await page.locator('.actions .segment button').last().click()
      await page.waitForTimeout(200)
    }
    await page.evaluate(() => {
      window.retiring = [...document.querySelectorAll('.card[data-gpu=true] canvas')].map((c) => {
        window.retired.push(new WeakRef(c))
        return c.getContext('webgl2')
      })
    })
    await page
      .locator('.launch')
      .nth(n % 10)
      .click()
    await page.waitForFunction(
      () =>
        document.querySelectorAll('.card[data-state=hibernated]').length === 27 &&
        document.querySelectorAll('.card[data-gpu=true] .snapshot[src^="data:"]').length >= 5 &&
        document.querySelector('.stage canvas') &&
        window.retiring.every(
          (context) => context.isContextLost() && context.canvas.width === 1 && context.canvas.height === 1,
        ),
    )
    await page.evaluate(() => {
      const stage = document.querySelector('.stage canvas')
      window.retired.push(new WeakRef(stage), new WeakRef(document.querySelector('dialog')))
      window.retiring = stage.getContext('webgl2') ? [stage.getContext('webgl2')] : []
    })
    await page.locator('dialog .close').click()
    await page.waitForFunction(() =>
      window.retiring.every(
        (context) => context.isContextLost() && context.canvas.width === 1 && context.canvas.height === 1,
      ),
    )
    await page.evaluate(() => delete window.retiring)
    await ready()
    const before = await signatures()
    await page.waitForTimeout(180)
    const after = await signatures()
    assert.equal(after.length, 5)
    for (const [i, item] of after.entries()) {
      assert(item.contrast > 15, item.id + ' empty after round ' + (n + 1))
      assert(item.hash !== before[i].hash, item.id + ' frozen after round ' + (n + 1))
    }
    if ([4, 9, 14, 19].includes(n)) {
      // Clear the most recent action target before comparing like-for-like heaps.
      await page.mouse.click(2, 2)
      await memory()
      await page.waitForTimeout(220)
      // Asynchronous canvas encodes can still hold FileReader listeners for a
      // few frames after the visual handoff. Wait for outstanding readers to
      // drain before sampling browser-managed heaps.
      await page.waitForTimeout(350)
      const stats = await memory()
      const retained = await page.evaluate(() => window.retired.filter((ref) => ref.deref()).length)
      readings.push({ round: n + 1, ...stats, retained })
    }
  }
  assert.deepEqual(
    await page.evaluate(() => {
      cancelAnimationFrame(window.auditFrame)
      return [...window.auditGaps]
    }),
    [],
  )
  console.table(readings)
  assert(
    readings.at(-1).jsEventListeners <= readings[0].jsEventListeners + 12,
    'Check accumulating listeners',
  )
  // Comparing cycles ending with the same capsule avoids classifying the
  // current control tree or the browser's last active target as growth.
  assert(readings.at(-1).nodes <= readings[1].nodes + 40, 'Check detached nodes')
  assert(
    readings.every((r) => r.retained <= 2),
    'Previously retired canvases or dialogs still reachable',
  )
  assert.equal(await page.evaluate(() => window.retired.slice(0, -2).filter((ref) => ref.deref()).length), 0)
  console.log('Passed 100 live GPU restorations across twenty lab cycles. No first-frame handoff gaps.')
  await page.locator('.grid-toggle').click()
  assert.equal(await page.locator('.grid-toggle').getAttribute('aria-pressed'), 'true')
  await page.locator('.grid-toggle').click()
  for (const lang of ['zh', 'en']) {
    if (lang === 'en') await page.locator('.actions>button').nth(2).click()
    for (const width of [1280, 1024, 768, 390, 360, 320]) {
      await page.setViewportSize({ width, height: width < 1280 ? 4300 : 1900 })
      await page.waitForTimeout(260)
      const overflow = await page.evaluate(() => {
        const issues = []
        const inside = (a, b) =>
          a.top >= b.top - 1 && a.bottom <= b.bottom + 1 && a.left >= b.left - 1 && a.right <= b.right + 1
        for (const el of document.querySelectorAll('article.card')) {
          const report = (why) => issues.push(el.dataset.id + ' ' + why)
          const rect = (s) => el.querySelector(s).getBoundingClientRect()
          const top = rect('.card-title'),
            base = rect('.card-base'),
            surface = rect('.surface')
          if (top.bottom > surface.top + 1 || base.top < surface.bottom - 1) report('overlapping rails')
          for (const node of el.querySelectorAll('.card-title,.card-base,h2 button,.probe>span')) {
            if (node.scrollWidth > node.clientWidth + 2) report('clipping ' + node.textContent)
          }
          for (const node of el.querySelectorAll('.launch,.card-title h2,.grid-toggle')) {
            if (!inside(node.getBoundingClientRect(), top)) report('unsafe title')
          }
          for (const node of el.querySelectorAll('.engine,.probe')) {
            if (!inside(node.getBoundingClientRect(), base)) report('unsafe footer')
          }
          for (const node of el.querySelectorAll('[data-scanner],[data-ov-label]:not([hidden])')) {
            if (!inside(node.getBoundingClientRect(), surface)) report('HUD out of bounds')
          }
        }
        return issues
      })
      assert.deepEqual(overflow, [], lang + ' at ' + width + ' px: ' + overflow.join(', '))
    }
  }
  console.log('All 27 frames fit in both languages at six viewport widths.')
})
