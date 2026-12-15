import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { run } from './browser.mjs'

const output = process.env.QA_DIR ?? '.qa-reports'
const registry = JSON.parse(await readFile('public/r/index.json', 'utf8'))
assert.equal(registry.items.length, 27)
const id = 'uav-lidar-esdf-planner'
const shader = 'water-ripples-caustics'
await mkdir(output, { recursive: true })

await run(async (page) => {
  const site = page.url()
  const el = (s) => page.locator(s)
  const shot = async (name) => {
    if (process.env.CAPTURE === '1') await page.screenshot({ path: join(output, name + '.png') })
  }
  const copy = async (selector) => {
    const button = el(selector)
    await button.click()
    await el(selector + '[data-status=copied]').waitFor()
    return page.evaluate(async () => (await navigator.clipboard.readText()).replaceAll('\r\n', '\n'))
  }
  const lazy = async () => {
    const resources = await page.evaluate(() => performance.getEntriesByType('resource').map((r) => r.name))
    assert(!resources.some((x) => x.includes('/CodeView-')), 'eager CodeView on ' + page.url())
  }
  await lazy()
  assert.equal(
    await el('meta[property="og:image"]').getAttribute('content'),
    registry.homepage + '/og-banner.webp',
  )
  assert.equal(
    await el('meta[name="twitter:image"]').getAttribute('content'),
    registry.homepage + '/og-banner.webp',
  )
  await page.evaluate(async () => {
    const image = new Image()
    image.src = './og-banner.webp'
    await image.decode()
    if (image.naturalWidth !== 1200 || image.naturalHeight !== 630) throw Error('Incorrect banner size')
  })
  const install = (name) => 'npx shadcn@latest add ' + registry.homepage + '/r/' + name + '.json'
  assert.equal(await copy('.status .copy'), install(registry.items[0].name))
  await page.goto(site + '?capsule=' + id)
  await el('dialog[open] .stage canvas').waitFor()
  assert.match(await el('.lab-head').innerText(), /LiDAR/)
  assert.equal(await el('.wall canvas').count(), 0)
  await el('dialog .close').click()
  await el('[data-id=' + id + '][data-ready=true] canvas').waitFor()
  assert.equal(page.url(), site)
  await page.goto(site + '?capsule=' + id + '&theme=dark&lang=en&preset=1&ref=qa#example')
  await page.waitForFunction(() => +document.querySelector('.stage canvas')?.dataset.voxels >= 0)
  assert.equal(await el('html').getAttribute('lang'), 'en')
  assert.equal(await el('.stage').getAttribute('data-theme'), 'dark')
  assert.equal(await el('.presets [aria-pressed=true]').innerText(), 'Pursuit')
  assert.equal(await el('input[name="zoom"]').inputValue(), '2')
  await el('.presets button').nth(2).click()
  await page.waitForFunction(() => +document.querySelector('.stage canvas')?.dataset.rays === 1760)
  const link = await copy('.lab-head .copy')
  assert.equal(link, site + '?capsule=' + id + '&theme=dark&lang=en&preset=2')
  await page.waitForURL((url) => url.searchParams.get('preset') === '2')
  assert.equal(new URL(page.url()).searchParams.get('ref'), 'qa')
  assert.equal(new URL(page.url()).hash, '#example')
  const tabs = el('.tabs button:not(.copy)')
  await tabs.nth(2).click()
  assert.equal(await copy('.tabs .copy'), install(id))
  await tabs.nth(4).click()
  await el('.content .language-markup .token').first().waitFor()
  const html = await copy('.tabs .copy')
  assert.match(html, /^<iframe[\s\S]*<\/iframe>$/)
  assert.equal(await el('.content code').textContent(), html)
  await shot('share-permalink')
  await page.keyboard.press('Escape')
  await el('dialog').waitFor({ state: 'detached' })
  assert.equal(page.url(), site + '?ref=qa#example')
  await page.goto(link)
  await page.waitForFunction(() => +document.querySelector('.stage canvas')?.dataset.zoom === 3)
  assert.equal(await el('.presets [aria-pressed=true]').innerText(), 'Onboard')

  // Mount the copied HTML verbatim in a real parent page with a constrained viewport.
  const host = site + 'embed-example.html'
  await page.route(host, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><link rel="icon" href="data:,"><style>body{margin:0;width:720px}</style>' + html,
    }),
  )
  await page.goto(host)
  const frame = page.frameLocator('iframe')
  await frame.locator('canvas[data-rays="1760"]').waitFor()
  assert.equal(await frame.locator('.embed-mark').count(), 1)
  assert.equal(await frame.locator('.embed-mark').getAttribute('href'), link)
  assert.equal(await frame.locator('canvas').getAttribute('data-rays'), '1760')
  assert.deepEqual(await frame.locator('.embed').boundingBox(), { x: 0, y: 0, width: 720, height: 480 })
  console.log('Lab close, deep links, preset, copied iframe, CLI, generated social card passed at', site)

  const cloth = 'aerodynamic-verlet-cloth'
  const flag = site + '?embed=' + cloth + '&theme=dark&lang=en'
  await el('iframe').evaluate((node, src) => (node.src = src), flag)
  await frame.locator('[data-id="' + cloth + '"] canvas').waitFor()
  assert.equal(await frame.locator('.cloth-gallery').count(), 0)
  assert.equal(await frame.locator('.embed-mark').getAttribute('href'), flag.replace('embed=', 'capsule='))
  await page.goto(flag)
  await el('.embed canvas').waitFor()
  const gallery = page.getByRole('link', { name: 'Explore OpticVault' })
  assert.equal(await el('.embed-mark').count(), 0)
  assert.equal(await el('.cloth-hint').innerText(), 'Drag the silk')
  await shot('flag-desktop')
  await page.mouse.move(720, 450)
  await page.mouse.down()
  await page.mouse.move(760, 390, { steps: 6 })
  await page.mouse.up()
  await el('.cloth-portal[data-pulled=true]').waitFor()
  assert.match(await el('.cloth-hint').innerText(), new RegExp('^' + (registry.items.length - 1) + ' more'))
  await page.setViewportSize({ width: 390, height: 844 })
  const button = await gallery.boundingBox()
  assert(button.height >= 44 && Math.abs(button.x + button.width / 2 - 195) < 1)
  await shot('flag-mobile')
  await gallery.click()
  await el('.wall .card').first().waitFor()
  assert.equal(page.url(), site + '?theme=dark&lang=en')
  assert.equal(await el('dialog,.embed').count(), 0)
  await page.goto(site + '?embed=' + cloth)
  await page.getByRole('link', { name: '探索 OpticVault' }).waitFor()
  await page.setViewportSize({ width: 1440, height: 900 })

  await page.goto(site + '?embed=' + id + '&theme=dark')
  await page.waitForFunction(() => +document.querySelector('.embed canvas')?.dataset.voxels > 100)
  await lazy()
  assert.equal(await el('.embed-mark').innerText(), 'OpticVault')
  assert.equal(await el('html').getAttribute('data-theme'), 'dark')
  assert.deepEqual(await el('.embed canvas').boundingBox(), { x: 0, y: 0, width: 1440, height: 900 })
  await el('.embed canvas').click()
  await page.waitForFunction(() => +document.querySelector('.embed canvas')?.dataset.detected === 1)
  assert(
    await el('.embed-mark').evaluate((mark) => {
      const panel = [...document.querySelectorAll('.embed div')].find(
        (e) => e.textContent.includes('ESDF') && !e.children.length,
      )
      return panel && panel.getBoundingClientRect().bottom < mark.getBoundingClientRect().top
    }),
    'brand covers the ESDF readout',
  )
  await shot('share-embed')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(site + '?embed=' + id + '&hud=0&preset=1&capsule=' + shader)
  await el('.embed canvas').waitFor()
  assert.equal(await el('.embed-mark,dialog,.wall').count(), 0)
  assert.deepEqual(await el('.embed canvas').boundingBox(), { x: 0, y: 0, width: 390, height: 844 })
  await page.goto(site + '?capsule=' + id + '&lang=en&preset=300&theme=invalid')
  await el('.stage canvas').waitFor()
  assert.equal(await el('.stage').getAttribute('data-theme'), 'light')
  assert.equal(await el('input[name=zoom]').inputValue(), '1')
  assert(
    await el('.lab-head .copy').evaluate(
      (b) =>
        b.getBoundingClientRect().right <=
        document.querySelector('dialog .close').getBoundingClientRect().left,
    ),
  )
  await page.waitForFunction(() => document.querySelector('.lab-base .probe').innerText.match(/\d+ FPS/))
  await shot('share-mobile')
  for (const width of [320, 390, 768, 1024]) {
    await page.setViewportSize({ width, height: 844 })
    await tabs.nth(4).click()
    await el('.content .language-markup').waitFor()
    assert(await el('dialog').evaluate((d) => d.scrollWidth <= d.clientWidth + 1), 'Lab overflow at ' + width)
    assert(
      await el('.lab-base .probe').evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
      'Probe overflow at ' + width,
    )
    assert(
      await el('.tabs .copy').evaluate(
        (button) =>
          button.getBoundingClientRect().left >=
          document.querySelector('.tab-options').getBoundingClientRect().right,
      ),
      'Copy overlaps tabs',
    )
    assert(
      await el('.delivery .export').evaluate((button) => {
        const rect = button.getBoundingClientRect()
        const tabs = document.querySelector('.delivery .tabs').getBoundingClientRect()
        return (
          rect.width > 0 && rect.height > 0 && (rect.left >= tabs.right - 1 || rect.top >= tabs.bottom - 1)
        )
      }),
      'Offline export overlaps tabs at ' + width,
    )
  }
  await page.setViewportSize({ width: 1440, height: 950 })
  await page.goto(site + '?capsule=' + shader + '&theme=dark')
  await tabs.nth(1).click()
  await el('.content .token.glsl.keyword').first().waitFor()
  const text = JSON.parse(await readFile('public/r/' + shader + '.json', 'utf8')).files[0].content
  assert((await el('.content code').textContent()) === text, 'highlighting altered the TSX')
  assert((await copy('.tabs .copy')) === text, 'copy altered the TSX')
  assert.equal(Number(await el('.code-status').getAttribute('data-bytes')), Buffer.byteLength(text))
  assert.equal(await el('.code-status').getAttribute('data-filename'), 'WaterRipplesCaustics.tsx')
  assert.equal(
    (await el('.code-view pre').getAttribute('data-lines')).split('\n').length,
    text.split('\n').length,
  )
  for (const type of ['keyword', 'type', 'number', 'comment', 'string', 'glsl.keyword', 'glsl.type']) {
    assert(await el('.code-view .token.' + type).count(), type)
  }
  await el('.stage canvas').waitFor()
  await page.waitForFunction(() => document.querySelector('.lab-base .probe').innerText.match(/\d+ FPS/))
  const keyword = el('.token.glsl.keyword').first()
  await keyword.scrollIntoViewIfNeeded()
  const color = () => keyword.evaluate((n) => getComputedStyle(n).color)
  const dark = await color()
  await shot('share-source-dark')
  await el('.stage-tools .segment').first().locator('button').first().click()
  assert.notEqual(dark, await color())
  await shot('share-source-light')
  await page.goto(site + '?embed=unregistered')
  await el('.wall canvas').first().waitFor()
  assert.equal(await el('.card').count(), registry.items.length)
  for (const [i, item] of registry.items.entries()) {
    await page.goto(
      site + '?embed=' + item.name + '&theme=' + (i % 2 ? 'dark' : 'light') + '&preset=' + (i % 3) + '&hud=0',
    )
    await el('.embed canvas').first().waitFor()
    assert.equal(await el('.embed').getAttribute('data-id'), item.name)
    assert.equal(await el('.topbar,.wall,footer,dialog,.embed-mark,.cloth-portal').count(), 0)
    await lazy()
  }
  console.log(
    'GLSL, type colors, byte count, line numbers, source fidelity, mobile layout and',
    registry.items.length,
    'HUD-free embeds passed',
  )
})
