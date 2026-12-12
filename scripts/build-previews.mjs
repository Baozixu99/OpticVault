import { mkdir, writeFile } from 'node:fs/promises'
import { run } from './browser.mjs'
import assert from 'node:assert/strict'

// Seed the first view on large displays without borrowing a seventh WebGL
// context. Images are made by the production engines, with no site chrome.
await mkdir('src/site/previews', { recursive: true })
await run(async (page) => {
  await page.setViewportSize({ width: 1670, height: 1050 })
  await page.mouse.move(2, 2)
  const cards = page.locator('.card[data-gpu=true]')
  const count = await cards.count()
  for (let i = 0; i < count; i++) {
    const card = cards.nth(i)
    const name = await card.getAttribute('data-id')
    await card.evaluate((e) => e.scrollIntoView({ block: 'center' }))
    await page.waitForFunction(
      (id) => document.querySelector('[data-id="' + id + '"][data-ready=true] canvas'),
      name,
    )
    for (const mode of ['light', 'dark']) {
      // Do not scroll the camera to the toolbar.
      await page
        .locator('.actions .segment button')
        .nth(mode === 'dark' ? 1 : 0)
        .evaluate((b) => b.click())
      await page.waitForTimeout(mode === 'light' ? 1150 : 650)
      const url = await card.locator('canvas').evaluate((c) => c.toDataURL('image/webp', 0.94))
      assert(url.startsWith('data:image/webp;base64,') && url.length > 1500, name + ' missing rendered frame')
      await writeFile(
        'src/site/previews/' + name + '-' + mode + '.webp',
        Buffer.from(url.split(',')[1], 'base64'),
      )
    }
    console.log(name)
  }
})
