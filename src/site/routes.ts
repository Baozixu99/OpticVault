import { defaults } from '../capsules/integration'
import type { Entry, Lang, Theme } from '../capsules/types'
import { decodeParams } from '../parameters'

export const siteBase = new URL('./', document.baseURI).href

export function readRoute(items: Entry[], query: URLSearchParams) {
  const embed = items.find((item) => item.id === query.get('embed'))
  const lab = embed ? undefined : items.find((item) => item.id === query.get('capsule'))
  const item = embed ?? lab
  const preset = query.get('preset') ?? ''
  const speed = Number(query.get('speed'))
  const initialParams = item
    ? {
        ...defaults(item),
        ...(/^\d+$/.test(preset) ? item.presets[Number(preset)]?.params : {}),
        ...decodeParams(item, query.get('p')),
      }
    : {}
  const lang: Lang = query.get('lang') === 'en' ? 'en' : 'zh'
  const theme: Theme = query.get('theme') === 'dark' ? 'dark' : 'light'
  return {
    embed,
    lab,
    settings: { initialParams, initialSpeed: [0.2, 0.5, 1, 2].includes(speed) ? speed : 1 },
    lang,
    theme,
    hud: query.get('hud') !== '0',
  }
}

// Edit only lab-owned fields. The copied link deliberately omits unrelated
// search fields and fragments, but closing the lab preserves them in the tab.
export function syncLabRoute(link?: string) {
  const url = new URL(location.href)
  if (!link && !url.searchParams.has('capsule')) return
  for (const key of ['capsule', 'theme', 'lang', 'preset', 'p', 'speed']) url.searchParams.delete(key)
  if (link) new URL(link).searchParams.forEach((value, key) => url.searchParams.set(key, value))
  if (url.href !== location.href) history.replaceState(history.state, '', url)
}
