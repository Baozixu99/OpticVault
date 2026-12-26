import { mkdir, writeFile } from 'node:fs/promises'
import { run } from './browser.mjs'
import assert from 'node:assert/strict'

// Seed the first view on large displays without borrowing a seventh WebGL
// context. Images are made by the production engines, with no site chrome.
await mkdir('src/site/previews', { recursive: true })
await run(async (page) => {
  await page.setViewportSize({ width: 1670, height: 1050 })
  await page.mouse.move(2, 2)
  const cards = page.locator('.card:not([data-id=liquid-glass-metrics])')
  const count = await cards.count()
  for (let i = 0; i < count; i++) {
    const card = cards.nth(i)
    const name = await card.getAttribute('data-id')
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(name)) continue
    await card.evaluate((e) => e.scrollIntoView({ block: 'center' }))
    await page.waitForFunction(
      (id) =>
        !!document.querySelector(
          '[data-id="' + id + '"]:is([data-gpu=false],[data-ready=true]):not([data-state=hibernated]) canvas',
        ),
      name,
    )
    // The small arm canvas annotates rollouts in the selected language.
    // 04 mixes its canvas with live HTML meters and stays mounted instead.
    const localized = name === 'embodied-vla-affordance'
    for (const language of localized ? ['zh', 'en'] : ['zh']) {
      if (!(await page.locator('html').getAttribute('lang'))?.startsWith(language))
        await page
          .locator('.actions>button')
          .nth(2)
          .evaluate((b) => b.click())
      await page.waitForFunction((lang) => document.documentElement.lang.startsWith(lang), language)
      for (const mode of ['light', 'dark']) {
        // Do not scroll the camera to the toolbar.
        await page
          .locator('.actions .segment button')
          .nth(mode === 'dark' ? 1 : 0)
          .evaluate((b) => b.click())
        await page.waitForTimeout(mode === 'light' ? 1150 : 650)
        // Capture the conducting channel after the leader connects.
        if (name === 'dielectric-lightning-storm')
          await page.waitForFunction(
            () =>
              Number(document.querySelector('[data-id="dielectric-lightning-storm"] canvas')?.dataset.flash) >
              0.58,
          )
        const url = await card.locator('canvas').evaluate((c) => c.toDataURL('image/webp', 0.94))
        assert(
          url.startsWith('data:image/webp;base64,') && url.length > 1500,
          name + ' missing rendered frame',
        )
        await writeFile(
          'src/site/previews/' + name + '-' + mode + (localized ? '-' + language : '') + '.webp',
          Buffer.from(url.split(',')[1], 'base64'),
        )
      }
    }
    console.log(name)
  }
})
