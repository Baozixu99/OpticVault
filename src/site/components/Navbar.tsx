import { useEffect, useRef } from 'react'
import {
  BookOpen,
  Pause,
  Play,
  Orbit,
  Layers3,
  Waves,
  Blend,
  Search,
  X,
  LayoutGrid,
  Activity,
  Languages,
} from 'lucide-react'
import { repository } from '../repository'
import { Github } from 'lucide-react'
import { useUI } from '../i18n'
import type { Category, Theme } from '../../capsules/types'
import { HeroStrip } from './HeroStrip'
import { ThemeSwitch } from './Controls'

const categories = {
  all: LayoutGrid,
  spatial: Orbit,
  physics: Activity,
  field: Waves,
  optics: Blend,
  transition: Layers3,
}
type Props = {
  category: Category | 'all'
  onCategory: (id: Category | 'all') => void
  query: string
  onQuery: (value: string) => void
  paused: boolean
  toggle: () => void
  language: () => void
  setTheme: (v: Theme) => void
  guide: () => void
  count: number
  first?: string
}
export function Navbar(p: Props) {
  const { lang, t, theme } = useUI()
  const ref = useRef<HTMLInputElement>(null)
  const PauseIcon = p.paused ? Play : Pause
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        !document.querySelector('dialog[open]') &&
        document.activeElement !== ref.current
      ) {
        e.preventDefault()
        ref.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])
  return (
    <>
      <header className="topbar">
        <div className="wrapper flex items-center">
          <a className="brand inline-flex items-center" href="./">
            <img src="./optic.svg" alt="" width="36" height="36" />
            OpticVault
          </a>
          <span className="version">v3.1</span>
          <HeroStrip count={p.count} id={p.first} paused={p.paused} />
          <div className="actions flex items-center ml-auto">
            <a
              className="repo-link"
              href={repository}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="OpticVault · GitHub"
              title="GitHub"
            >
              <Github size={19} />
            </a>
            <button onClick={p.guide} title={t.guide}>
              <BookOpen size={17} />
              <span>{t.guide}</span>
            </button>
            <button onClick={p.toggle} aria-pressed={p.paused} title={p.paused ? t.resume : t.pause}>
              <PauseIcon size={15} strokeWidth={2.4} fill="currentColor" />
              <span>{p.paused ? t.resume : t.pause}</span>
            </button>
            <i />
            <button onClick={p.language} title={t.lang} aria-label={t.lang}>
              <Languages size={17} />
              {lang === 'zh' ? 'EN' : '中文'}
            </button>
            <ThemeSwitch value={theme} onChange={p.setTheme} />
          </div>
        </div>
      </header>
      <div className="wrapper toolbar flex items-center justify-between gap-3">
        <nav aria-label={t.filter} className="flex items-center">
          {(Object.keys(categories) as (keyof typeof categories)[]).map((k) => {
            const Icon = categories[k]
            return (
              <button key={k} aria-pressed={p.category === k} onClick={() => p.onCategory(k)}>
                <Icon size={16} />
                {t[k]}
              </button>
            )
          })}
        </nav>
        <label className="search flex items-center gap-2">
          <Search size={16} />
          <input
            ref={ref}
            aria-label={t.search}
            placeholder={t.search}
            value={p.query}
            onChange={(e) => p.onQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') p.onQuery('')
            }}
          />
          {p.query ? (
            <button title={t.clear} onClick={() => p.onQuery('')}>
              <X size={16} />
            </button>
          ) : (
            <kbd>/</kbd>
          )}
        </label>
      </div>
    </>
  )
}
