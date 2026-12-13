import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFile, readdir } from 'node:fs/promises'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

const root = new URL('../', import.meta.url)
const server = fileURLToPath(new URL('scripts/mcp-server.mjs', root))
const read = (path) => readFile(new URL(path, root), 'utf8')
const expected = ['list_capsules', 'get_capsule_detail', 'get_capsule_source', 'get_embed_snippet']
const id = 'cross-domain-ipc-ring'
const current = {
  'io.modelcontextprotocol/protocolVersion': '2026-07-28',
  'io.modelcontextprotocol/clientCapabilities': {},
  'io.modelcontextprotocol/clientInfo': { name: 'qa', version: '1' },
}

// Talk to a real subprocess from outside its project root. Each response must
// arrive before stdin closes, and even a full TSX file must occupy one line.
async function withServer(options, origin, test) {
  const args = [options.entry ?? server]
  if (options.offline) args.unshift('--import', 'data:text/javascript,delete%20globalThis.fetch')
  const child = spawn(process.execPath, args, {
    cwd: options.cwd ?? new URL('scripts/', root),
    env: { ...process.env, PUBLIC_ORIGIN: origin, OPTICVAULT_REGISTRY_URL: options.registry ?? '' },
    windowsHide: true,
  })
  const closed = once(child, 'close')
  const timeout = setTimeout(() => child.kill(), 20000)
  const lines = createInterface({ input: child.stdout, crlfDelay: Infinity })[Symbol.asyncIterator]()
  let stderr = '',
    nextId = 0
  child.stderr.setEncoding('utf8').on('data', (data) => {
    stderr += data
  })
  const send = (message) =>
    child.stdin.write((typeof message === 'string' ? message : JSON.stringify(message)) + '\n')
  async function exchange(message, expectedId, code) {
    send(message)
    const response = await lines.next()
    assert(!response.done, 'MCP server closed before replying. ' + stderr)
    const reply = JSON.parse(response.value)
    assert.equal(reply.jsonrpc, '2.0')
    assert.equal(reply.id, expectedId)
    if (code !== undefined) {
      assert.equal(reply.error?.code, code)
      assert(reply.error.message)
      assert(!Object.hasOwn(reply, 'result'))
      return reply.error
    }
    assert(!reply.error, JSON.stringify(reply.error))
    assert(reply.result)
    return reply.result
  }
  const request = (method, params, code) => {
    const id = nextId++
    return exchange({ jsonrpc: '2.0', id, method, params }, id, code)
  }
  async function call(name, args, error = false, _meta) {
    const result = await request('tools/call', { name, arguments: args, _meta })
    assert.equal(result.content[0].type, 'text')
    assert.equal(result.isError, error, result.content[0].text.slice(0, 180))
    if (_meta) assert.equal(result.resultType, 'complete')
    if (error) {
      assert(result.content[0].text.trim())
      return
    }
    assert.deepEqual(JSON.parse(result.content[0].text), result.structuredContent)
    return result.structuredContent
  }
  try {
    const report = await test({ send, exchange, request, call })
    child.stdin.end()
    const [code, signal] = await closed
    assert.equal(signal, null, 'MCP server failed to stop gracefully')
    assert.equal(code, 0, stderr)
    assert((await lines.next()).done, 'Unexpected MCP stdout after the final response')
    return report
  } finally {
    clearTimeout(timeout)
    if (child.exitCode === null && !child.signalCode) child.kill()
  }
}

export async function checkMcp(options = {}) {
  const index = JSON.parse(await read('public/r/index.json'))
  const dirs = await readdir(new URL('src/capsules/', root))
  const report = await withServer(options, '', async ({ send, request, exchange, call }) => {
    const init = await request('initialize', {
      protocolVersion: '2025-11-25',
      capabilities: {},
      clientInfo: { name: 'qa', version: '1' },
    })
    assert.equal(init.protocolVersion, '2025-11-25')
    assert(init.capabilities.tools && init.serverInfo.version)
    send({ jsonrpc: '2.0', method: 'notifications/initialized' })
    await exchange({ jsonrpc: '2.0', id: 'alive', method: 'ping' }, 'alive')
    const { tools } = await request('tools/list')
    assert.deepEqual(
      tools.map((t) => t.name),
      expected,
    )
    for (const tool of tools) {
      assert.equal(tool.inputSchema.type, 'object')
      assert.equal(tool.inputSchema.additionalProperties, false)
      assert(tool.description && tool.annotations.readOnlyHint)
    }
    const { count, capsules } = await call('list_capsules')
    assert.equal(count, 27)
    assert.deepEqual(
      capsules.map((c) => c.id),
      index.items.map((i) => i.name),
    )
    for (const filter of [
      { category: 'field' },
      { stack: 'Three.js' },
      { category: 'spatial', stack: 'Canvas 2D' },
    ]) {
      const matches = await call('list_capsules', filter)
      assert(matches.count > 0 && matches.count < count)
      assert.deepEqual(
        matches.capsules,
        capsules.filter((c) => Object.entries(filter).every(([k, v]) => c[k] === v)),
      )
    }
    const found = await call('list_capsules', { category: 'spatial', stack: 'Three.js', keyword: '门铃 ipc' })
    assert.deepEqual(
      found.capsules.map((c) => c.id),
      [id],
    )
    assert.equal((await call('list_capsules', { keyword: 'unregistered-capsule' })).count, 0)

    let sources = 0
    for (const summary of capsules) {
      const { id, component } = summary
      const registry = JSON.parse(await read('public/r/' + id + '.json'))
      const dir = dirs.find((d) => d.replace(/^\d+-/, '') === id)
      const { default: meta } = await import(new URL('src/capsules/' + dir + '/meta.ts', root))
      const detail = await call('get_capsule_detail', { id })
      assert.deepEqual(detail.controls, meta.controls)
      assert.deepEqual(detail.principle, meta.principle)
      assert.deepEqual(detail.presets, meta.presets)
      assert.equal(detail.presets.length, 3)
      assert.deepEqual(detail.dependencies, registry.dependencies)
      assert.deepEqual(detail.devDependencies, registry.devDependencies)
      assert.match(detail.props, /runState/)
      for (const [key, c] of Object.entries(meta.controls))
        assert.equal(detail.parameterSchema.properties[key].default, c.default)
      const data = await call('get_capsule_source', { id })
      assert.equal(data.filename, component + '.tsx')
      assert(data.jsx.includes('<' + component + ' '))
      assert.equal(data.source, registry.files[0].content, id + ' differs from registry')
      const source = await read('src/capsules/' + dir + '/' + data.filename)
      assert.equal(data.source, source.replaceAll('\r\n', '\n'), id + ' differs from original TSX')
      sources++
    }

    const params = { flood: true, zoom: 1.2, rtPeriod: 3 }
    const snippet = await call('get_embed_snippet', { id, theme: 'dark', lang: 'en', params })
    const url = new URL(snippet.url)
    assert.equal(url.searchParams.get('embed'), id)
    assert.equal(url.searchParams.get('theme'), 'dark')
    assert.equal(url.searchParams.get('lang'), 'en')
    assert.deepEqual(JSON.parse(Buffer.from(url.searchParams.get('p'), 'base64url').toString()), params)
    assert.match(snippet.iframe, /^<iframe[\s\S]*<\/iframe>$/)
    assert(snippet.iframe.includes('src="' + snippet.url.replaceAll('&', '&amp;') + '"'))
    const homepage = options.homepage ?? index.homepage
    assert.equal(url.origin + url.pathname, homepage + '/')
    assert.equal(snippet.cli, 'npx shadcn@latest add ' + homepage + '/r/' + id + '.json')

    await exchange('{', null, -32700)
    await exchange({ jsonrpc: '2.0', method: 3 }, null, -32600)
    await request('missing/method', {}, -32601)
    await request('tools/call', { name: 'missing' }, -32602)
    await request('tools/call', { name: 'list_capsules', arguments: [] }, -32602)
    await call('list_capsules', { category: 'missing' }, true)
    await call('get_capsule_detail', {}, true)
    await call('get_capsule_source', { id: 'missing' }, true)
    for (const bad of [
      { theme: 'sepia' },
      { lang: 'fr' },
      { other: true },
      { params: null },
      { params: { flood: 1 } },
      { params: { zoom: 900 } },
      { params: { unknown: 0 } },
      { id: 'omni-modal-astrolabe', params: { coreColor: 'red' } },
      { id: 'soc-thermal-diffusion', params: { workload: 'missing' } },
    ])
      await call('get_embed_snippet', { id, ...bad }, true)
    await request('ping')
    return { tools: tools.map((t) => t.name), capsules: count, sources }
  })

  const base = 'https://example.org/gallery'
  await withServer(options, base, async ({ request, call }) => {
    const discover = await request('server/discover', { _meta: current })
    assert(discover.supportedVersions.includes('2026-07-28'))
    assert(discover.capabilities.tools && discover._meta['io.modelcontextprotocol/serverInfo'].name)
    const { tools } = await request('tools/list', { _meta: current })
    assert.deepEqual(
      tools.map((t) => t.name),
      expected,
    )
    const snippet = await call('get_embed_snippet', { id }, false, current)
    assert.equal(snippet.url, base + '/?embed=' + id + '&theme=light&lang=zh')
    assert.equal(snippet.cli, 'npx shadcn@latest add ' + base + '/r/' + id + '.json')
    await request('server/discover', {}, -32602)
    const error = await request(
      'tools/list',
      { _meta: { ...current, 'io.modelcontextprotocol/protocolVersion': 'unknown' } },
      -32022,
    )
    assert.deepEqual(error.data.supported, discover.supportedVersions)
  })
  return report
}

if (import.meta.main) console.log('MCP stdio checks passed', await checkMcp())
