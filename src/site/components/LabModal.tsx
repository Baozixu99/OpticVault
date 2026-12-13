import { EngineBoundary, EngineSkeleton } from './EngineBoundary'
import { useLayoutEffect, useState, useEffect, useRef, memo } from 'react'
import {
  Link2,
  Maximize,
  Minimize,
  RotateCcw,
  Activity,
  SlidersHorizontal,
  MousePointer2,
  Braces,
  Zap,
  Gauge,
  Check,
  Pause,
  Play,
} from 'lucide-react'
import type { Entry, Control, Params, Stats, Theme } from '../../capsules/types'
import { defaults, usage } from '../../capsules/integration'
import { useUI } from '../i18n'
import { CopyButton, ThemeSwitch, Overlay } from './Controls'
import { siteBase, syncLabRoute } from '../routes'
import { buildLink } from '../../parameters'
import { usePinch } from '../usePinch'
import { useDeviceBudget, pixelRatio } from '../../scheduler/useDeviceBudget'
import { Delivery } from './Delivery'

function Editor({
  name,
  control: c,
  value,
  set,
}: {
  name: string
  control: Control
  value: Params[string]
  set: (v: Params[string]) => void
}) {
  const { lang } = useUI()
  const title = c.label[lang]
  return (
    <label className={'setting ' + c.type} title={name}>
      <span>{title}</span>
      {c.type === 'number' ? (
        <>
          <output>{value}</output>
          <input
            type="range"
            style={{
              background:
                'linear-gradient(90deg,var(--blue) ' +
                (100 * (+value - c.min)) / (c.max - c.min) +
                '%,var(--line) 0)',
            }}
            aria-label={title}
            name={name}
            min={c.min}
            max={c.max}
            step={c.step}
            value={Number(value)}
            onChange={(e) => set(+e.target.value)}
          />
        </>
      ) : c.type === 'boolean' ? (
        <input type="checkbox" name={name} checked={!!value} onChange={(e) => set(e.target.checked)} />
      ) : c.type === 'color' ? (
        <input type="color" name={name} value={String(value)} onChange={(e) => set(e.target.value)} />
      ) : (
        <select name={name} value={String(value)} onChange={(e) => set(e.target.value)}>
          {Object.entries(c.options).map(([id, label]) => (
            <option key={id} value={id}>
              {label[lang]}
            </option>
          ))}
        </select>
      )}
    </label>
  )
}

const Panel = memo(function Panel({
  item,
  params,
  update,
  apply,
  fire,
}: {
  item: Entry
  params: Params
  update: (p: Params) => void
  apply: (x: unknown[]) => void
  fire: () => void
}) {
  const { t, lang } = useUI()
  const [collapsed, fold] = useState(false)
  const [draft, edit] = useState(JSON.stringify(item.data, null, 2))
  const [message, report] = useState<'invalidJSON' | 'invalid' | 'applied'>()
  const base = defaults(item)
  function parse() {
    let data
    try {
      data = JSON.parse(draft)
    } catch {
      report('invalidJSON')
      return
    }
    if (!item.validate?.(data)) {
      report('invalid')
      return
    }
    apply(data)
    report('applied')
  }
  return (
    <aside>
      <button
        className="drawer-toggle"
        aria-expanded={!collapsed}
        aria-controls="lab-settings"
        onClick={() => fold(!collapsed)}
      >
        <SlidersHorizontal size={15} />
        {t.parameters}
        <span>{collapsed ? '+' : '−'}</span>
      </button>
      <div id="lab-settings">
        <h3>
          <SlidersHorizontal />
          {t.presets}
        </h3>
        <div className="presets flex flex-wrap gap-1.5">
          {item.presets.map((p, i) => {
            const values = { ...base, ...p.params }
            return (
              <button
                key={i}
                aria-pressed={Object.keys(values).every((k) => values[k] === params[k])}
                onClick={() => update(values)}
              >
                {p.name[lang]}
              </button>
            )
          })}
        </div>
        {item.action && (
          <button className="primary fire" onClick={fire}>
            <Zap size={16} />
            {item.action[lang]}
          </button>
        )}
        <h3>
          <Gauge />
          {t.parameters}
        </h3>
        {Object.entries(item.controls).map(([name, c]) => (
          <Editor
            key={name}
            name={name}
            control={c}
            value={params[name]}
            set={(v) => update({ ...params, [name]: v })}
          />
        ))}
        {item.data && (
          <>
            <h3>
              <Braces />
              {t.data}
            </h3>
            <textarea
              aria-label="JSON"
              spellCheck={false}
              value={draft}
              onChange={(e) => {
                edit(e.target.value)
                report(undefined)
              }}
            />
            <div className="flex items-center justify-between gap-2">
              <button className="apply" onClick={parse}>
                <Check size={15} />
                {t.apply}
              </button>
              <span role="status" className={message === 'applied' ? 'success' : 'error'}>
                {message ? t[message] : ''}
              </span>
            </div>
          </>
        )}
        <h3>{t.principle}</h3>
        <p>{item.principle[lang]}</p>
      </div>
    </aside>
  )
})

type LabProps = { item: Entry; hidden: boolean; initialParams?: Params; initialSpeed?: number }
function Lab({ item, hidden, initialParams, initialSpeed = 1 }: LabProps) {
  const { lang, theme, t } = useUI()
  const [local, switchTheme] = useState<Theme>(theme)
  const [speed, setSpeed] = useState(initialSpeed)
  const [paused, pause] = useState(false)
  const [params, update] = useState(() => initialParams ?? defaults(item))
  const limit = useDeviceBudget()
  const pinch = usePinch(item.controls.zoom, Number(params.zoom), (zoom) => update((p) => ({ ...p, zoom })))
  const link = buildLink(siteBase, 'capsule', item, local, lang, params, speed)
  useEffect(() => {
    // Avoid excessive History writes while dragging a continuous control.
    const timer = window.setTimeout(() => syncLabRoute(link), 100)
    return () => window.clearTimeout(timer)
  }, [link])
  const [data, apply] = useState(item.data)
  const [action, fire] = useState(0)
  const [version, reset] = useState(0)
  const [stats, report] = useState<Stats>()
  const [full, maximize] = useState(false)
  const frame = useRef<HTMLDivElement>(null)
  const { Component } = item
  // The wall must relinquish its contexts before a cached lazy stage mounts.
  const [exclusive, grant] = useState(false)
  useLayoutEffect(() => grant(true), [])
  useEffect(() => {
    const sync = () => maximize(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])
  function restore() {
    reset((x) => x + 1)
    pause(false)
    setSpeed(1)
    update(defaults(item))
    apply(item.data)
    fire(0)
    switchTheme(theme)
    report(undefined)
  }
  const injected = {
    ...params,
    data,
    action,
    onProgressChange: (progress: number) => update((p) => ({ ...p, progress })),
    onZoomChange: (zoom: number) => update((p) => ({ ...p, zoom })),
  }
  const jsx = usage(
    item,
    { ...params, lang, theme: local, timeScale: speed, ...(paused ? { runState: 'paused' } : {}) },
    data,
  )
  return (
    <>
      <div className="lab-head flex items-center gap-3">
        <span className="number">{String(item.order).padStart(2, '0')}</span>
        <h2>{item.title[lang]}</h2>
        <span className="dependency">{item.engine}</span>
        <p>{item.description[lang]}</p>
        <CopyButton title={t.permalink} text={link}>
          <Link2 size={16} aria-hidden />
          <span>{t.permalink}</span>
        </CopyButton>
      </div>
      <div className="workbench">
        <section ref={frame} data-theme={local} className={'stage ' + (full ? 'large' : '')}>
          <div className="stage-tools flex items-center gap-2">
            <ThemeSwitch value={local} onChange={switchTheme} />
            <button className="icon" title={paused ? t.resume : t.pause} onClick={() => pause(!paused)}>
              {paused ? <Play size={16} /> : <Pause size={16} />}
            </button>
            <div className="segment rates inline-flex" role="group" aria-label={t.time}>
              {[0.2, 0.5, 1, 2].map((v) => (
                <button key={v} aria-pressed={speed === v} onClick={() => setSpeed(v)}>
                  {v.toFixed(1)}×
                </button>
              ))}
            </div>
            <button title={t.reset} className="icon" onClick={restore}>
              <RotateCcw size={16} />
            </button>
            <button
              title={full ? t.exit : t.expand}
              className="icon"
              onClick={async () => {
                if (document.fullscreenElement) await document.exitFullscreen()
                else if (full) maximize(false)
                else
                  try {
                    await frame.current?.requestFullscreen()
                  } catch {
                    maximize(true)
                  }
              }}
            >
              {full ? <Minimize size={16} /> : <Maximize size={16} />}
            </button>
          </div>
          <div className="surface" {...pinch}>
            {exclusive ? (
              <EngineBoundary>
                <Component
                  key={version}
                  theme={local}
                  lang={lang}
                  runState={hidden || paused ? 'paused' : 'active'}
                  timeScale={speed}
                  maxDpr={pixelRatio(limit, true)}
                  onTelemetry={report}
                  {...injected}
                />
              </EngineBoundary>
            ) : (
              <EngineSkeleton />
            )}
          </div>
          <div className="lab-base flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5">
              <MousePointer2 size={14} />
              {item.hint[lang]}
            </span>
            <span className="probe inline-flex items-center">
              <span>{stats?.metric}</span>
              <Activity size={15} />
              {paused ? t.paused : (stats?.fps ?? '–') + ' FPS'}
            </span>
          </div>
        </section>
        <Panel
          key={version}
          item={item}
          params={params}
          update={update}
          apply={apply}
          fire={() => {
            pause(false)
            fire((n) => n + 1)
          }}
        />
      </div>
      <Delivery item={item} jsx={jsx} theme={local} params={params} data={data} speed={speed} />
    </>
  )
}
export function LabModal({ item, close, ...settings }: LabProps & { close: () => void }) {
  const { lang, t } = useUI()
  return (
    <Overlay label={item.title[lang] + ' · ' + t.lab} close={close}>
      <Lab item={item} {...settings} />
    </Overlay>
  )
}
