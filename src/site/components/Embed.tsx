import { ArrowUpRight } from 'lucide-react'
import { useUI } from '../i18n'
import { linkFor, parameters } from '../routes'
import type { Entry } from '../../capsules/types'
import { EngineBoundary } from './EngineBoundary'

export function Embed({ item, preset, hud }: { item: Entry; preset?: number; hud: boolean }) {
  const { lang, theme, t } = useUI()
  const { Component } = item
  return (
    <main className="embed surface" data-id={item.id} aria-label={item.title[lang]}>
      <EngineBoundary>
        <Component
          {...parameters(item, preset)}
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
          href={linkFor('capsule', item.id, theme, lang, preset)}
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
