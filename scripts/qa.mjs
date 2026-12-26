import { run, matrix } from './browser.mjs'
import assert from 'node:assert/strict'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const resultDir = process.env.QA_DIR ?? '.qa-reports'
const screenshots = process.env.CAPTURE === '1'
await mkdir(resultDir, { recursive: true })
const index = JSON.parse(await readFile('public/r/index.json', 'utf8'))
assert.equal(index.items.length, 33)
const checks = []
await run(async (page) => {
  const el = (s) => page.locator(s)
  const shot = async (name) => {
    if (screenshots) await page.screenshot({ path: join(resultDir, name + '.png'), animations: 'allow' })
  }
  const idle = (ms) => page.waitForTimeout(ms)
  const close = async () => {
    await el('dialog .close').click()
    await page.waitForSelector('dialog', { state: 'detached' })
  }
  const open = async (i) => {
    await el('.launch')
      .nth(i - 1)
      .click()
    await el('.stage canvas').waitFor()
    await page.waitForFunction(() => document.querySelectorAll('.wall [data-gpu=true] canvas').length === 0)
    assert.equal(await el('.card[data-state=hibernated]').count(), index.items.length)
  }
  const copy = async (button) => {
    await button.click()
    await page.waitForFunction(() => document.querySelector('.copy svg.lucide-check'))
    return page.evaluate(async () => (await navigator.clipboard.readText()).replaceAll('\r\n', '\n'))
  }
  const move = async (box, x, y, steps = 1) =>
    page.mouse.move(box.x + x * box.width, box.y + y * box.height, { steps })
  const picture = () => el('.stage canvas').evaluate((c) => c.toDataURL('image/webp', 0.8))
  await matrix(page)
  assert.equal(await el('.card[data-gpu=true]').count(), 16)
  assert.equal(await el('.card[data-gpu=false]').count(), 17)
  await idle(900)
  const first = el('.card').first()
  const astrolabe = await first.locator('canvas').elementHandle()
  assert.equal(await first.getAttribute('data-state'), 'ambient')
  await first.hover()
  await page.locator('.card[data-state=active]').first().waitFor()
  await page.mouse.wheel(0, 750)
  await idle(300)
  assert.ok(await page.evaluate(() => scrollY > 100), 'Normal wheel must scroll')
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
  await first.locator('img.snapshot').waitFor()
  await idle(260)
  await page.waitForFunction(() =>
    document.querySelector('.card img.snapshot')?.src.startsWith('data:image/webp;base64,'),
  )
  assert.match(await first.locator('img').getAttribute('src'), /^data:image\/webp;base64,/)
  await page.waitForFunction(() => document.querySelector('.card img.snapshot')?.naturalWidth > 300)
  assert.ok(
    await astrolabe.evaluate((c) => c.getContext('webgl2').isContextLost()),
    'dispose offscreen context',
  )
  await astrolabe.dispose()
  await page.evaluate(() => scrollTo(0, 0))
  await first.locator('canvas').waitFor()
  assert.ok(await first.locator('canvas').evaluate((c) => !c.getContext('webgl2').isContextLost()))
  const pause = el('.actions>button').nth(1)
  await pause.click()
  await page.locator('.card[data-state=paused]').first().waitFor()
  await idle(200)
  const pixels = () =>
    el('.wall canvas').evaluateAll((list) => list.map((c) => c.toDataURL('image/webp', 0.5)))
  const freeze = await pixels()
  await idle(350)
  assert.ok(JSON.stringify(freeze) === JSON.stringify(await pixels()), 'paused animation changed')
  await open(2)
  await close()
  await pause.click()
  const language = el('.actions>button').nth(2)
  await language.click()
  assert.equal(await el('html').getAttribute('lang'), 'en')
  assert.deepEqual(
    await el('.card h2').allTextContents(),
    index.items.map((i) => i.title),
  )
  for (const i of [1, 2, 3, 4, 5]) {
    await el('nav button').nth(i).click()
    assert.equal(await el('.card').count(), [0, 9, 7, 7, 7, 3][i])
  }
  await el('nav button').first().click()
  await el('.search input').fill('fabrik')
  assert.equal(await el('.card').count(), 1)
  await el('.search input').fill('non-existent')
  await el('.empty button').click()
  await el('.actions>button').first().click()
  assert.equal(await el('.guide select option').count(), index.items.length)
  const hosted = JSON.parse(await copy(el('.guide .mcp .copy')))
  assert.equal(hosted.mcpServers.opticvault.command, 'npx')
  assert.match(hosted.mcpServers.opticvault.args[1], /\/mcp\/opticvault-mcp-1\.1\.0\.tgz$/)
  await el('.guide .mcp-options button').last().click()
  const config = JSON.parse(await copy(el('.guide .mcp .copy')))
  assert.equal(config.mcpServers.opticvault.command, 'node')
  assert.match(config.mcpServers.opticvault.args[0], /\/scripts\/mcp-server\.mjs$/)
  await close()
  await language.click()
  await page.mouse.move(5, 5)
  await idle(950)
  // Count real page animation frames during continuous scrolling, including
  // transitions through the viewport boundary and any long frame intervals.
  const perf = await page.evaluate(async () => {
    const times = []
    const extent = document.documentElement.scrollHeight - innerHeight
    await new Promise((resolve) => {
      let start
      const frame = (t) => {
        if (start === undefined) start = t
        times.push(t)
        const u = Math.min(1, (t - start) / 4000)
        scrollTo(0, extent * (0.5 - 0.5 * Math.cos(4 * Math.PI * u)))
        if (u < 1) requestAnimationFrame(frame)
        else resolve()
      }
      requestAnimationFrame(frame)
    })
    const ms = times
      .slice(1)
      .map((t, i) => t - times[i])
      .sort((a, b) => a - b)
    return {
      fps: +((1000 * ms.length) / (times.at(-1) - times[0])).toFixed(1),
      frames: ms.length,
      p95ms: +ms[Math.floor(0.95 * ms.length)].toFixed(1),
      maxMs: +ms.at(-1).toFixed(1),
      within60HzBudget: +((100 * ms.filter((v) => v <= 1000 / 60).length) / ms.length).toFixed(2),
    }
  })
  console.log('Scroll (2 round trips, 4 s)', perf)
  await page.setViewportSize({ width: 1440, height: 1830 })
  await page.waitForFunction(
    () => document.querySelectorAll('.card:not([data-state=hibernated]) canvas').length === 10,
  )
  await matrix(page)
  const height = await el('footer').evaluate((e) => Math.ceil(e.getBoundingClientRect().bottom))
  await page.setViewportSize({ width: 1440, height })
  await page.waitForFunction(
    () =>
      document.querySelectorAll('.card[data-gpu=true][data-ready=true]').length === 6 &&
      document.querySelectorAll('.card[data-gpu=false] canvas').length === 17,
  )
  await idle(2100)
  await shot('01-light')
  const theme = el('.actions .segment button')
  await theme.last().click()
  await idle(1650)
  await shot('02-dark')
  await theme.first().click()
  await page.setViewportSize({ width: 1440, height: 950 })
  for (let i = 1; i <= index.items.length; i++) {
    const item = index.items[i - 1]
    console.log(i, item.name)
    const registry = JSON.parse(await readFile('public/r/' + item.name + '.json', 'utf8'))
    await open(i)
    const stage = el('.stage canvas')
    await idle(380)
    const box = await stage.boundingBox()
    assert(box.width > 550 && box.height > (i === 4 ? 150 : 300))
    if (registry.dependencies.length || [3, 5, 6, 13, 14, 15, 19, 27, 28, 30].includes(i)) {
      assert.ok(
        await stage.evaluate((c) => {
          const gl = c.getContext('webgl2')
          return gl && !gl.isContextLost() && gl.getError() === gl.NO_ERROR
        }),
      )
    }
    const before = await picture()
    if (i === 4) {
      await el('.stage [data-line]').first().hover()
      await idle(170)
      assert.ok(
        await el('.stage [data-line]')
          .first()
          .evaluate((e) => e.getBoundingClientRect().width > e.offsetWidth),
      )
    }
    await move(box, i === 17 ? 0.45 : i === 21 ? 0.53 : 0.2, 0.52)
    const drag = [1, 6, 7, 8, 15, 16, 17, 20, 21, 22, 24, 27].includes(i)
    if (drag) await page.mouse.down()
    await move(box, 0.51, i === 17 ? 0.19 : 0.35, 9)
    if (i === 17) {
      await idle(100)
      assert.equal(await stage.evaluate((c) => c.style.cursor), 'grabbing')
      await shot('07-cloth')
    }
    if (i === 21) {
      await idle(180)
      assert.equal(await stage.getAttribute('data-drag'), 'obstacle')
      assert.equal(await stage.getAttribute('data-rollouts'), '12')
    }
    await move(box, 0.76, 0.62, 10)
    if (i === 7) {
      await idle(560)
      const position = parseInt(await el('.lab-base .probe>span').textContent())
      assert.ok(position > 63 && position < 90, 'dragged CAD boundary')
    }
    if (drag) await page.mouse.up()
    await idle(180)
    assert.ok(before !== (await picture()), 'motion ' + i)
    if ([1, 8, 24].includes(i)) {
      for (const level of [2, 3]) {
        await stage.dispatchEvent('wheel', { deltaY: -100, ctrlKey: level === 2, metaKey: level === 3 })
        await idle(320)
        assert.equal(await el('[name=zoom]').inputValue(), String(i === 24 ? (9 + level) / 10 : level))
      }
      await idle(500)
      if (i === 8) assert.ok((await el('.stage .surface div[style*="border-left"]:visible').count()) > 0)
    }
    const reset = el('.stage-tools>.icon').nth(1)
    await reset.click()
    assert.equal(await el('.presets button').count(), 3)
    for (const j of [1, 2, 0]) await el('.presets button').nth(j).click()
    const slider = el('aside input[type=range]').first()
    await slider.press(
      (await slider.inputValue()) === (await slider.getAttribute('max')) ? 'ArrowLeft' : 'ArrowRight',
    )
    assert.ok((await el('.content').innerText()).includes(await slider.getAttribute('name')))
    await reset.click()
    if (i === 2) {
      await el('.rates button').first().click()
      await el('[name=skeleton]').check()
      await idle(1500)
      assert.match(await el('.content').innerText(), /timeScale=\{0.2\}/)
      await shot('04-ik')
    }
    if (i === 9) {
      await el('[name=polarity]').selectOption('dipole')
      await el('[name=vectorGrid]').check()
      await move(box, 0.44, 0.5, 6)
      await idle(250)
      assert.match(await el('.content').innerText(), /dipole/)
    }
    if (i === 1) {
      const full = el('.stage-tools>.icon').last()
      await full.click()
      await page.locator('.stage.large').waitFor()
      await full.click()
      await page.waitForSelector('.stage.large', { state: 'detached' })
    }
    await el('.stage-tools .segment').first().locator('button').last().click()
    assert.equal(await el('.stage').getAttribute('data-theme'), 'dark')
    assert.equal(await el('html').getAttribute('data-theme'), 'light')
    if (i === 23) {
      await el('[name=diagnostics]').check()
      await el('.rates button').first().click()
      await move(box, 0.9, 0.75)
      await idle(200)
      const measurements = await stage.evaluate(async (canvas) => {
        let previous,
          locked = 0,
          delta = 0
        const patterns = new Set()
        const begin = performance.now(),
          initial = +canvas.dataset.heading
        do {
          await new Promise((resolve) => requestAnimationFrame(resolve))
          const support = canvas.dataset.support,
            feet = JSON.parse(canvas.dataset.feet)
          patterns.add(support)
          if (previous)
            feet.forEach((foot, j) => {
              if (previous.support[j] === '1' && support[j] === '1') {
                locked++
                const prior = previous.feet[j]
                delta = Math.max(delta, Math.hypot(foot.x - prior.x, foot.y - prior.y, foot.z - prior.z))
              }
            })
          previous = { support, feet }
        } while (performance.now() - begin < 4850)
        return { patterns: [...patterns], locked, delta, turn: Math.abs(+canvas.dataset.heading - initial) }
      })
      console.log('0.2x world stance', measurements)
      assert(
        measurements.locked > 20 &&
          measurements.delta === 0 &&
          measurements.turn > 0.05 &&
          ['101010', '010101'].every((k) => measurements.patterns.includes(k)),
      )
      await shot('09-gait')
    }
    if ([1, 4, 6, 8, 11, 18, 21, 22, 24].includes(i)) {
      const field = el('textarea')
      const data = JSON.parse(await field.inputValue())
      for (const invalid of ['{', '[]']) {
        await field.fill(invalid)
        await el('.apply').click()
        assert.ok(await el('aside .error').innerText())
      }
      if (i === 11) data[0].name = '光路测试'
      else if (i === 18) data[0] = 'OPTICS'
      else if (i === 21) {
        data[0].branches = 16
        data[0].guard = 21
        data[0].obstacles[0].y = 2
      } else if (i === 22) data[0].height += 0.1
      else if (i === 24) {
        data[0] = { lane: 'rt', slots: 40, transitUs: 5 }
        data[1] = { lane: 'bulk', slots: 16, transitUs: 8 }
      } else if (i === 6) data[0].city = 'Madrid'
      else data[0].label = i === 4 ? 'DSP' : 'Pulse'
      if (i === 4) data[0].value = 32
      await field.fill(JSON.stringify(data, null, 2))
      await el('.apply').click()
      await el('aside .success').waitFor()
      if (i === 4) assert.ok((await el('.stage [data-line]').first().textContent()).includes('DSP'))
      if (i === 8) await el('.stage strong').filter({ hasText: 'Pulse' }).waitFor()
      assert.ok((await el('.content').innerText()).includes('data='))
      await el('aside').evaluate((e) => (e.scrollTop = 0))
      if (i === 8) {
        await el('.stage [aria-label="下一领域"]').click()
        await el('.stage [aria-label="上一领域"]').click()
        await el('.stage [aria-label="发射光束"]').click()
        await el('.rates button').nth(1).click()
      }
      if (i === 21)
        await page.waitForFunction(() => document.querySelector('.stage canvas').dataset.rollouts === '16')
      if (i === 24)
        await page.waitForFunction(() => {
          const c = document.querySelector('.stage canvas')
          return c.dataset.rtSlots === '40' && c.dataset.bulkSlots === '16'
        })
      if (i !== 24 && (await el('.fire').count())) await el('.fire').click()
      await idle(i === 8 ? 1720 : 450)
      if (i === 8) await shot('03-signal')
      if (i === 22) await shot('08-lidar')
    }
    if ([24, 25, 26].includes(i)) {
      const key = ['urgent', 'surges', 'flushes'][i - 24]
      const value = await stage.evaluate((c, key) => Number(c.dataset[key]), key)
      await el('.fire').click()
      await page.waitForFunction(
        ([key, value]) => Number(document.querySelector('.stage canvas').dataset[key]) > value,
        [key, value],
      )
    }
    if (i > 10) {
      await move(box, 0.37, 0.61, 4)
      await move(box, 0.68, 0.43, 5)
      await idle(520)
      assert((await picture()).length > 4000, 'dark stage rendered ' + i)
      assert((await el('.lab-base .probe > span').innerText()).trim().length > 0, 'missing telemetry ' + i)
    }
    const tabs = el('.tabs button:not(.copy)')
    await tabs.nth(1).click()
    await el('.tabs .copy:enabled').waitFor()
    await el('.content .token').first().waitFor({ state: 'attached' })
    const src = await copy(el('.tabs .copy'))
    assert.ok(src === registry.files[0].content, 'clipboard source differs for ' + item.name)
    await tabs.nth(2).click()
    assert.ok((await el('.content').textContent()).includes('/r/' + item.name + '.json'))
    await tabs.nth(3).click()
    assert.match(await el('.content').innerText(), /onTelemetry/)
    await close()
    checks.push(item.name)
  }
  for (const width of [1280, 1024, 768, 390, 360, 320]) {
    await page.setViewportSize({ width, height: 810 })
    await page.evaluate(() => scrollTo(0, 0))
    await idle(240)
    if (width === 1280) await matrix(page)
    const overflow = await page.evaluate(() =>
      [...document.querySelectorAll('body,.card-title,.card-base,.topbar .wrapper')]
        .filter((e) => e.scrollWidth > e.clientWidth + 2)
        .map((e) => e.className),
    )
    assert.deepEqual(overflow, [], 'overflow at ' + width + ' ' + overflow.join(','))
  }
  await open(1)
  await el('.stage-tools').waitFor()
  await close()
  await writeFile(
    join(resultDir, 'qa.json'),
    JSON.stringify(
      { browser: await page.context().browser().version(), scroll: perf, capsules: checks },
      null,
      2,
    ) + '\n',
  )
})
