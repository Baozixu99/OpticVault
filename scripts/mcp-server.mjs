import { once } from 'node:events'
import { readFile, readdir } from 'node:fs/promises'
import { createInterface } from 'node:readline'
import { propsTable, usage } from '../src/capsules/integration.ts'
import { buildIframe, buildLink, validatedParams } from '../src/parameters.ts'

const readJson = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'))
const { name, version } = await readJson('../package.json')
const serverInfo = { name, version }
const capabilities = { tools: { listChanged: false } }
const registry = await readJson('../public/r/index.json')
const site = new URL(process.env.PUBLIC_ORIGIN?.trim() || registry.homepage)
if (!/^https?:$/.test(site.protocol) || site.username || site.password || site.search || site.hash)
  throw new Error('PUBLIC_ORIGIN must be a public HTTP(S) URL without a query or fragment')
const base = site.href.replace(/\/+$/, '') + '/'

// Directory numbers can differ from gallery order. Resolve files once,
// so a tool argument can only select a record in this read-only catalogue.
const dirs = await readdir(new URL('../src/capsules/', import.meta.url))
const entries = await Promise.all(
  registry.items.map(async ({ name: id }, i) => {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) throw new Error('Invalid registry identifier')
    const dir = dirs.find((name) => name.replace(/^\d+-/, '') === id)
    if (!dir) throw new Error('No local capsule directory for ' + id)
    const { default: meta } = await import('../src/capsules/' + dir + '/meta.ts')
    const item = await readJson('../public/r/' + id + '.json')
    const { order, component, title, description, category, engine: stack, size } = meta
    const filename = component + '.tsx'
    const file = item.files.find((f) => f.path.endsWith('/' + filename))
    if (meta.id !== id || order !== i + 1 || item.name !== id || !file?.content)
      throw new Error('Rebuild the registry with npm run build:registry for ' + id)
    const summary = { id, order, component, title, description, category, stack, size }
    const search = [
      id,
      component,
      category,
      stack,
      ...Object.values(title),
      ...Object.values(description),
      ...Object.values(meta.principle),
      ...Object.keys(meta.controls),
    ]
      .join(' ')
      .toLowerCase()
    return { summary, meta, item, filename, source: file.content, search }
  }),
)
const catalog = new Map(entries.map((row) => [row.meta.id, row]))

const objectSchema = (properties, required = []) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
})
const choices = (values) => ({ type: 'string', enum: [...new Set(values)] })
const id = { type: 'string', description: 'Exact capsule identifier from list_capsules.' }
const tools = [
  {
    name: 'list_capsules',
    description:
      'List OpticVault capsules in gallery order. Combine category, rendering stack and bilingual keyword filters.',
    inputSchema: objectSchema({
      category: choices(entries.map((e) => e.summary.category)),
      stack: choices(entries.map((e) => e.summary.stack)),
      keyword: { type: 'string', description: 'Match all words, ignoring case.' },
    }),
  },
  {
    name: 'get_capsule_detail',
    description:
      'Inspect control ranges and defaults, presets, implementation principles, props and dependencies.',
    inputSchema: objectSchema({ id }, ['id']),
  },
  {
    name: 'get_capsule_source',
    description: 'Return the complete standalone React TSX source and a sized JSX example.',
    inputSchema: objectSchema({ id }, ['id']),
  },
  {
    name: 'get_embed_snippet',
    description:
      'Generate an iframe, direct embed URL and shadcn install command using the capsule controls.',
    inputSchema: objectSchema(
      {
        id,
        theme: { ...choices(['light', 'dark']), default: 'light' },
        lang: { ...choices(['zh', 'en']), default: 'zh' },
        params: {
          type: 'object',
          description: 'Control overrides from get_capsule_detail.',
          additionalProperties: { type: ['number', 'boolean', 'string'] },
        },
      },
      ['id'],
    ),
  },
].map((tool) => ({ ...tool, annotations: { readOnlyHint: true, openWorldHint: false } }))

function parameterSchema(controls) {
  const properties = {}
  for (const [key, c] of Object.entries(controls)) {
    const type =
      c.type === 'number'
        ? { type: 'number', minimum: c.min, maximum: c.max }
        : c.type === 'select'
          ? choices(Object.keys(c.options))
          : c.type === 'color'
            ? { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' }
            : { type: 'boolean' }
    properties[key] = { ...type, default: c.default, description: c.label.en }
  }
  return objectSchema(properties)
}

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v)
function runTool(tool, args) {
  const { properties, required } = tool.inputSchema
  for (const key of required) if (!Object.hasOwn(args, key)) throw new TypeError('Missing argument ' + key)
  for (const [key, value] of Object.entries(args)) {
    if (!Object.hasOwn(properties, key)) throw new TypeError('Unknown argument ' + key)
    const schema = properties[key]
    if (schema.type === 'object' ? !isObject(value) : typeof value !== schema.type)
      throw new TypeError('Expected ' + schema.type + ' for ' + key)
    if (schema.enum && !schema.enum.includes(value))
      throw new TypeError('Choose ' + key + ' from ' + schema.enum.join(', '))
  }
  if (tool.name === 'list_capsules') {
    const { category, stack, keyword = '' } = args
    const words = keyword.toLowerCase().trim().split(/\s+/)
    const capsules = entries
      .filter(
        ({ summary, search }) =>
          (!category || summary.category === category) &&
          (!stack || summary.stack === stack) &&
          words.every((w) => search.includes(w)),
      )
      .map((e) => e.summary)
    return { count: capsules.length, capsules }
  }

  const entry = catalog.get(args.id)
  if (!entry) throw new TypeError('Unknown capsule id. Use list_capsules to choose an id.')
  const { meta, summary, item, source, filename } = entry
  const { id, component, controls, presets, principle, hint, data, dataType, action } = meta
  if (tool.name === 'get_capsule_detail')
    return {
      ...summary,
      controls,
      parameterSchema: parameterSchema(controls),
      presets,
      principle,
      hint,
      data,
      dataType,
      action,
      props: propsTable(meta),
      peerDependencies: { react: '^19.0.0' },
      dependencies: item.dependencies,
      devDependencies: item.devDependencies,
    }
  if (tool.name === 'get_capsule_source') {
    const jsx = '<div style={{ height: 420 }}>\n  ' + usage(meta) + '\n</div>'
    return { id, component, filename, source, jsx }
  }
  const { theme = 'light', lang = 'zh', params: input = {} } = args
  const params = validatedParams(meta, input)
  return {
    id,
    theme,
    lang,
    params,
    url: buildLink(base, 'embed', meta, theme, lang, params),
    iframe: buildIframe(base, meta, theme, lang, params),
    cli: 'npx shadcn@latest add ' + base + 'r/' + id + '.json',
  }
}

function callTool({ name, arguments: args = {} }) {
  const tool = tools.find((t) => t.name === name)
  if (!tool || !isObject(args))
    return failure(-32602, !tool ? 'Unknown tool' : 'Expected an arguments object')
  try {
    const data = runTool(tool, args)
    return {
      result: {
        content: [{ type: 'text', text: JSON.stringify(data) }],
        structuredContent: data,
        isError: false,
      },
    }
  } catch (error) {
    if (!(error instanceof TypeError)) throw error
    return { result: { content: [{ type: 'text', text: error.message }], isError: true } }
  }
}

// Handshake-based clients negotiate one legacy revision. Current clients
// send the revision and capabilities in the metadata of each request.
const modern = '2026-07-28'
const legacy = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']
const supportedVersions = [modern, ...legacy]
const failure = (code, message, data) => ({ error: { code, message, data } })
function dispatch(method, params) {
  if (!isObject(params)) return failure(-32602, 'Expected a params object')
  const requested = params._meta?.['io.modelcontextprotocol/protocolVersion']
  if (requested !== undefined || method === 'server/discover') {
    if (typeof requested !== 'string') return failure(-32602, 'Missing protocol version')
    if (requested !== modern)
      return failure(-32022, 'Unsupported protocol version', { supported: supportedVersions, requested })
    if (!isObject(params._meta['io.modelcontextprotocol/clientCapabilities']))
      return failure(-32602, 'Missing client capabilities')
  }
  let reply
  switch (method) {
    case 'initialize': {
      const protocolVersion = legacy.includes(params.protocolVersion) ? params.protocolVersion : legacy[0]
      return { result: { protocolVersion, capabilities, serverInfo } }
    }
    case 'server/discover':
      reply = { result: { supportedVersions, capabilities } }
      break
    case 'ping':
      reply = { result: {} }
      break
    case 'tools/list':
      reply = { result: { tools } }
      break
    case 'tools/call':
      reply = callTool(params)
      break
    default:
      return failure(-32601, 'Method not found')
  }
  if (requested && reply.result) {
    reply.result.resultType = 'complete'
    reply.result._meta = { 'io.modelcontextprotocol/serverInfo': serverInfo }
  }
  return reply
}

function respond(line) {
  const jsonrpc = '2.0'
  let request
  try {
    request = JSON.parse(line)
  } catch {
    return { jsonrpc, id: null, ...failure(-32700, 'Parse error') }
  }
  if (!isObject(request) || request.jsonrpc !== jsonrpc || typeof request.method !== 'string')
    return { jsonrpc, id: null, ...failure(-32600, 'Invalid request') }
  if (!Object.hasOwn(request, 'id')) return // No reply to notifications.
  const { id, method, params = {} } = request
  if (typeof id !== 'string' && !Number.isSafeInteger(id))
    return { jsonrpc, id: null, ...failure(-32600, 'Invalid request id') }
  try {
    return { jsonrpc, id, ...dispatch(method, params) }
  } catch (error) {
    console.error(error)
    return { jsonrpc, id, ...failure(-32603, 'Internal error') }
  }
}

const lines = createInterface({ input: process.stdin, crlfDelay: Infinity })
for await (const line of lines) {
  if (!line.trim()) continue
  const response = respond(line)
  if (response && !process.stdout.write(JSON.stringify(response) + '\n')) await once(process.stdout, 'drain')
}
