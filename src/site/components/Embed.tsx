import { ArrowUpRight } from 'lucide-react'
import { useUI } from '../i18n'
import { siteBase } from '../routes'
import { buildLink } from '../../parameters'
import type { Entry, Params } from '../../capsules/types'
import { EngineBoundary } from './EngineBoundary'

export function Embed({
  item,
  initialParams,
  initialSpeed,
  hud,
}: {
  item: Entry
  initialParams: Params
  initialSpeed: number
  hud: boolean
}) {
  const { lang, theme, t } = useUI()
  const { Component } = item
  return (
    <main className="embed surface" data-id={item.id} aria-label={item.title[lang]}>
      <EngineBoundary>
        <Component
          {...initialParams}
          timeScale={initialSpeed}
          {...(item.data ? { data: item.data } : {})}
          theme={theme}
          lang={lang}
          runState="active"
          maxDpr={Math.min(devicePixelRatio, 2)}
        />
      </EngineBoundary>
      {hud && (
        <a
          className="embed-mark"
          href={buildLink(siteBase, 'capsule', item, theme, lang, initialParams, initialSpeed)}
          aria-label={'OpticVault · ' + t.open}
          target="_blank"
          rel="noopener noreferrer"
        >
          OpticVault <ArrowUpRight size={13} aria-hidden />
        </a>
      )}
    </main>
  )
}
