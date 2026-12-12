import type { Entry, Lang, Params, Theme } from '../capsules/types'
import { siteBase } from './routes'

export type RenderSettings = { theme: Theme; params: Params; data?: unknown[]; speed: number }

async function asset(path: string) {
  const response = await fetch(new URL('standalone/' + path, siteBase), { cache: 'no-cache' })
  if (!response.ok) throw new Error('Missing standalone asset')
  return response
}

async function loadScript(name: string, digest: string) {
  if (!/^[a-f0-9]{64}$/.test(digest)) throw new Error('Incomplete standalone manifest')
  const script = await (await asset(name + '.js?v=' + digest.slice(0, 12))).text()
  if (!script.slice(0, 120).includes('var Optic') || /<\/script/i.test(script))
    throw new Error('Invalid standalone package')
  if (globalThis.crypto?.subtle) {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(script))
    const actual = Array.from(new Uint8Array(bytes), (x) => x.toString(16).padStart(2, '0')).join('')
    if (actual !== digest) throw new Error('Standalone script changed during download')
  }
  return '<script>' + script + '\n</script>'
}

export async function downloadHtml(item: Entry, lang: Lang, { theme, params, data, speed }: RenderSettings) {
  const manifest = await (await asset('manifest.json')).json()
  const names = ['runtime', ...(item.engine === 'Three.js' ? ['three'] : []), item.id]
  const scripts = await Promise.all(names.map((name) => loadScript(name, manifest[name])))
  // User data is inert JSON, never JavaScript or HTML, even for </script> in a label.
  const state = JSON.stringify({
    ...params,
    theme,
    lang,
    data,
    timeScale: speed,
    runState: 'active',
  }).replaceAll('<', '\\u003c')
  const html = `<!doctype html>
<html lang="${lang === 'zh' ? 'zh-CN' : 'en'}" data-theme="${theme}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="data:,">
<title>OpticVault · ${item.id}</title>
<style>
*{box-sizing:border-box}html,body,#root{position:relative;width:100%;height:100%;margin:0;overflow:hidden}
body{font:14px/1.5 system-ui,sans-serif;color-scheme:${theme};background:${theme === 'dark' ? '#0c1424' : '#f6faff'};color:${theme === 'dark' ? '#f2f6ff' : '#11203d'}}
canvas,svg{display:block}button{cursor:pointer;font:inherit}
</style></head>
<body>
<main id="root" data-id="${item.id}"></main>
<script id="settings" type="application/json">${state}</script>
${scripts.join('\n')}
<script>
const settings=JSON.parse(document.getElementById('settings').textContent)
const root=document.getElementById('root')
settings.maxDpr=Math.min(2,devicePixelRatio)
settings.onTelemetry=({fps,metric})=>{root.dataset.fps=fps;root.dataset.metric=metric}
OpticRuntime.createRoot(root).render(OpticRuntime.React.createElement(OpticCapsule.default,settings))
</script>
</body></html>`
  const link = document.createElement('a')
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }))
  link.href = url
  link.download = item.id + '.html'
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 30000)
}
