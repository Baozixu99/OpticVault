import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { readFile, mkdir, stat } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { chromium } from 'playwright'
import { preview } from 'vite'
import sharp from 'sharp'
import { executable } from './browser.mjs'

const extended = process.argv.includes('--extended')
const out = process.env.QA_DIR ?? '.qa-reports'
const basename = join(out, 'opticvault-showreel')
const webm = basename + '.webm'
const mp4 = basename + '.mp4'
const movie = basename + '-extended.mp4'
const poster = 'docs/screenshots/00-showreel-grid.webp'
const fps = 30
const chapters = [3, 8, 2, 10, 22, 24, 27]
const errors = []

// The Playwright build can encode MJPEG → VP8 or VP9 even when no system ffmpeg
// is installed. Use full FFmpeg for H.264 and the optional longer cut.
async function codecs() {
  const candidates = process.env.FFMPEG_PATH ? [process.env.FFMPEG_PATH] : ['ffmpeg']
  if (!process.env.FFMPEG_PATH) {
    const require = createRequire(import.meta.url)
    const directory = dirname(require.resolve('playwright-core/package.json'))
    const { browsers } = JSON.parse(await readFile(join(directory, 'browsers.json'), 'utf8'))
    const revision = browsers.find((b) => b.name === 'ffmpeg').revision
    const cache = chromium.executablePath().split(/[\\/]chromium-\d+[\\/]/)[0]
    const name = { win32: 'ffmpeg-win64.exe', darwin: 'ffmpeg-mac', linux: 'ffmpeg-linux' }[process.platform]
    if (name) candidates.push(join(cache, 'ffmpeg-' + revision, name))
  }
  for (const path of candidates) {
    const probe = spawnSync(path, ['-hide_banner', '-encoders'], { encoding: 'utf8', windowsHide: true })
    if (probe.status === 0 && /\blibvpx(?:-vp9)?\s/.test(probe.stdout)) {
      const h264 = /\blibx264\s/.test(probe.stdout)
      if (extended && !h264) continue
      return { path, h264, vp9: probe.stdout.includes('libvpx-vp9') }
    }
  }
  throw Error(
    'Set FFMPEG_PATH to FFmpeg with libvpx-vp9 and libx264, or install Playwright Chromium for WebM only.',
  )
}
const { path: ffmpeg, h264, vp9 } = await codecs()
const avc = [
  '-c:v',
  'libx264',
  '-pix_fmt',
  'yuv420p',
  '-preset',
  'fast',
  '-crf',
  '18',
  '-maxrate',
  '4100k',
  '-bufsize',
  '4800k',
  '-movflags',
  '+faststart',
]
const vpx = [
  '-c:v',
  vp9 ? 'libvpx-vp9' : 'libvpx',
  '-pix_fmt',
  'yuv420p',
  ...(vp9 ? ['-crf', '26', '-b:v', '0', '-row-mt', '1'] : ['-crf', '8', '-b:v', '6M']),
  '-cpu-used',
  '4',
  '-threads',
  '4',
]
function encoder(targets) {
  const proc = spawn(
    ffmpeg,
    [
      '-nostdin',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'image2pipe',
      '-framerate',
      String(fps),
      '-c:v',
      'mjpeg',
      '-i',
      'pipe:0',
      ...targets,
    ],
    { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] },
  )
  let log = ''
  proc.stderr.on('data', (chunk) => {
    log += chunk
  })
  proc.stdin.on('error', (e) => {
    log += e.message
  })
  const closed = new Promise((resolve) => proc.on('close', resolve))
  return {
    write: (frame) =>
      new Promise((resolve, reject) => {
        proc.stdin.write(frame, (error) => (error ? reject(Error(log || error.message)) : resolve()))
      }),
    async finish() {
      proc.stdin.end()
      assert.equal(await closed, 0, log)
    },
    stop() {
      if (proc.exitCode === null) proc.kill()
    },
  }
}

// Advance only animation callbacks. The engines still run their native
// integrators; performance.now() remains real for the LiDAR planning probe.
// Two 60 Hz updates per video frame keep motion independent of encoder speed.
function fixedClock() {
  // Emulate the same desktop hardware profile on every capture host.
  Object.defineProperty(navigator, 'deviceMemory', { value: 8, configurable: true })
  let seed = 0x0b71c
  Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  let serial = 0,
    tick = 0
  const callbacks = new Map()
  const actualFrame = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = (callback) => {
    callbacks.set(++serial, callback)
    return serial
  }
  window.cancelAnimationFrame = (id) => callbacks.delete(id)
  window.advanceReel = async (count) => {
    for (let i = 0; i < count; i++) {
      const time = 1000 + (tick++ * 1000) / 60
      for (const [id, fn] of [...callbacks]) {
        if (callbacks.delete(id)) fn(time)
      }
    }
    await new Promise(actualFrame)
  }
}

async function capture(page, base, id, seconds, save) {
  const url = new URL(base)
  url.searchParams.set('showreel', '1')
  if (id) url.searchParams.set('shot', String(id))
  await page.goto(url.href)
  // Use a real polling interval until the manually driven clock is running.
  await page.waitForFunction((n) => document.querySelectorAll('.showreel canvas').length === n, id ? 1 : 4, {
    polling: 40,
    timeout: 15000,
  })
  await page.evaluate(async () => {
    await document.fonts.ready
    await window.advanceReel(0)
    await window.advanceReel(0)
  })
  const advance = (steps) => page.evaluate((n) => window.advanceReel(n), steps)
  for (let i = 0; i < 15; i++) await advance(6)
  const layout = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    height: document.documentElement.scrollHeight,
    visible: [...document.querySelectorAll('.reel-screen canvas')].every(
      (el) => el.width > 32 && el.height > 32,
    ),
  }))
  assert.deepEqual(layout, { width: 1280, height: 720, visible: true })
  for (let frame = 0; frame < fps * seconds; frame++) {
    await advance(2)
    if (!id && frame === 5) {
      const png = await page.screenshot()
      await sharp(png).webp({ quality: 93, effort: 6 }).toFile(poster)
    }
    await save(await page.screenshot({ type: 'jpeg', quality: 95 }), frame)
    assert.deepEqual(errors, [])
  }
  const state = await page.evaluate(() =>
    Object.fromEntries(
      [...document.querySelectorAll('.reel-shot')].map((el) => [
        el.dataset.order,
        { ...el.querySelector('canvas').dataset },
      ]),
    ),
  )
  if (!id || id === 22) assert(+state[22].detected > 0 && +state[22].replans > 1, 'No LiDAR replan')
  if (!id || id === 24) assert(state[24].flood === 'true' && +state[24].acks >= 2, 'No IPC acknowledgement')
  if (id === 27) assert(+state[27].trips > 0 && +state[27].injections > 0, 'Missing thermal trip')
  console.log(
    'Recorded',
    id || 'grid',
    fps * seconds,
    'frames',
    state[22] ? '· replans ' + state[22].replans : '',
    state[24] ? '· ACK ' + state[24].acks : '',
  )
}

await mkdir(out, { recursive: true })
await mkdir(dirname(poster), { recursive: true })
const server = await preview({
  build: { outDir: process.env.REEL_DIST ?? 'dist' },
  preview: { host: '127.0.0.1', port: 4181 },
})
const site = server.resolvedUrls.local[0]
let browser, short, long
try {
  browser = await chromium.launch({ executablePath: executable() })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
  await page.addInitScript(fixedClock)
  page.on('pageerror', (error) => errors.push(error.stack))
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) errors.push(m.text())
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  page.on('request', (r) => {
    if (r.url().startsWith('http') && !r.url().startsWith(site)) errors.push(r.url())
  })
  short = encoder([...vpx, webm, ...(h264 ? [...avc, mp4] : [])])
  if (extended) long = encoder([...avc, '-vf', 'fade=t=in:d=0.28,fade=t=out:st=33.5:d=0.5', movie])
  // Bookend the seven four-second closeups with the opening and closing
  // three seconds of the actual wide shot. Keep only the outro in memory.
  const outro = []
  await capture(page, site, 0, 10, async (buffer, index) => {
    await short.write(buffer)
    if (long && index < fps * 3) await long.write(buffer)
    if (long && index >= fps * 7) outro.push(buffer)
  })
  await short.finish()
  assert((await stat(webm)).size > 10000)
  if (h264) assert((await stat(mp4)).size < 6_000_000, 'H.264 exceeds the 6 MB budget')
  console.log(webm, h264 ? mp4 : 'WebM only · install FFmpeg with libx264 to add MP4', poster)
  if (long) {
    for (const id of chapters) await capture(page, site, id, 4, long.write)
    for (const buffer of outro) await long.write(buffer)
    await long.finish()
    console.log(movie)
  }
  assert.deepEqual(errors, [])
} finally {
  short?.stop()
  long?.stop()
  await browser?.close()
  server.httpServer.close()
}
