import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { run } from './browser.mjs'
import { checkMcp } from './check-mcp.mjs'

const out = resolve(process.env.QA_DIR ?? '.qa-reports')
const downloads = join(out, 'offline')
await mkdir(downloads, { recursive: true })
const { items } = JSON.parse(await readFile('public/r/index.json', 'utf8'))
assert.equal(items.length, 33)
const wave = items.slice(23, 27).map((i) => i.name)
const [ipc, scheduler, mmu, thermal] = wave
const themes = ['light', 'dark']
const report = { mcp: await checkMcp(), scenes: [], offline: [] }
console.log('MCP stdio', report.mcp)
const controls = { workload: 'graphics', load: 1.15, threshold: 87, cooling: 1.25, isotherms: false }
const customData = [
  { lane: 'rt', slots: 40, transitUs: 5 },
  { lane: 'bulk', slots: 16, transitUs: 8 },
]
const literal = [{ label: '</script> 光', color: '#9955cc', value: 50, change: 4 }]

async function copy(page, selector) {
  await page.locator(selector).click()
  await page.locator(selector + '[data-status=copied]').waitFor()
  return page.evaluate(() => navigator.clipboard.readText())
}
async function setControls(page, params) {
  for (const [name, value] of Object.entries(params)) {
    const input = page.locator('.setting [name="' + name + '"]')
    if (typeof value === 'boolean') await input.setChecked(value)
    else if ((await input.evaluate((e) => e.tagName)) === 'SELECT') await input.selectOption(value)
    else await input.fill(String(value))
  }
}
function delta(link) {
  const p = new URL(link).searchParams.get('p')
  assert.match(p, /^[\w-]+$/)
  return JSON.parse(Buffer.from(p, 'base64url').toString('utf8'))
}
async function checkLinks(page, site) {
  for (const lang of ['zh', 'en']) {
    await page.goto(site + '?lang=' + lang)
    await page.locator('.actions>button').first().click()
    const hosted = JSON.parse(await copy(page, '.mcp .copy')).mcpServers.opticvault
    const archive = site + 'mcp/opticvault-mcp-1.1.0.tgz'
    assert.equal(hosted.command, 'npx')
    assert.equal(hosted.env.PUBLIC_ORIGIN, site)
    assert.deepEqual(hosted.args, ['--yes', '--package=' + archive, 'opticvault-mcp'])
    assert.equal(await page.locator('.mcp a').first().getAttribute('href'), archive)
    await page.locator('.mcp-options button').nth(1).click()
    const offline = JSON.parse(await copy(page, '.mcp .copy')).mcpServers.opticvault
    assert.deepEqual(offline.args, [
      '--offline',
      '--yes',
      '--package=/absolute/path/to/opticvault-mcp-1.1.0.tgz',
      'opticvault-mcp',
    ])
    await page.locator('.mcp-options button').last().click()
    const config = JSON.parse(await copy(page, '.mcp .copy'))
    assert.equal(config.mcpServers.opticvault.command, 'node')
    assert(config.mcpServers.opticvault.args[0].endsWith('/scripts/mcp-server.mjs'))
  }
  const id = items[1].name
  const values = { accent: '#ab127f', cadence: 79, skeleton: true }
  await page.goto(site + '?capsule=' + id + '&ref=keep#intro')
  await setControls(page, values)
  await page.locator('.rates button').nth(1).click()
  await page.waitForFunction(() => new URL(location.href).searchParams.get('speed') === '0.5')
  assert.deepEqual(delta(page.url()), values)
  const link = await copy(page, '.lab-head .copy')
  assert(!link.includes('ref=') && !link.includes('#intro'))
  assert.deepEqual(delta(link), values)
  await page.keyboard.press('Escape')
  await page.locator('dialog').waitFor({ state: 'detached' })
  assert.equal(page.url(), site + '?ref=keep#intro')
  await page.goto(link)
  for (const [name, value] of Object.entries(values)) {
    const el = page.locator('aside [name=' + name + ']')
    assert.equal(
      typeof value === 'boolean' ? await el.isChecked() : await el.inputValue(),
      typeof value === 'boolean' ? value : String(value),
    )
  }
  assert.equal(await page.locator('.rates [aria-pressed=true]').innerText(), '0.5×')
  await page.locator('.stage-tools > button.icon').nth(1).click()
  await page.waitForFunction(() => !new URL(location.href).searchParams.has('p'))
  assert(!new URL(page.url()).searchParams.has('speed'))
  const invalid = [
    Buffer.from('{"__proto__":{},"cadence":99}').toString('base64url'),
    Buffer.from('{"cadence":600}').toString('base64url'),
    'oops!',
    'a'.repeat(4100),
  ]
  for (const p of invalid) {
    await page.goto(site + '?capsule=' + id + '&p=' + p)
    assert.equal(await page.locator('input[name=cadence]').inputValue(), '62')
  }
  await page.goto(site + '?capsule=' + thermal + '&lang=en&theme=dark')
  await setControls(page, controls)
  await page.waitForFunction(() => new URL(location.href).searchParams.has('p'))
  const share = await copy(page, '.lab-head .copy')
  assert.deepEqual(delta(share), controls)
  await page.locator('.tab-options button').last().click()
  const html = await copy(page, '.tabs .copy')
  const host = site + 'lab-host.html'
  await page.route(host, (r) =>
    r.fulfill({ contentType: 'text/html', body: '<!doctype html><link rel="icon" href="data:,">' + html }),
  )
  await page.goto(host)
  const guest = page.frameLocator('iframe')
  const canvas = guest.locator('canvas[data-workload=graphics]')
  await canvas.waitFor()
  const actual = await canvas.evaluate((c) => ({ ...c.dataset }))
  for (const [k, v] of Object.entries(controls)) assert.equal(actual[k], String(v), k)
  assert.equal(await guest.locator('html').getAttribute('data-theme'), 'dark')
  assert.equal(await guest.locator('.embed-mark').getAttribute('href'), share)
  console.log('Verified bilingual MCP config, typed URL deltas, resets, 4 malformed links and real iframe')
}

async function captureWall(page, site, theme) {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(site + '?theme=' + theme)
  await page.mouse.move(3, 3)
  await page
    .locator('[data-id="' + ipc + '"]')
    .evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await page.waitForFunction(
    (ids) =>
      ids.every((id) => {
        const el = document.querySelector('.card[data-id="' + id + '"]')
        return (
          el?.querySelector('canvas') &&
          !el.querySelector('.snapshot') &&
          /[1-9][0-9]* FPS/.test(el.querySelector('.probe')?.textContent)
        )
      }),
    wave,
  )
  const clip = await page.evaluate((id) => {
    const rect = document.querySelector('[data-id="' + id + '"]').getBoundingClientRect()
    const grid = document.querySelector('.wall').getBoundingClientRect()
    return {
      x: Math.floor(grid.left) - 10,
      y: Math.floor(rect.top) - 10,
      width: Math.ceil(grid.width) + 20,
      height: Math.ceil(rect.height) + 20,
    }
  }, ipc)
  assert(clip.y >= 0 && clip.y + clip.height <= 900)
  await page.screenshot({
    path: join(out, (theme === 'light' ? '10' : '11') + '-systems-' + theme + '.png'),
    clip,
  })
}
async function interact(page, site, id, theme) {
  await page.mouse.move(2, 2)
  await page.goto(site + '?capsule=' + id + '&theme=' + theme)
  const canvas = page.locator('.stage canvas')
  await canvas.waitFor()
  const read = () => canvas.evaluate((c) => ({ ...c.dataset }))
  const wait = async (condition, arg) => {
    const h = await page.waitForFunction(condition, arg)
    await h.dispose()
  }
  await wait(() => /[1-9][0-9]* FPS/.test(document.querySelector('.lab-base .probe')?.innerText))
  const fps = Number((await page.locator('.lab-base .probe').innerText()).match(/(\d+) FPS/)[1])
  const box = await canvas.boundingBox()
  const point = (x, y) => [box.x + x * box.width, box.y + y * box.height]
  const first = await read()
  const result = { id, theme, fps }
  assert(fps > 0)
  assert.equal(await page.locator('.stage').getAttribute('data-theme'), theme)
  const action = () => page.locator('.fire').click()
  if (id === ipc) {
    await setControls(page, { flood: true })
    await wait(() => {
      const d = document.querySelector('.stage canvas').dataset
      return d.batch === '4' && +d.bulkDepth >= 20 && d.flood === 'true'
    })
    const peak = await read()
    await action()
    await wait(() => +document.querySelector('.stage canvas').dataset.acks > 0)
    await page.mouse.move(...point(0.44, 0.5))
    await page.mouse.down()
    await page.mouse.move(...point(0.58, 0.5), { steps: 8 })
    await page.mouse.up()
    await page.keyboard.down('Control')
    await page.mouse.wheel(0, -105)
    await page.keyboard.up('Control')
    await wait(() => +document.querySelector('.stage canvas').dataset.zoom > 1)
    const last = await read()
    assert(+last.rtTail > +first.rtTail && +last.rtHead >= +last.rtTail && +last.bulkTail > +first.bulkTail)
    assert(+last.rtBlocked === 0 && +last.p99 > 0 && +last.p99 < 8 && last.yaw !== first.yaw)
    Object.assign(result, {
      depth: [+first.bulkDepth, +peak.bulkDepth],
      p99: +last.p99,
      blocked: +last.rtBlocked,
      acks: +last.acks,
    })
    await page.locator('textarea').fill(JSON.stringify(customData))
    await page.locator('.apply').click()
    await wait(() => document.querySelector('.stage canvas').dataset.rtSlots === '40')
    assert.equal((await read()).bulkSlots, '16')
    assert(!('data' in delta(await copy(page, '.lab-head .copy'))))
  } else if (id === scheduler) {
    await page.mouse.move(...point(0.15, 0.64))
    await wait(() => document.querySelector('.stage canvas').dataset.surge === 'true')
    await page.waitForTimeout(600)
    const last = await read()
    assert(+last.surges > 0 && +last.hcWeight > +first.hcWeight && +last.throughput > 0)
    assert(+last.misses === 0 && +last.maxHcLatency > 0 && +last.maxHcLatency < +last.deadline)
    Object.assign(result, {
      weights: [+first.hcWeight, +last.hcWeight],
      peak: +last.maxHcLatency,
      deadline: +last.deadline,
      misses: +last.misses,
    })
  } else if (id === mmu) {
    const rates = []
    for (const mode of ['local', 'random']) {
      await page.mouse.click(...point(mode === 'local' ? 0.2 : 0.8, 0.52))
      const initial = await read()
      await wait(
        ({ mode, accesses }) => {
          const d = document.querySelector('.stage canvas').dataset
          return d.mode === mode && +d.hits + +d.walks >= accesses + 60
        },
        { mode, accesses: +initial.hits + +initial.walks },
      )
      const d = await read()
      rates.push(+d.hitRate)
      assert.match(d.mesi, /^[MESI]{4}$/)
      assert(+d.entries > 0 && +d.entries <= +d.tlbCapacity)
    }
    assert(rates[0] > rates[1] + 35)
    await action()
    await wait(() => +document.querySelector('.stage canvas').dataset.flushes > 0)
    Object.assign(result, { rates })
  } else {
    assert.equal(first.storage, 'rgba8')
    const offset = 0.18 * Math.min(box.width, box.height)
    await page.mouse.move(box.x + box.width / 2 - offset, box.y + box.height / 2 - offset)
    await page.mouse.down()
    await wait(() => document.querySelector('.stage canvas').dataset.dvfs === 'true')
    const peak = await read()
    await page.mouse.up()
    await page.mouse.move(2, 2)
    assert(
      +peak.trips > 0 &&
        +peak.injections > 0 &&
        +peak.clock < +first.clock &&
        +peak.temperature > +first.temperature,
    )
    await wait(() => document.querySelector('.stage canvas').dataset.dvfs === 'false')
    Object.assign(result, {
      storage: peak.storage,
      celsius: [+first.temperature, +peak.temperature, +(await read()).temperature],
      GHz: [+first.clock, +peak.clock],
    })
  }
  console.log(result)
  report.scenes.push(result)
}

async function checkDownloads(page, site) {
  const context = await page
    .context()
    .browser()
    .newContext({ offline: true, viewport: { width: 960, height: 600 } })
  const offline = await context.newPage()
  const issues = []
  offline.setDefaultTimeout(11000)
  offline.on('pageerror', (e) => issues.push(e.stack))
  offline.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) issues.push(m.text())
  })
  offline.on('request', (r) => {
    if (!r.url().startsWith('file:')) issues.push(r.url().slice(0, 160))
  })
  try {
    for (const [i, item] of items.entries()) {
      const id = item.name
      const theme = id === thermal ? 'dark' : themes[i % 2]
      await page.goto(site + '?capsule=' + id + '&theme=' + theme)
      await page.locator('.stage canvas').first().waitFor()
      const data = id === ipc ? customData : i === 3 ? literal : null
      if (data) {
        await page.locator('textarea').fill(JSON.stringify(data))
        await page.locator('.apply').click()
        await page.locator('aside .success').waitFor()
      }
      if (id === thermal) await setControls(page, controls)
      const [file] = await Promise.all([page.waitForEvent('download'), page.locator('.export').click()])
      assert.equal(file.suggestedFilename(), id + '.html')
      const path = join(downloads, file.suggestedFilename())
      await file.saveAs(path)
      const doc = await readFile(path, 'utf8')
      assert(
        doc.endsWith('</body></html>') &&
          doc.includes('var OpticRuntime=') &&
          doc.includes('var OpticCapsule='),
      )
      assert.equal(doc.includes('var OpticThree='), !!item.dependencies.length)
      assert.doesNotMatch(doc, /<script\b[^>]*\bsrc=|<link\b[^>]*stylesheet/i)
      await offline.goto(pathToFileURL(path).href)
      const live = await offline.waitForFunction(
        () => Number(document.getElementById('root').dataset.fps) > 0,
      )
      await live.dispose()
      const state = await offline.evaluate(() => ({
        params: JSON.parse(document.getElementById('settings').textContent),
        fps: +document.getElementById('root').dataset.fps,
        data: { ...document.querySelector('canvas').dataset },
        rendered: [...document.querySelectorAll('canvas')].some((c) => c.width > 1 && c.height > 1),
      }))
      assert.deepEqual(issues, [], id + ': ' + issues.join(','))
      assert(state.rendered && state.params.theme === theme)
      if (data) assert.deepEqual(state.params.data, data)
      if (id === ipc) assert.equal(state.data.rtSlots, '40')
      if (id === thermal)
        for (const [name, value] of Object.entries(controls)) assert.equal(state.data[name], String(value))
      const result = { id, bytes: Buffer.byteLength(doc), fps: state.fps }
      report.offline.push(result)
      console.log('file://', id, result.bytes, 'bytes', result.fps, 'FPS')
    }
    assert.equal(issues.length, 0)
  } finally {
    await context.close()
  }
}

await run(async (page) => {
  const site = page.url()
  await checkLinks(page, site)
  for (const theme of themes) {
    await captureWall(page, site, theme)
    for (const id of wave) await interact(page, site, id, theme)
  }
  await checkDownloads(page, site)
})
await writeFile(join(out, 'systems.json'), JSON.stringify(report, null, 2) + '\n')
console.log(
  report.scenes.length,
  'interactive scenes and',
  report.offline.length,
  'offline downloads verified',
)
