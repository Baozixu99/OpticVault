import assert from 'node:assert/strict'
import { readdir, stat, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import sharp from 'sharp'

// Convert only the gallery and lab captures referenced by the docs. Keep the
// original QA images for future encodes and never recompress a lossy image.
const source = resolve(process.argv[2] ?? process.env.QA_DIR ?? '.qa-reports')
const docs = resolve('docs/screenshots')
const poster = '00-showreel-grid.webp'
const files = await readdir(docs)
const names = new Set(
  files
    .filter((file) => file !== poster && /^\d+-.*\.(png|webp)$/.test(file))
    .map((file) => file.slice(0, file.lastIndexOf('.'))),
)
names.add('10-systems-light')
names.add('11-systems-dark')
assert.equal(names.size, 11, 'Missing documentation screenshots')
let original = 0
const images = []
for (const name of names) {
  const path = join(source, name + '.png')
  original += (await stat(path)).size
  const image = sharp(path)
  const { width, height } = await image.metadata()
  // Tall gallery captures benefit most from downsampling. Retain the native
  // resolution of the dense text and controls in the lab captures.
  if (height > width) image.resize({ width: 960, withoutEnlargement: true })
  const data = await image
    .webp({ quality: height > width ? 82 : 86, effort: 6, preset: 'picture' })
    .toBuffer()
  images.push({ name, data })
}
const total = images.reduce((sum, { data }) => sum + data.length, 0)
const posterSize = files.includes(poster) ? (await stat(join(docs, poster))).size : 0
assert(
  total + posterSize < 2_000_000,
  'WebP budget exceeded. Check capture viewport dimensions before publishing.',
)
for (const { name, data } of images) await writeFile(join(docs, name + '.webp'), data)
console.log(
  `Encoded ${images.length} screenshots at quality 82/86 · ${original} → ${total} bytes + ${posterSize} byte poster`,
)
