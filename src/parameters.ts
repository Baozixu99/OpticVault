import type { Lang, Meta, Params, Theme } from './capsules/types'

// The lab, iframe and Node stdio server use one allowlist and one wire format.
// Keep runtime imports out of this module so Node can load it without a bundler.
export function validatedParams(meta: Meta, input: unknown): Params {
  if (typeof input !== 'object' || !input || Array.isArray(input))
    throw new TypeError('Expected a parameters object')
  const params: Params = {}
  for (const [name, value] of Object.entries(input)) {
    if (!Object.hasOwn(meta.controls, name)) throw new TypeError('Unknown parameter: ' + name)
    const c = meta.controls[name]
    const valid =
      c.type === 'number'
        ? typeof value === 'number' && Number.isFinite(value) && value >= c.min && value <= c.max
        : c.type === 'boolean'
          ? typeof value === 'boolean'
          : typeof value === 'string' &&
            (c.type === 'color' ? /^#[\da-f]{6}$/i.test(value) : Object.hasOwn(c.options, value))
    if (!valid) throw new TypeError('Invalid parameter: ' + name)
    params[name] = value
  }
  return params
}

function encode(diff: Params) {
  const bytes = new TextEncoder().encode(JSON.stringify(diff))
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
}

export function decodeParams(meta: Meta, p: string | null): Params {
  if (!p || p.length > 4096 || !/^[\w-]+$/.test(p)) return {}
  try {
    const data = atob(p.replaceAll('-', '+').replaceAll('_', '/'))
    const bytes = Uint8Array.from(data, (c) => c.charCodeAt(0))
    return validatedParams(meta, JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)))
  } catch {
    // A broken link must still open the requested capsule with safe defaults.
    return {}
  }
}

export function buildLink(
  base: string,
  mode: 'capsule' | 'embed',
  meta: Meta,
  theme: Theme,
  lang: Lang,
  input: Params = {},
  speed = 1,
) {
  const url = new URL(base)
  url.search = ''
  url.hash = ''
  const query = url.searchParams
  query.set(mode, meta.id)
  query.set('theme', theme)
  query.set('lang', lang)
  const params = validatedParams(meta, input)
  const controls = Object.entries(meta.controls)
  const diff: Params = {}
  for (const [name, c] of controls)
    if (Object.hasOwn(params, name) && params[name] !== c.default) diff[name] = params[name]
  if (Object.keys(diff).length) {
    const preset = meta.presets.findIndex((p) =>
      controls.every(([k, c]) => (diff[k] ?? c.default) === (p.params[k] ?? c.default)),
    )
    if (preset >= 0) query.set('preset', String(preset))
    else query.set('p', encode(diff))
  }
  if (speed !== 1) query.set('speed', String(speed))
  return url.href
}

export function buildIframe(
  base: string,
  item: Meta,
  theme: Theme,
  lang: Lang,
  params: Params = {},
  speed = 1,
) {
  const src = buildLink(base, 'embed', item, theme, lang, params, speed)
  const attr = (text: string) =>
    text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
  return [
    '<iframe',
    '  src="' + attr(src) + '"',
    '  title="' + attr(item.title[lang]) + ' · OpticVault"',
    '  width="100%" height="480" style="display:block;border:0"',
    '  loading="lazy" allowfullscreen',
    '></iframe>',
  ].join('\n')
}
