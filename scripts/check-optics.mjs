import assert from 'node:assert/strict'
import { run } from './browser.mjs'

const field = ['water-ripples-caustics', 'reaction-diffusion-turing']
const lens = 'relativistic-gravity-lens'
const film = 'thin-film-iridescence'

// Sample the renderer itself. A poster, FPS readout or animated UI cannot pass.
async function pixels(source, interval = 280) {
  return source.evaluate(async (canvas, delay) => {
    const gl = canvas.getContext('webgl2')
    if (!gl?.getContextAttributes()?.preserveDrawingBuffer) throw Error('Missing WebGL2 snapshot support')
    const probe = document.createElement('canvas')
    probe.width = 96
    probe.height = 64
    const ctx = probe.getContext('2d', { willReadFrequently: true })
    const sample = () => {
      ctx.drawImage(canvas, 0, 0, 96, 64)
      return ctx.getImageData(0, 0, 96, 64).data
    }
    const first = sample()
    await new Promise((resolve) => setTimeout(resolve, delay))
    const second = sample()
    if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw Error('Invalid WebGL2 context')
    let light = 0,
      vivid = 0,
      changed = 0
    for (let i = 0; i < second.length; i += 4) {
      const r = second[i],
        g = second[i + 1],
        b = second[i + 2]
      light += (r + g + b) / 3
      if (Math.max(r, g, b) - Math.min(r, g, b) > 45) vivid++
      if (first[i] !== r || first[i + 1] !== g || first[i + 2] !== b) changed++
    }
    return { light: Math.round(light / (96 * 64)), vivid, changed }
  }, interval)
}

await run(async (page) => {
  const search = page.locator('.search input')
  async function mount(id, mode = '') {
    await search.fill('__unmount__')
    await page.locator('.wall').waitFor({ state: 'detached' })
    await page.evaluate((value) => {
      window.storageMode = value
    }, mode)
    await search.fill(id)
    const card = page.locator(`[data-id="${id}"][data-ready=true]`)
    await card.locator('canvas').waitFor()
    return card
  }

  // Limit fault injection to the newly mounted wall card. Reject the second
  // attachment of the pair to exercise rollback after a partial allocation.
  await page.evaluate(() => {
    const get = HTMLCanvasElement.prototype.getContext
    const seen = new WeakSet()
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      const gl = get.call(this, kind, ...args)
      const mode = window.storageMode
      if (!mode || !gl || kind !== 'webgl2' || seen.has(gl) || !this.closest('.card')) return gl
      seen.add(gl)
      const extension = gl.getExtension.bind(gl)
      const status = gl.checkFramebufferStatus.bind(gl)
      let attempts = 0
      gl.getExtension = (name) => {
        if (mode === 'rgba8' && /^EXT_color_buffer_(half_)?float$/.test(name)) return null
        if (name === 'OES_texture_float_linear') return null
        return extension(name)
      }
      gl.checkFramebufferStatus = (target) =>
        mode === 'rgba16f' && ++attempts === 2 ? gl.FRAMEBUFFER_INCOMPLETE_ATTACHMENT : status(target)
      return gl
    }
  })
  for (const id of field) {
    for (const mode of ['rg16f', 'rgba16f', 'rgba8']) {
      const source = (await mount(id, mode)).locator('canvas')
      assert.equal(await source.getAttribute('data-storage'), mode, id)
      const frame = await pixels(source)
      assert(frame.vivid > 200 && frame.changed > 100, id + ' / ' + mode + ' blank or static')
      console.log(id, mode, frame)
    }
  }

  const source = page.locator('.stage canvas')
  const pause = page.locator('.stage-tools > .icon').first()
  const themes = page.locator('.stage-tools .segment:not(.rates) button')
  const painted = () =>
    page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    )
  for (const id of [...field, lens, film]) {
    await (await mount(id)).locator('.launch').click()
    await page
      .locator('.lab-base .probe span')
      .filter({ hasText: /\d+×\d+/ })
      .waitFor()
    await pause.click()
    await painted()
    const light = await pixels(source)
    await themes.last().click()
    await painted()
    const dark = await pixels(source)
    assert.equal(light.changed + dark.changed, 0, id + ' advanced during pause')
    assert(light.light > dark.light + 30 && light.vivid > 200 && dark.vivid > 200, id + ' invalid themes')
    await pause.click()

    // Check the actual simulation inputs: idle animation alone can also change pixels.
    await source.evaluate((canvas) => {
      const gl = canvas.getContext('webgl2')
      for (const method of ['uniform4f', 'uniform4fv']) {
        const send = gl[method].bind(gl)
        gl[method] = (location, ...values) => {
          const [x, y, u, v] = method === 'uniform4f' ? values : values[0]
          if (Math.hypot(u - x, v - y) > 0.001) canvas.stroke = true
          return send(location, ...values)
        }
      }
    })
    const box = await source.boundingBox()
    await page.mouse.move(box.x + 0.24 * box.width, box.y + 0.72 * box.height)
    await page.mouse.down()
    await page.mouse.move(box.x + 0.78 * box.width, box.y + 0.26 * box.height, { steps: 10 })
    await page.mouse.up()
    const moving = await pixels(source)
    assert(moving.changed > 100, id + ' did not resume')
    const input = await source.evaluate((canvas) => {
      const gl = canvas.getContext('webgl2')
      const program = gl.getParameter(gl.CURRENT_PROGRAM)
      const read = (name) => {
        const loc = gl.getUniformLocation(program, name)
        return loc && gl.getUniform(program, loc)
      }
      return {
        stroke: !!canvas.stroke,
        radius: read('radius'),
        angle: read('elevation'),
        tilt: Array.from(read('tilt') ?? []),
      }
    })
    if (id === lens) assert(input.radius > 0.14 && input.angle > 0.32, 'Drag did not change both lens axes')
    else if (id === film)
      assert(input.tilt[0] > 0.22 && input.tilt[1] < -0.1, 'Pointer did not tilt both film axes')
    else assert(input.stroke, id + ' missing brush stroke')

    await source.evaluate(async (canvas) => {
      const ext = canvas.getContext('webgl2').getExtension('WEBGL_lose_context')
      const event = (name) =>
        new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(Error('Timeout waiting for ' + name)), 5000)
          canvas.addEventListener(
            name,
            () => {
              clearTimeout(timer)
              resolve()
            },
            { once: true },
          )
        })
      const lost = event('webglcontextlost')
      ext.loseContext()
      await lost
      await new Promise((resolve) => setTimeout(resolve, 50))
      if (!document.querySelector('.stage canvas')?.getContext('2d'))
        throw Error('Missing fallback during context loss')
      const restored = event('webglcontextrestored')
      ext.restoreContext()
      await restored
    })
    await painted()
    const restored = await pixels(source)
    assert(restored.changed > 100 && restored.vivid > 200, id + ' failed to recover')
    console.log(id, { light, dark, input, restored })
    await page.locator('dialog .close').click()
  }
})
