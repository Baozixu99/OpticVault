import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn, spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { checkMcp } from './check-mcp.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const dist = resolve(root, process.env.QA_DIR ?? '.qa-reports')
const pkg = join(root, 'packages/opticvault-mcp')
const npmCli = process.env.npm_execpath || join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js')
const read = async (path) => JSON.parse(await readFile(path, 'utf8'))
const { name, version } = await read(join(pkg, 'package.json'))
const filename = name + '-' + version + '.tgz'
const ping = '{"jsonrpc":"2.0","id":1,"method":"ping"}\n'
const folder = await mkdtemp(join(tmpdir(), 'opticvault-mcp-'))
const install = join(folder, 'node_modules', name)
const entry = join(install, 'bin/cli.mjs')
const mirror = join(root, 'public/r')

function npm(cwd, args, input = '') {
  // Node launches npm directly on Windows to avoid a shell and path quoting.
  const [command, ...prefix] =
    process.platform === 'win32' || process.env.npm_execpath ? [process.execPath, npmCli] : ['npm']
  const result = spawnSync(
    command,
    [...prefix, '--offline', '--no-audit', '--no-fund', '--silent', ...args],
    {
      cwd,
      input,
      encoding: 'utf8',
      windowsHide: true,
      timeout: 60000,
      env: { ...process.env, PUBLIC_ORIGIN: '', OPTICVAULT_REGISTRY_URL: '' },
    },
  )
  if (result.error) throw result.error
  assert.equal(result.status, 0, result.stderr + '\n' + result.stdout)
  return result.stdout
}

const alternateHome = 'https://example.org/alternate'
const hits = new Map()
const server = createServer(async (req, res) => {
  const key = req.url
  hits.set(key, (hits.get(key) ?? 0) + 1)
  if (key === '/mcp/' + filename) {
    res.setHeader('Content-Type', 'application/octet-stream')
    res.end(await readFile(join(root, 'public/mcp', filename)))
    return
  }
  res.setHeader('Content-Type', 'application/json')
  if (key === '/catalog.json' && hits.get(key) === 1) {
    res.writeHead(503).end()
    return
  }
  if (key === '/catalog.json' || key === '/r/index.json') {
    const data = await read(
      key === '/catalog.json' ? join(install, 'data/catalog.json') : join(mirror, 'index.json'),
    )
    res.end(JSON.stringify({ ...data, homepage: alternateHome }))
  } else if (/^\/r\/[a-z0-9-]+\.json$/.test(key)) res.end(await readFile(join(mirror, key.slice(3))))
  else res.writeHead(404).end()
})

try {
  await mkdir(dist, { recursive: true })
  npm(pkg, ['pack', '--pack-destination', dist])
  assert.deepEqual(
    await readFile(join(dist, filename)),
    await readFile(join(root, 'public/mcp', filename)),
    'pack result differs from hosted archive',
  )
  const firstRun = npm(
    folder,
    ['exec', '--yes', '--cache=' + join(folder, '.cache'), '--package=' + join(dist, filename), '--', name],
    ping,
  )
  assert.deepEqual(JSON.parse(firstRun), { jsonrpc: '2.0', id: 1, result: {} })
  await writeFile(join(folder, 'package.json'), '{"private":true}')
  npm(folder, ['install', '--ignore-scripts', '--no-save', join(dist, filename)])
  const installed = await read(join(install, 'package.json'))
  assert.equal(installed.version, version)
  assert.equal(installed.name, name)
  assert.equal(Object.keys(installed.dependencies ?? {}).length, 0)
  assert.match(await readFile(entry, 'utf8'), /^#!\/usr\/bin\/env node\n/)
  for (const file of ['LICENSE', 'README.md']) assert((await readFile(join(install, file), 'utf8')).trim())

  // Exercise the bin shim linked by npm, with no package resolution over HTTP.
  const reply = npm(folder, ['exec', '--', name], ping)
  assert.deepEqual(JSON.parse(reply), { jsonrpc: '2.0', id: 1, result: {} })

  // This unrelated project must never shadow the package catalog.
  const shadow = join(folder, 'public/r')
  await mkdir(shadow, { recursive: true })
  await writeFile(join(shadow, 'index.json'), '{}')
  const check = (registry) => {
    const offline = !registry?.startsWith('http:')
    return checkMcp({ cwd: folder, entry, registry, offline, homepage: offline ? undefined : alternateHome })
  }
  const result = await check()
  assert.equal(result.sources, 27)
  await check(mirror)
  await check(pathToFileURL(join(install, 'data/catalog.json')).href)
  const bad = spawnSync(process.execPath, [entry], {
    cwd: folder,
    input: ping,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 10000,
    env: { ...process.env, OPTICVAULT_REGISTRY_URL: shadow },
  })
  assert.equal(bad.status, 1)
  assert.equal(bad.stdout, '')
  assert.match(bad.stderr, /Registry does not match/)

  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const url = 'http://127.0.0.1:' + server.address().port
  await check(url + '/catalog.json')
  await check(url + '/r/index.json')
  // Each check starts two processes, one with a PUBLIC_ORIGIN override.
  // Hundreds of tool calls must not trigger a refetch.
  assert.equal(hits.get('/catalog.json'), 3)
  assert.equal(hits.size, result.capsules + 2)
  for (const [path, total] of hits) if (path.startsWith('/r/')) assert.equal(total, 2, path)
  // Run the exact hosted package spec copied from the Guide, on a separate
  // npm cache in an empty directory. Serve the binary on this event loop.
  const remote = join(folder, 'guest')
  await mkdir(remote)
  await writeFile(join(remote, 'package.json'), '{"private":true}')
  const args = ['exec', '--yes', '--package=' + url + '/mcp/' + filename, '--', name]
  const useCli = process.platform === 'win32' || process.env.npm_execpath
  const child = spawn(useCli ? process.execPath : 'npm', useCli ? [npmCli, ...args] : args, {
    cwd: remote,
    windowsHide: true,
    timeout: 60000,
    env: {
      ...process.env,
      npm_config_cache: join(remote, 'cache'),
      npm_config_registry: url + '/',
      npm_config_audit: 'false',
      npm_config_fund: 'false',
      npm_config_update_notifier: 'false',
      OPTICVAULT_REGISTRY_URL: '',
    },
  })
  let stdout = '',
    stderr = ''
  child.stdout.on('data', (chunk) => (stdout += chunk))
  child.stderr.on('data', (chunk) => (stderr += chunk))
  const closed = once(child, 'close')
  child.stdin.end(ping)
  const [code] = await closed
  assert.equal(code, 0, stderr)
  assert.deepEqual(JSON.parse(stdout), { jsonrpc: '2.0', id: 1, result: {} })
  assert(hits.has('/mcp/' + filename))
  console.log(
    'Verified',
    filename,
    'with npm exec, offline, local, file URL, HTTP, retry, cache and invalid source checks.',
    result,
  )
} finally {
  server.close()
  server.closeAllConnections()
  if (dirname(folder) === resolve(tmpdir()) && folder.startsWith(join(tmpdir(), 'opticvault-mcp-')))
    await rm(folder, { recursive: true, force: true, maxRetries: 3 })
}
