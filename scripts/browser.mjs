import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

// An explicit executable lets CI reuse a preinstalled local Chromium.
export function executable() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH
  if (process.platform !== 'win32' || !process.env.LOCALAPPDATA) return
  const root = join(process.env.LOCALAPPDATA, 'ms-playwright')
  if (!existsSync(root)) return
  return readdirSync(root)
    .filter((d) => /^chromium-\d+$/.test(d))
    .sort()
    .reverse()
    .map((d) => join(root, d, 'chrome-win64', 'chrome.exe'))
    .find((p) => existsSync(p))
}
export async function run(test) {
  const server = await preview({ preview: { host: '127.0.0.1', port: 4180 } })
  let browser
  const issues = []
  try {
    browser = await chromium.launch({ executablePath: executable() })
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      permissions: ['clipboard-read', 'clipboard-write'],
    })
    const url = server.resolvedUrls.local[0]
    page.on('console', (m) => {
      if (['warning', 'error'].includes(m.type())) issues.push(m.text())
    })
    page.on('pageerror', (e) => issues.push(e.stack))
    page.on('response', (r) => {
      if (r.status() >= 400) issues.push(r.status() + ' ' + r.url())
    })
    page.on('request', (r) => {
      if (r.url().startsWith('http') && !r.url().startsWith(url)) issues.push(r.url())
    })
    page.setDefaultTimeout(11000)
    await page.goto(url)
    await page.locator('.wall canvas').first().waitFor()
    console.log(
      'Chromium ' + browser.version(),
      await page.evaluate(() => {
        const gl = document.querySelector('canvas').getContext('webgl2')
        const ext = gl?.getExtension('WEBGL_debug_renderer_info')
        return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'WebGL2'
      }),
    )
    await test(page)
    assert.deepEqual(issues, [])
    console.log('No runtime errors, warnings, failed HTTP responses or external requests.')
  } finally {
    if (issues.length) console.error(issues)
    await browser?.close()
    server.httpServer.close()
  }
}

export async function matrix(page) {
  const cells = await page.evaluate(() => {
    const wall = document.querySelector('.wall')
    const grid = wall.getBoundingClientRect()
    const gap = parseFloat(getComputedStyle(wall).gap)
    const w = (grid.width + gap) / 4,
      h = (grid.height + gap) / 16
    return [...wall.children].map((el) => {
      const r = el.getBoundingClientRect()
      return [(r.x - grid.x) / w, (r.y - grid.y) / h, (r.width + gap) / w, (r.height + gap) / h]
    })
  })
  const expected = [
    [0, 0, 2, 2],
    [2, 0, 2, 1],
    [2, 1, 1, 1],
    [3, 1, 1, 1],
    [0, 2, 1, 1],
    [1, 2, 1, 1],
    [0, 3, 2, 1],
    [2, 2, 2, 2],
    [0, 4, 2, 1],
    [2, 4, 2, 1],
    [0, 5, 2, 2],
    [2, 5, 2, 1],
    [2, 6, 1, 1],
    [3, 6, 1, 1],
    [0, 7, 1, 1],
    [1, 7, 1, 1],
    [2, 7, 2, 1],
    [0, 8, 2, 1],
    [2, 8, 1, 1],
    [3, 8, 1, 1],
    [0, 9, 2, 1],
    [2, 9, 2, 2],
    [0, 10, 2, 1],
    [0, 11, 2, 2],
    [2, 11, 2, 1],
    [2, 12, 1, 1],
    [3, 12, 1, 1],
    [0, 13, 2, 1],
    [2, 13, 2, 2],
    [0, 14, 1, 1],
    [1, 14, 1, 1],
    [0, 15, 2, 1],
    [2, 15, 2, 1],
  ]
  assert.equal(cells.length, 33)
  cells.forEach((rect, i) =>
    rect.forEach((v, j) => assert.ok(Math.abs(v - expected[i][j]) < 0.001, JSON.stringify(cells))),
  )
  console.log('4 × 16 matrix verified at ' + page.viewportSize().width + ' px, 64 cells, 0 holes')
}
