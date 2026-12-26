import { run, matrix } from './browser.mjs'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const out = process.env.QA_DIR ?? '.qa-reports'
await mkdir(out, { recursive: true })
async function wall(page, site, theme) {
  await page.setViewportSize({ width: 1440, height: 1240 })
  await page.goto(site + '?theme=' + theme + '&lang=zh')
  await page.mouse.move(2, 2)
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await matrix(page)
  const area = await page.evaluate(() => {
    const first = document.querySelectorAll('.card')[27].getBoundingClientRect()
    const last = document.querySelectorAll('.card')[32].getBoundingClientRect()
    return {
      x: Math.floor(first.left - 8),
      y: Math.floor(first.top - 8),
      width: Math.ceil(last.right - first.left + 16),
      height: Math.ceil(last.bottom - first.top + 16),
    }
  })
  assert(area.y > 0 && area.y + area.height <= 1240)
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.card')]
      .slice(27)
      .every((c) => Number(c.querySelector('canvas')?.dataset.fps) > 0 && !c.querySelector('.snapshot')),
  )
  await page.waitForTimeout(1450)
  await page.waitForFunction(
    () => Number(document.querySelectorAll('.card')[30].querySelector('canvas').dataset.flash) > 0.42,
  )
  await page.screenshot({ path: join(out, 'seasons-' + theme + '.png'), clip: area })
  console.log(
    theme,
    await page.evaluate(() =>
      [...document.querySelectorAll('.card')]
        .slice(27)
        .map((c) => ({ ...c.querySelector('canvas').dataset })),
    ),
  )
}
const { items } = JSON.parse(await readFile('public/r/index.json', 'utf8'))
const scenes = items.slice(27)
assert.equal(scenes.length, 6)
const results = []
async function contrast(canvas) {
  const pixels = await canvas.evaluate((el) => {
    const target = document.createElement('canvas')
    target.width = 192
    target.height = 112
    const c = target.getContext('2d')
    c.drawImage(el, 0, 0, 192, 112)
    const buf = c.getImageData(0, 0, 192, 112).data
    const values = []
    let luminance = 0
    let white = 0,
      color = 0
    for (let i = 0; i < buf.length; i += 4) {
      const r = buf[i],
        g = buf[i + 1],
        b = buf[i + 2]
      if (Math.min(r, g, b) > 248) white++
      color += Math.max(r, g, b) - Math.min(r, g, b)
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b
      values.push(l)
      luminance += l
    }
    values.sort((a, b) => a - b)
    const pct = (x) => values[Math.floor(values.length * x)]
    return {
      mean: luminance / values.length,
      range: Math.round(pct(0.95) - pct(0.05)),
      white: +(white / values.length).toFixed(4),
      chroma: Math.round(color / values.length),
    }
  })
  assert(pixels.range >= 38 && pixels.white < 0.15 && pixels.chroma >= 13, JSON.stringify(pixels))
  return pixels
}
async function test(page, site, id, theme, order, forceByte = false) {
  await page.setViewportSize({ width: 800, height: 500 })
  await page.mouse.move(4, 4)
  await page.goto(site + '?embed=' + id + '&theme=' + theme + '&hud=0')
  const canvas = page.locator('.embed canvas')
  const read = () => canvas.evaluate((c) => ({ ...c.dataset }))
  async function wait(condition, value) {
    try {
      await page.waitForFunction(condition, value, { timeout: 10500 })
    } catch (error) {
      console.error(id, theme, await read())
      throw error
    }
  }
  await wait(() => +document.querySelector('canvas')?.dataset.fps > 0)
  if ([28, 30].includes(order)) {
    assert.equal(await canvas.evaluate((c) => c.getContext('webgl2')?.getError()), 0)
    if (forceByte) assert.equal((await read()).format, 'RGBA8')
  }
  const before = await read()
  const pixels = await contrast(canvas)
  const mouse = page.mouse
  if (order === 28) {
    await mouse.move(160, 180)
    await mouse.move(680, 275, { steps: 10 })
    await wait((n) => {
      const d = document.querySelector('canvas').dataset
      return +d.merges > n && +d.sliding > 0
    }, +before.merges)
  } else if (order === 29) {
    assert(+before.flakes >= 2600)
    await wait((v) => +document.querySelector('canvas').dataset.snow > v + 0.08, +before.snow)
    const start = await read()
    await mouse.move(82, 144)
    await mouse.move(421, 145, { steps: 8 })
    await wait((a) => +document.querySelector('canvas').dataset.avalanches > a, +start.avalanches)
    assert(Math.abs(+(await read()).balance) < 0.0001)
  } else if (order === 30) {
    await page.waitForTimeout(2400)
    const cold = +(await read()).ice
    await mouse.move(315, 250)
    await mouse.down()
    await mouse.move(495, 250, { steps: 9 })
    await wait((v) => +document.querySelector('canvas').dataset.ice < v - 0.4, cold)
    await mouse.up()
    await mouse.move(-2, -2)
    const warm = +(await read()).ice
    await wait((v) => +document.querySelector('canvas').dataset.ice > v + 1.2, warm)
    Object.assign(pixels, { cold, warm })
  } else if (order === 31) {
    await mouse.click(553, 366)
    await wait(() => {
      const d = document.querySelector('canvas').dataset
      return (
        +d.flash > 0.4 &&
        +d.channel > 0 &&
        Math.abs(+d.hitX - 553 / 800) < 0.01 &&
        Math.abs(+d.hitY - 366 / 500) < 0.01
      )
    })
    const stroke = await read()
    assert(+stroke.branches >= +stroke.channel)
    const bright = await contrast(canvas)
    await wait(() => +document.querySelector('canvas').dataset.flash < 0.04)
    const dim = await contrast(canvas)
    assert(bright.mean > dim.mean + 1, 'cloud pulse ' + bright.mean + ' vs ' + dim.mean)
    Object.assign(pixels, { pulse: +stroke.flash, peakLuma: bright.mean, dimLuma: dim.mean })
  } else if (order === 32) {
    assert(+before.ground >= 220)
    await wait((n) => +document.querySelector('canvas').dataset.landings > n, +before.landings)
    await mouse.move(50, 450)
    await mouse.move(740, 448, { steps: 14 })
    await wait((n) => {
      const d = document.querySelector('canvas').dataset
      return +d.lifted >= 20 && +d.ground < n - 10
    }, +before.ground)
  } else {
    await wait((n) => {
      const d = document.querySelector('canvas').dataset
      return +d.contacts > n && +d.rings > 0 && +d.floating > 0 && +d.pairs > 0
    }, +before.contacts)
    await mouse.move(75, 60)
    await mouse.move(665, 106, { steps: 5 })
    await mouse.move(233, 345, { steps: 9 })
    await wait(() => +document.querySelector('canvas').dataset.swirls > 0)
  }
  const after = await read()
  console.log(order, theme, after.fps + ' fps', pixels, after)
  results.push({ id, theme, before, after, ...pixels })
}
await run(async (page) => {
  const site = page.url()
  for (const theme of ['light', 'dark']) {
    await wall(page, site, theme)
    for (const [i, scene] of scenes.entries()) await test(page, site, scene.name, theme, i + 28)
  }
  await page.setViewportSize({ width: 1440, height: 940 })
  await page.goto(site + '?capsule=' + scenes[1].name)
  const snow = page.locator('.stage canvas')
  await snow.waitFor()
  await page.locator('button.fire').click()
  await page.waitForFunction(() => {
    const a = document.querySelector('.stage canvas').dataset
    return +a.storm > 0 && +a.airborne > 0
  })
  await page.locator('input[name=solar]').check()
  await page.waitForFunction(() => +document.querySelector('.stage canvas').dataset.melt > 1)
  await snow.dblclick()
  await page.waitForFunction(() => +document.querySelector('.stage canvas').dataset.cleared > 0)
  assert(Math.abs(Number(await snow.getAttribute('data-balance'))) < 0.0001)
  console.log('Snow pulse, secondary fall, melt and clearing mass balance passed')
  await page.addInitScript(() => {
    const ext = WebGL2RenderingContext.prototype.getExtension
    WebGL2RenderingContext.prototype.getExtension = function (name) {
      return name === 'EXT_color_buffer_float' ? null : ext.call(this, name)
    }
  })
  await test(page, site, scenes[2].name, 'dark', 30, true)
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (k, ...rest) {
      return k === 'webgl2' ? null : get.call(this, k, ...rest)
    }
  })
  for (const i of [0, 2]) {
    await page.goto(site + '?embed=' + scenes[i].name + '&theme=dark')
    await page.waitForFunction(
      () => +document.querySelector('.embed canvas[data-format=cpu]')?.dataset.fps > 0,
    )
    console.log(scenes[i].name, 'CPU fallback', await contrast(page.locator('.embed canvas')))
  }
})
await writeFile(join(out, 'seasons.json'), JSON.stringify(results, null, 2) + '\n')
console.log('12 seasonal scenes and RGBA8 frost recovery passed')
