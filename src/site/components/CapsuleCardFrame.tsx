import { memo, useState } from 'react'
import { ArrowUpRight, Box, Cpu, PenTool, Layers, Activity, Pause, Move3D, Grid3X3 } from 'lucide-react'
import type { Entry, Stats } from '../../capsules/types'
import { useCapsuleLifecycle } from '../../scheduler/useCapsuleLifecycle'
import { EngineBoundary, EngineSkeleton } from './EngineBoundary'
import { useUI } from '../i18n'
// Cold overflow cards use a local frame captured from the same renderer.
const previews = import.meta.glob<string>('../previews/*.webp', {
  eager: true,
  query: '?url&no-inline',
  import: 'default',
})
const engineIcons = { 'Three.js': Box, WebGL2: Cpu, 'Canvas 2D': PenTool, 'SVG + Canvas': Layers }
export const Card = memo(function Card({ item, open }: { item: Entry; open: (item: Entry) => void }) {
  const { theme, lang, t } = useUI()
  const { Component, engine, size, title, order } = item
  const Engine = engineIcons[engine]
  const gpu = engine === 'Three.js' || engine === 'WebGL2'
  const { mounted, state, focus, surface, snapshot, ready, onReady, frame, maxDpr } = useCapsuleLifecycle(
    gpu,
    theme,
  )
  const previewPath = '../previews/' + item.id + '-' + theme
  const poster = previews[previewPath + '-' + lang + '.webp'] ?? previews[previewPath + '.webp']
  const still = snapshot || (!mounted || (gpu && !ready) ? poster : undefined)
  const [grid, toggleGrid] = useState(false)
  const gridLabel = item.controls.vectorGrid?.label[lang]
  const [stats, report] = useState<Stats>()
  const asleep = state === 'hibernated'
  const paused = state === 'paused'
  const big = size === '2x2'
  const name = title[lang]
  return (
    <article
      className={'card tile-' + size}
      ref={frame}
      data-id={item.id}
      data-gpu={gpu}
      data-preview={poster ? '' : undefined}
      data-state={state}
      data-ready={ready}
      onPointerEnter={() => focus(true)}
      onPointerLeave={() => focus(false)}
      onPointerCancel={() => focus(false)}
      onPointerDown={() => focus(true)}
      onDoubleClick={(event) => {
        if ((event.target as HTMLElement).tagName === 'CANVAS') open(item)
      }}
    >
      <div className="card-title flex items-center">
        <span className="number">{String(order).padStart(2, '0')}</span>
        <h2>
          <button onClick={() => open(item)} title={item.description[lang]}>
            {name}
          </button>
        </h2>
        {gridLabel && (
          <button
            type="button"
            className="icon grid-toggle ml-auto"
            aria-pressed={grid}
            title={gridLabel}
            aria-label={gridLabel}
            onClick={() => toggleGrid((v) => !v)}
          >
            <Grid3X3 size={16} />
          </button>
        )}
        <button
          aria-label={t.open + ' · ' + name}
          className={'icon launch' + (gridLabel ? '' : ' ml-auto')}
          title={t.open}
          onClick={() => open(item)}
        >
          <ArrowUpRight size={18} />
        </button>
      </div>
      <div className="surface" ref={surface}>
        {!mounted && !still && <EngineSkeleton />}
        {still && (
          <img
            loading={snapshot ? 'eager' : 'lazy'}
            alt=""
            className={mounted && ready ? 'snapshot restoring' : 'snapshot'}
            src={still}
          />
        )}
        {mounted && (
          <EngineBoundary>
            <Component
              theme={theme}
              lang={lang}
              runState={asleep ? 'paused' : state}
              maxDpr={maxDpr}
              onTelemetry={report}
              onReady={onReady}
              {...(gridLabel ? { vectorGrid: grid } : {})}
            />
          </EngineBoundary>
        )}
      </div>
      <div className="card-base flex items-center">
        <span className="engine flex items-center gap-1.5">
          <Engine size={14} />
          {engine}
        </span>
        {big && (
          <span className="interact flex items-center gap-1.5">
            <Move3D size={14} />
            {item.id === 'avalanche-snow-accumulation' ? (
              t.sweepSnow
            ) : item.controls.progress ? (
              t.scrub
            ) : (
              <>
                {t.drag} · Ctrl + {t.zoom}
              </>
            )}
          </span>
        )}
        <span className="probe inline-flex items-center ml-auto">
          {stats?.metric && <span>{stats.metric}</span>}
          {paused || asleep ? <Pause size={13} /> : <Activity size={15} />}{' '}
          {paused ? t.paused : asleep ? '0 FPS' : (stats?.fps ?? '–') + ' FPS'}
        </span>
      </div>
    </article>
  )
})
