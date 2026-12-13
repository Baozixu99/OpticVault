import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { basename, dirname, join, sep } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { executable } from './browser.mjs'

// Exercise the real shadcn installer and a production App Router server. Keep
// all framework dependencies and build output out of the site's dependency tree.
const versions = { 14: '14.2.35', 15: '15.5.29', 16: '16.5.1' }
const requested = process.argv.length > 2 ? process.argv.slice(2) : ['15', '16']
for (const major of requested)
  assert(Object.hasOwn(versions, major), 'Usage: node scripts/check-next.mjs [14] [15] [16]')
const work = fileURLToPath(new URL('../.qa/next-gate/', import.meta.url))
const read = (name) => readFile(new URL('../public/r/' + name + '.json', import.meta.url), 'utf8')
const { items } = JSON.parse(await read('index'))
assert.equal(items.length, 27)
const records = new Map()
for (const { name } of items) records.set('/r/' + name + '.json', await read(name))

const env = {
  ...process.env,
  NEXT_TELEMETRY_DISABLED: '1',
  NO_UPDATE_NOTIFIER: '1',
  npm_config_audit: 'false',
  npm_config_fund: 'false',
}
const npm =
  process.env.npm_execpath ||
  (process.platform === 'win32' ? join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js') : null)
function launch(cwd, args) {
  const binary = args[0] ? process.execPath : 'npm'
  return spawn(binary, args[0] ? args : args.slice(1), { cwd, env, windowsHide: true, stdio: 'inherit' })
}
async function run(cwd, ...args) {
  const child = launch(cwd, args)
  const [code] = await once(child, 'exit')
  assert.equal(code, 0, 'Command failed in ' + cwd + ': ' + args.slice(0, 2).join(' '))
}
async function setup(cwd, manifest) {
  await mkdir(cwd, { recursive: true })
  await writeFile(
    join(cwd, 'package.json'),
    JSON.stringify({ name: 'opticvault-next-test', private: true, ...manifest }, null, 2),
  )
  await run(cwd, npm, 'install', '--no-audit', '--no-fund', '--no-update-notifier')
}

const cli = join(work, 'cli')
await setup(cli, { dependencies: { shadcn: '4.24.1' } })
const installer = join(cli, 'node_modules/shadcn/dist/index.js')

async function install(cwd, version) {
  // Next 14 is an opt-in legacy compatibility check with its React 18 peer.
  const legacy = version.startsWith('14.')
  const react = legacy ? '18.3.1' : '19.2.8'
  const types = legacy ? '^18' : '^19'
  await setup(cwd, {
    dependencies: { next: version, react, 'react-dom': react },
    devDependencies: {
      '@types/react': types,
      '@types/react-dom': types,
      '@types/node': '^22',
      typescript: '5.9.3',
    },
  })
  const app = join(cwd, 'app')
  await mkdir(app, { recursive: true })
  const write = (name, contents) => writeFile(join(cwd, name), contents)
  await write(
    'tsconfig.json',
    JSON.stringify({
      compilerOptions: {
        target: 'ES2022',
        lib: ['dom', 'dom.iterable', 'esnext'],
        strict: true,
        skipLibCheck: true,
        noEmit: true,
        jsx: 'preserve',
        module: 'esnext',
        moduleResolution: 'bundler',
        esModuleInterop: true,
        resolveJsonModule: true,
        isolatedModules: true,
        paths: { '@/*': ['./*'] },
        plugins: [{ name: 'next' }],
      },
      include: ['next-env.d.ts', '**/*.ts', '**/*.tsx', '.next/types/**/*.ts'],
      exclude: ['node_modules'],
    }),
  )
  await write(
    'next.config.mjs',
    legacy
      ? 'export default {experimental:{cpus:2}}\n'
      : 'export default {experimental:{cpus:2}, outputFileTracingRoot:process.cwd(), turbopack:{root:process.cwd()} }\n',
  )
  await write(
    'components.json',
    JSON.stringify({
      style: 'new-york',
      rsc: true,
      tsx: true,
      tailwind: { config: '', css: 'app/globals.css', baseColor: 'neutral', cssVariables: true },
      aliases: {
        components: '@/components',
        utils: '@/lib/utils',
        ui: '@/components/ui',
        lib: '@/lib',
        hooks: '@/hooks',
      },
    }),
  )
  await write('app/globals.css', 'section{width:520px;height:320px;position:relative}\n')
  await write(
    'app/layout.tsx',
    'import \'./globals.css\'\nexport default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><head><link rel="icon" href="data:," /></head><body>{children}</body></html>}\n',
  )
  const fetched = new Set()
  const registry = createServer((req, res) => {
    const record = records.get(req.url)
    if (!record) {
      res.writeHead(404).end()
      return
    }
    fetched.add(req.url)
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(record)
  })
  registry.listen(0, '127.0.0.1')
  await once(registry, 'listening')
  const { port } = registry.address()
  try {
    const urls = [...records.keys()].map((path) => 'http://127.0.0.1:' + port + path)
    await run(cwd, installer, 'add', '--yes', '--overwrite', ...urls)
    assert.equal(fetched.size, items.length, 'Not all registry items were requested')
  } finally {
    await new Promise((resolve) => registry.close(resolve))
  }
  // Ensure the app cannot silently rely on Three.js from the parent checkout.
  const manifest = JSON.parse(await readFile(join(cwd, 'package.json'), 'utf8'))
  for (const [section, dep] of [
    ['dependencies', 'three'],
    ['devDependencies', '@types/three'],
  ]) {
    assert(manifest[section][dep], dep + ' missing from fixture manifest')
    const pkg = JSON.parse(await readFile(join(cwd, 'node_modules', dep, 'package.json'), 'utf8'))
    assert.equal(pkg.name, dep)
  }
  const installed = await readdir(join(cwd, 'components'), { recursive: true })
  for (const { name, files } of items) {
    const file = installed.find((path) => basename(path) === basename(files[0].path))
    assert(file, 'shadcn failed to install ' + name)
    const source = await readFile(join(cwd, 'components', file), 'utf8')
    assert.match(source, /^['"]use client['"];?/, name + ' lost its client directive')
    const original = JSON.parse(records.get('/r/' + name + '.json')).files[0].content
    assert(
      source.replaceAll('\r\n', '\n').trim() === original.trim(),
      name + ' changed during shadcn install',
    )
    const imported =
      '@/components/' +
      file
        .split(sep)
        .join('/')
        .replace(/\.tsx$/, '')
    await mkdir(join(app, name), { recursive: true })
    // This page is a server component. No dynamic import, ssr:false or DOM shim.
    await write(
      join('app', name, 'page.tsx'),
      [
        'import Capsule from ' + JSON.stringify(imported),
        'export default function Page(){return <main>',
        ...['light', 'dark'].map(
          (theme) =>
            '<section data-theme="' + theme + '"><Capsule theme="' + theme + '" lang="en" /></section>',
        ),
        '</main>}',
      ].join('\n'),
    )
  }
  return port
}

async function test(cwd, version) {
  const port = await install(cwd, version)
  const next = join(cwd, 'node_modules/next/dist/bin/next')
  await run(cwd, next, 'build')
  const server = launch(cwd, [next, 'start', '--hostname', '127.0.0.1', '-p', String(port)])
  const base = 'http://127.0.0.1:' + port + '/'
  let browser
  try {
    browser = await chromium.launch({ executablePath: executable() })
    for (let i = 0; i < 100; i++) {
      if (server.exitCode !== null) throw new Error('Next.js exited before startup')
      try {
        await fetch(base + items[0].name, { method: 'HEAD', signal: AbortSignal.timeout(3000) })
        break
      } catch (error) {
        if (i === 99) throw error
        await delay(150)
      }
    }
    const page = await browser.newPage({ viewport: { width: 800, height: 720 } })
    const issues = []
    page.on('pageerror', (e) => issues.push(e.message))
    page.on('console', (m) => {
      if (['error', 'warning'].includes(m.type())) issues.push(m.location().url + ' ' + m.text())
    })
    page.on('response', (r) => {
      if (r.status() >= 400) issues.push(r.status() + ' ' + r.url())
    })
    page.on('request', (r) => {
      if (!r.url().startsWith(base)) issues.push('External request ' + r.url())
    })
    for (const { name } of items) {
      const response = await page.goto(base + name)
      assert.equal(response.status(), 200, name)
      const html = await response.text()
      for (const theme of ['light', 'dark']) {
        assert.match(
          html,
          new RegExp('<section data-theme="' + theme + '"><(div|canvas)\\b'),
          name + ' SSR ' + theme,
        )
      }
      // A resized backing store requires the actual client-side effect to run.
      await page.waitForFunction(
        () =>
          [...document.querySelectorAll('section')].filter((el) =>
            [...el.querySelectorAll('canvas')].some(
              (c) => c.width > 0 && c.height > 0 && (c.width !== 300 || c.height !== 150),
            ),
          ).length === 2,
        null,
        { timeout: 15000 },
      )
      assert.deepEqual(issues, [], name)
    }
    console.log(
      `Next.js ${version} / shadcn: ${items.length} installs, ${items.length * 2} prerendered and hydrated canvases, no runtime warnings or errors`,
    )
  } finally {
    server.kill()
    await browser?.close()
  }
}
for (const major of requested) {
  const version = versions[major]
  await test(join(work, version), version)
}
