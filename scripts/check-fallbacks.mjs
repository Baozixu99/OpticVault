import assert from 'node:assert/strict'
import { run } from './browser.mjs'

await run(async (page) => {
  const fluid = 'navier-stokes-fluid'
  const crystal = 'raymarched-metaballs'
  const search = page.locator('.search input')
  // Isolate the tested card. Re-filter to mount a fresh production renderer
  // for each case, leaving the rest of the gallery's contexts untouched.
  await page.evaluate(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      const test = window.fallback
      if (type !== 'webgl2' || !test || this.closest('[data-id]')?.dataset.id !== test.id)
        return get.call(this, type, ...args)
      if (test.mode === 'no-webgl') return null
      const gl = get.call(this, type, ...args)
      if (!gl || test.installed) return gl
      test.installed = true
      const extension = gl.getExtension.bind(gl)
      const status = gl.checkFramebufferStatus.bind(gl)
      const allocate = gl.texStorage2D.bind(gl)
      gl.getExtension = (name) => {
        if (test.mode === 'no-linear' && name === 'OES_texture_float_linear') return null
        if (test.mode === 'no-float' && /^EXT_color_buffer_(half_)?float$/.test(name)) return null
        return extension(name)
      }
      gl.texStorage2D = (target, levels, format, w, h) => {
        test.format = format
        if (test.mode === 'no-linear' && format === gl.R32F)
          throw Error('Float32 filtering without extension')
        return allocate(target, levels, format, w, h)
      }
      gl.checkFramebufferStatus = (target) => {
        if (test.mode === 'reject-all' || (test.mode === 'reject-mixed' && test.format === gl.RG16F))
          return gl.FRAMEBUFFER_INCOMPLETE_ATTACHMENT
        return status(target)
      }
      return gl
    }
  })

  for (const [id, mode, storage] of [
    [fluid, 'no-linear', 'mixed'],
    [fluid, 'reject-mixed', 'rgba16f'],
    [fluid, 'no-float', 'rgba8'],
    [fluid, 'reject-all', 'cpu'],
    [fluid, 'no-webgl', 'cpu'],
    [crystal, 'no-webgl', 'cpu'],
  ]) {
    await search.fill('__unmount__')
    await page.locator('.wall').waitFor({ state: 'detached' })
    await page.evaluate(
      (test) => {
        window.fallback = test
      },
      { id, mode },
    )
    await search.fill(id)
    const source = page.locator(`[data-id="${id}"][data-ready=true] canvas`)
    const label = id + ' / ' + mode
    assert.equal(await source.getAttribute('data-storage'), storage, label)

    // Compare actual sampled pixels, independent of HUD text or the FPS counter.
    const { color, motion } = await source.evaluate(async (canvas) => {
      const probe = document.createElement('canvas')
      probe.width = 64
      probe.height = 48
      const ctx = probe.getContext('2d', { willReadFrequently: true })
      function sample() {
        ctx.drawImage(canvas, 0, 0, 64, 48)
        return ctx.getImageData(0, 0, 64, 48).data
      }
      const a = sample()
      await new Promise((resolve) => setTimeout(resolve, 450))
      const b = sample()
      let color = 0,
        motion = 0
      for (let i = 0; i < b.length; i += 4) {
        const channels = [b[i], b[i + 1], b[i + 2]]
        if (b[i + 3] > 128 && Math.max(...channels) - Math.min(...channels) > 30) color++
        if (channels.some((v, c) => Math.abs(v - a[i + c]) > 6)) motion++
      }
      return { color, motion }
    })
    assert.ok(color > 100 && motion > 50, label + ' blank or static canvas')
    console.log(label + ' → ' + storage, { color, motion })
  }
})
