import assert from 'node:assert/strict'
import { run } from './browser.mjs'

await run(async (page) => {
  const stage = page.locator('.stage canvas')
  const fire = page.locator('dialog .fire')
  const pause = page.locator('.stage-tools > .icon').first()
  const json = page.locator('dialog textarea[aria-label="JSON"]')
  const apply = async (records, accepted = true) => {
    await json.fill(JSON.stringify(records, null, 2))
    await page.locator('dialog .apply').click()
    await page.locator(accepted ? 'aside .success' : 'aside .error').waitFor()
  }
  const open = async (id) => {
    await page.locator('.card[data-id="' + id + '"] .launch').click()
    await stage.waitFor()
    assert.equal(await page.locator('dialog .presets button').count(), 3)
    assert.equal(
      await stage.evaluate((c) => c.getContext('webgl2').getContextAttributes().preserveDrawingBuffer),
      true,
    )
  }
  const close = async () => {
    const previous = await stage.elementHandle()
    await page.locator('dialog .close').click()
    await page.locator('dialog').waitFor({ state: 'detached' })
    assert.ok(await previous.evaluate((c) => c.getContext('webgl2').isContextLost()), 'retired WebGL context')
    await previous.dispose()
  }
  const wheel = async (dy) => {
    await stage.hover()
    await page.keyboard.down('Control')
    try {
      await page.mouse.wheel(0, dy)
    } finally {
      await page.keyboard.up('Control')
    }
  }
  const waitValue = (key, value) =>
    page.waitForFunction(
      ([k, v]) => document.querySelector('.stage canvas')?.dataset[k] === String(v),
      [key, value],
    )
  const read = () => stage.evaluate((c) => ({ ...c.dataset }))

  // Test the ruler, keyboard and wheel against the same lab value and actual damped separation.
  await open('scroll-layer-exploder')
  const ruler = page.locator('.stage [role="slider"]')
  const rows = page.locator('.stage [data-ov-label]')
  const progress = page.locator('aside input[name="progress"]')
  const waitProgress = (value) =>
    page.waitForFunction((v) => {
      const input = document.querySelector('aside input[name="progress"]')
      return (
        +input.value === v &&
        Math.abs(+document.querySelector('.stage canvas').dataset.separation - v) < 0.014
      )
    }, value)
  await ruler.press('Home')
  await waitProgress(0)
  const b = await ruler.boundingBox()
  await page.mouse.move(b.x + b.width / 2, b.y + b.height - 1)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2, b.y + b.height * 0.35, { steps: 9 })
  await page.mouse.up()
  const scrubbed = Number(await progress.inputValue())
  assert.ok(scrubbed > 0.61 && scrubbed < 0.69, 'ruler did not update lab')
  await waitProgress(scrubbed)
  await wheel(-160)
  await page.waitForFunction(
    (x) => +document.querySelector('aside input[name="progress"]').value > x,
    scrubbed,
  )
  await progress.press('End')
  await waitProgress(1)
  const layers = JSON.parse(await json.inputValue())
  assert.equal(layers.length, 5)
  await apply(layers.slice(1), false)
  layers[1] = { name: 'TEST-42', nameEn: 'TEST-42', latency: '7.4 ns', throughput: '4.7 Tb/s' }
  await apply(layers)
  assert.equal(await rows.count(), 5)
  await rows.nth(1).filter({ hasText: 'TEST-42' }).waitFor()
  assert.match(await rows.nth(1).textContent(), /4\.7 Tb\/s.*7\.4 ns/s)
  const tags = await rows.evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect().toJSON()))
  for (const [i, a] of tags.entries())
    for (const b of tags.slice(i + 1)) {
      assert.ok(
        a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom,
        'overlapping layer labels',
      )
    }
  await close()
  console.log('11: ruler ↔ lab, damping, Ctrl-wheel, keyboard and five-layer JSON passed.')

  // Replace the browser capture entry point before opening the lab. There is no
  // path to a device, speaker, network or permission prompt in this fixture.
  await page.evaluate(() => {
    const Native = window.AudioContext
    const test = (window.fftTest = { requests: 0, mode: 'tone', tracks: [], players: [], contexts: [] })
    window.AudioContext = class extends Native {
      constructor(...args) {
        super(...args)
        test.contexts.push(this)
      }
    }
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      configurable: true,
      value: async (constraints) => {
        test.requests++
        if (!constraints.audio || constraints.video) throw Error('Expected an audio-only stream')
        if (test.mode === 'denied') throw new DOMException('Simulated denial', 'NotAllowedError')
        const ctx = new Native(),
          osc = ctx.createOscillator(),
          amp = ctx.createGain(),
          dest = ctx.createMediaStreamDestination()
        osc.frequency.value = 880
        osc.connect(amp)
        amp.connect(dest)
        osc.start()
        test.tracks.push(...dest.stream.getAudioTracks())
        test.players.push({ ctx, osc, amp })
        await ctx.resume()
        return dest.stream
      },
    })
  })
  await open('fft-acoustic-terrain')
  await waitValue('audio', 'synth')
  assert.equal((await read()).rows, '48')
  assert.equal(await page.evaluate(() => window.fftTest.requests), 0, 'capture requested on mount')
  const released = () =>
    page.waitForFunction(
      () =>
        window.fftTest.tracks.every((t) => t.readyState === 'ended') &&
        window.fftTest.contexts.every((c) => c.state === 'closed'),
    )
  await fire.click()
  await waitValue('audio', 'live')
  await page.evaluate(() => {
    window.fftTest.players.at(-1).amp.gain.value = 0
  })
  await waitValue('audio', 'quiet')
  await page.evaluate(() => {
    window.fftTest.players.at(-1).amp.gain.value = 1
  })
  await waitValue('audio', 'live')
  await fire.click()
  await waitValue('audio', 'synth')
  await released()
  await page.evaluate(() => {
    window.fftTest.mode = 'denied'
  })
  await fire.click()
  await waitValue('audio', 'unavailable')
  await released()
  await page.evaluate(() => {
    window.fftTest.mode = 'tone'
  })
  await fire.click()
  await waitValue('audio', 'live')
  await pause.click()
  await released()
  await fire.click()
  await waitValue('audio', 'live')
  await close()
  await released()
  const counts = await page.evaluate(async () => {
    const test = window.fftTest
    for (const { ctx, osc } of test.players) {
      osc.stop()
      await ctx.close()
    }
    return [test.requests, test.tracks.length, test.contexts.length]
  })
  assert.deepEqual(counts, [4, 3, 4])
  console.log(
    '20: local oscillator, silence, resumed FFT, denied permission, toggle, pause and unmount cleanup passed.',
  )

  await open('uav-lidar-esdf-planner')
  await page.waitForFunction(() => +document.querySelector('.stage canvas')?.dataset.voxels > 50)
  const start = await read()
  assert.equal(+start.rays, 1056)
  assert.ok(+start.hits > 0 && +start.points > 0)
  const inject = async (trigger) => {
    const before = await read()
    await trigger()
    await page.waitForFunction((s) => {
      const d = document.querySelector('.stage canvas').dataset
      return +d.dynamic > +s.dynamic && +d.detected > +s.detected && +d.replans > +s.replans && +d.arc > 0.18
    }, before)
    const after = await read()
    assert.notEqual(after.position, before.position)
    assert.notEqual(after.length, before.length)
    assert.ok(+after.minClearance > 0 && +after.planClearance > 0 && +after.mapMs >= 0 && +after.planMs >= 0)
    assert.equal(+after.collisions, 0)
    return {
      detected: +after.detected,
      voxels: +after.voxels,
      mapMs: +after.mapMs,
      planMs: +after.planMs,
      clearance: +after.planClearance,
    }
  }
  const results = []
  results.push(await inject(() => stage.click()))
  results.push(await inject(() => fire.click()))
  results.push(await inject(() => fire.click()))
  const bounds = await stage.boundingBox()
  await page.mouse.move(bounds.x + bounds.width * 0.22, bounds.y + bounds.height * 0.72)
  await page.mouse.down()
  await page.mouse.move(bounds.x + bounds.width * 0.7, bounds.y + bounds.height * 0.6, { steps: 14 })
  await page.mouse.up()
  assert.equal(+(await read()).dynamic, 3, 'orbit mistaken for obstacle drop')
  await wheel(-120)
  await waitValue('zoom', 2)
  await page.waitForTimeout(220)
  await wheel(-120)
  await waitValue('fpv', true)
  assert.equal(await page.locator('aside input[name="zoom"]').inputValue(), '3')
  await page.locator('dialog .presets button').first().click()
  await waitValue('zoom', 1)
  await waitValue('fpv', false)
  await page.locator('.stage-tools .rates button').last().click()
  const now = await read()
  await page.waitForFunction((s) => {
    const d = document.querySelector('.stage canvas').dataset
    return +d.arc > +s.arc + 2 || +d.replans > +s.replans
  }, now)
  const travelled = await read()
  assert.equal(+travelled.collisions, 0)
  assert.ok(+travelled.minClearance > 0)
  await apply([{ x: 0, z: 0, height: 3, radius: -0.2 }], false)
  await apply([{ x: 0, z: 0, height: 3.2, radius: 0.43, span: 4 }])
  await waitValue('obstacles', 3)
  await waitValue('dynamic', 0)
  assert.ok(+(await read()).replans > +travelled.replans)
  await close()
  console.log('22: ground + two button drops, orbit, FPV and injected gate passed.', {
    results,
    minClearance: +travelled.minClearance,
    collisions: +travelled.collisions,
  })
})
