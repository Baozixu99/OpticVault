import { useState } from 'react'
import { usePinch } from '../usePinch'
import { useDeviceBudget, pixelRatio } from '../../scheduler/useDeviceBudget'
import { ArrowUpRight, Hand, Sparkles } from 'lucide-react'
import { capsules } from '../../capsules'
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
  // A direct visit from the profile is a destination. In an iframe, keep the
  // compact link back to the exact experiment and its current settings.
  const flagPage = hud && item.id === 'aerodynamic-verlet-cloth' && window.self === window.top
  const [pulled, setPulled] = useState(false)
  return (
    <main
      className="embed surface"
      data-touch={scroll ? 'scroll' : 'capture'}
      {...pinch}
      data-id={item.id}
      aria-label={item.title[lang]}
      onPointerMove={
        flagPage && !pulled
          ? (event) => {
              const target = event.target
              if (target instanceof HTMLCanvasElement && target.hasPointerCapture(event.pointerId)) {
                setPulled(true)
              }
            }
          : undefined
      }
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
      {flagPage ? (
        <div className="cloth-portal" data-pulled={pulled}>
          <span className="cloth-hint" role="status">
            {pulled ? <Sparkles size={16} aria-hidden /> : <Hand size={16} aria-hidden />}
            {pulled ? t.moreEffects(capsules.length - 1) : t.pullSilk}
          </span>
          <a className="cloth-gallery" href={siteBase + '?theme=' + theme + '&lang=' + lang}>
            <img src="./optic.svg" alt="" width="27" height="27" />
            {t.exploreVault}
            <ArrowUpRight size={19} aria-hidden />
          </a>
        </div>
      ) : hud ? (
        <a
          className="embed-mark"
          href={buildLink(siteBase, 'capsule', item, theme, lang, values, initialSpeed)}
          aria-label={'OpticVault · ' + t.open}
          target="_blank"
          rel="noopener noreferrer"
        >
          OpticVault <ArrowUpRight size={13} aria-hidden />
        </a>
      ) : null}
    </main>
  )
}
