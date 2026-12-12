import { readFile } from 'node:fs/promises'
import sharp from 'sharp'
import opentype from 'opentype.js'

// Use bundled WOFF outlines so the banner can be built on a fontless CI host.
async function face(weight) {
  const file = '@fontsource/space-grotesk/files/space-grotesk-latin-' + weight + '-normal.woff'
  const bytes = await readFile(new URL(import.meta.resolve(file)))
  return opentype.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
}
const bold = await face(700)
const medium = await face(500)
function label(font, text, x, y, size, spacing, fill) {
  const outline = font.getPath(text, x, y, size, { letterSpacing: spacing })
  return `<path fill="${fill}" d="${outline.toPathData(2)}"/>`
}

const { version } = JSON.parse(await readFile('package.json', 'utf8'))
const { items } = JSON.parse(await readFile('public/r/index.json', 'utf8'))
const logo = await sharp('public/optic.svg', { density: 144 }).resize(54).png().toBuffer()
const orbit = await sharp('src/site/previews/omni-modal-astrolabe-dark.webp').resize(686).png().toBuffer()
const ticks = Array.from({ length: 45 }, (_, i) => `M${76 + i * 11} 519v${i % 4 ? 7 : 16}`).join('')
const artwork = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <defs>
    <radialGradient id="night" cx="73%" cy="50%" r="75%">
      <stop stop-color="#152d61"/><stop offset=".45" stop-color="#0a142b"/><stop offset="1" stop-color="#050914"/>
    </radialGradient>
    <linearGradient id="spectrum"><stop stop-color="#70f9ff"/><stop offset=".55" stop-color="#5fabff"/><stop offset="1" stop-color="#a58aff"/></linearGradient>
    <pattern id="dots" width="30" height="30" patternUnits="userSpaceOnUse"><circle cx="15" cy="15" r="1" fill="#85bfff" opacity=".20"/></pattern>
  </defs>
  <rect width="1200" height="630" fill="url(#night)"/>
  <rect width="1200" height="630" fill="url(#dots)"/>
  <g fill="none" stroke="#71c7ff" opacity=".15">
    <circle cx="882" cy="316" r="292" stroke-dasharray="1 7" stroke-width="9"/>
    <circle cx="882" cy="316" r="303"/><circle cx="882" cy="316" r="356"/>
    <circle cx="882" cy="316" r="440" stroke-dasharray="3 12"/>
    <path d="M882 0V630 M605 316H1200" stroke-dasharray="4 8"/>
  </g>
  ${label(bold, 'OPEN SOURCE   /   V' + version.split('.').slice(0, 2).join('.'), 145, 128, 23, 0.1, '#97d7ff')}
  ${label(bold, 'Optic', 70, 324, 108, -0.05, '#f6fbff')}
  ${label(bold, 'Vault', 325, 324, 108, -0.05, 'url(#spectrum)')}
  ${label(medium, items.length + ' interactive simulations for React', 75, 393, 29, -0.005, '#cddff7')}
  ${label(medium, 'GRAPHICS  /  PHYSICS  /  OPTICS', 74, 499, 22, 0.242, '#97bce9')}
  <path d="${ticks}" stroke="#6692bd" stroke-width="1.5"/>
  <rect x="75" y="516" width="486" height="3" fill="url(#spectrum)"/>
</svg>`)
const { size } = await sharp(artwork)
  .composite([
    { input: logo, left: 70, top: 92 },
    { input: orbit, left: 545, top: 43 },
  ])
  .webp({ quality: 90, effort: 6, smartSubsample: true })
  .toFile('public/og-banner.webp')
console.log(`Built public/og-banner.webp · 1200×630 · ${size} bytes`)
