import { memo, useState } from 'react'
import { ArrowUpRight, Box, Cpu, PenTool, Layers, Activity, Pause, Move3D } from 'lucide-react'
import type { Entry, Stats } from '../../capsules/types'
import { useCapsuleLifecycle } from '../../scheduler/useCapsuleLifecycle'
import { useUI } from '../i18n'
const engineIcons = { 'Three.js': Box, WebGL2: Cpu, 'Canvas 2D': PenTool, 'SVG + Canvas': Layers }
export const Card = memo(function Card({ item, open }: { item: Entry; open: (item: Entry) => void }) {
  const { theme, lang, t } = useUI()
  const { Component, engine, size, title, order } = item
  const Engine = engineIcons[engine]
  const { mounted, state, focus, surface, snapshot, frame, maxDpr } = useCapsuleLifecycle(
    engine === 'Three.js' || engine === 'WebGL2',
  )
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
      data-gpu={engine === 'Three.js' || engine === 'WebGL2'}
      data-state={state}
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
        <button
          aria-label={t.open + ' · ' + name}
          className="icon launch ml-auto"
          title={t.open}
          onClick={() => open(item)}
        >
          <ArrowUpRight size={18} />
        </button>
      </div>
      <div className="surface" ref={surface}>
        {!mounted ? (
          snapshot && <img className="snapshot" alt="" src={snapshot} />
        ) : (
          <>
            {snapshot && <img alt="" className="snapshot restoring" src={snapshot} />}
            <Component
              theme={theme}
              lang={lang}
              runState={asleep ? 'paused' : state}
              maxDpr={maxDpr}
              onTelemetry={report}
            />
          </>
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
            {t.drag} · Ctrl + {t.zoom}
          </span>
        )}
        <span className="probe inline-flex items-center ml-auto">
          {stats?.metric && <span>{stats.metric}</span>}
          {paused ? <Pause size={13} /> : <Activity size={15} />}{' '}
          {paused ? t.paused : (stats?.fps ?? '–') + ' FPS'}
        </span>
      </div>
    </article>
  )
})
