import { useState } from 'react'
import { usePinch } from '../usePinch'
import { useDeviceBudget, pixelRatio } from '../../scheduler/useDeviceBudget'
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
  const limit = useDeviceBudget()
  const scroll = new URLSearchParams(location.search).get('touch') === 'scroll'
  const [zoom, setZoom] = useState(Number(initialParams.zoom))
  const pinch = usePinch(scroll ? undefined : item.controls.zoom, zoom, setZoom)
  const values = item.controls.zoom ? { ...initialParams, zoom } : initialParams
  return (
    <main
      className="embed surface"
      data-touch={scroll ? 'scroll' : 'capture'}
      {...pinch}
      data-id={item.id}
      aria-label={item.title[lang]}
    >
      <EngineBoundary>
        <Component
          {...values}
          {...(item.controls.zoom ? { onZoomChange: setZoom } : {})}
          timeScale={initialSpeed}
          {...(item.data ? { data: item.data } : {})}
          theme={theme}
          lang={lang}
          runState="active"
          maxDpr={pixelRatio(limit, true)}
        />
      </EngineBoundary>
      {hud && (
        <a
          className="embed-mark"
          href={buildLink(siteBase, 'capsule', item, theme, lang, values, initialSpeed)}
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
