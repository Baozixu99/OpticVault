import { defaults } from '../capsules/integration'
import type { Entry, Lang, Params, Theme } from '../capsules/types'

export function readRoute(items: Entry[], query: URLSearchParams) {
  const embed = items.find((item) => item.id === query.get('embed'))
  const lab = embed ? undefined : items.find((item) => item.id === query.get('capsule'))
  const item = embed ?? lab
  const value = query.get('preset') ?? ''
  const preset = item && /^\d+$/.test(value) && item.presets[Number(value)] ? Number(value) : undefined
  const lang: Lang = query.get('lang') === 'en' ? 'en' : 'zh'
  const theme: Theme = query.get('theme') === 'dark' ? 'dark' : 'light'
  return { embed, lab, preset, lang, theme, hud: query.get('hud') !== '0' }
}

export function parameters(item: Entry, preset?: number): Params {
  return { ...defaults(item), ...(preset === undefined ? {} : item.presets[preset]?.params) }
}

export function matchingPreset(item: Entry, params: Params) {
  const index = item.presets.findIndex((p) =>
    Object.entries(item.controls).every(
      ([name, control]) => params[name] === (p.params[name] ?? control.default),
    ),
  )
  return index === -1 ? undefined : index
}

export function linkFor(mode: 'capsule' | 'embed', id: string, theme: Theme, lang: Lang, preset?: number) {
  // Share only public options. Never propagate unrelated URL parameters,
  // local JSON, or the fragment of the host page into an iframe.
  const url = new URL('./', document.baseURI)
  url.searchParams.set(mode, id)
  url.searchParams.set('theme', theme)
  url.searchParams.set('lang', lang)
  if (preset !== undefined) url.searchParams.set('preset', String(preset))
  return url.href
}

export function embedCode(item: Entry, theme: Theme, lang: Lang, preset?: number) {
  const src = linkFor('embed', item.id, theme, lang, preset)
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

export function clearLabRoute() {
  const url = new URL(location.href)
  if (!url.searchParams.has('capsule')) return
  for (const key of ['capsule', 'theme', 'lang', 'preset']) url.searchParams.delete(key)
  history.replaceState(history.state, '', url)
}
