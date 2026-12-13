import { lazy, Suspense, useState, useLayoutEffect, useCallback, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import { repository } from './site/repository'
import { ArrowUp } from 'lucide-react'
import { Preferences, dictionary } from './site/i18n'
import { capsules } from './capsules'
import type { Entry, Lang, Theme, Category } from './capsules/types'
import { ViewportScheduler, useHidden } from './scheduler/ViewportScheduler'
import { Navbar } from './site/components/Navbar'
import { BentoWall } from './site/components/BentoWall'
import { LabModal } from './site/components/LabModal'
import { Guide } from './site/components/Guide'
import { Embed } from './site/components/Embed'
import { readRoute, syncLabRoute } from './site/routes'
import './site/style.css'

const initial = readRoute(capsules, new URLSearchParams(location.search))

function App() {
  const [lang, setLang] = useState<Lang>(initial.lang)
  const [theme, setTheme] = useState<Theme>(initial.theme)
  const ui = useMemo(() => ({ lang, theme }), [lang, theme])
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'
    document.title = 'OpticVault · ' + (initial.embed?.title[lang] ?? dictionary[lang].title)
  }, [theme, lang])
  return (
    <Preferences.Provider value={ui}>
      {initial.embed ? (
        <Embed item={initial.embed} hud={initial.hud} {...initial.settings} />
      ) : (
        <Gallery lang={lang} theme={theme} setLang={setLang} setTheme={setTheme} />
      )}
    </Preferences.Provider>
  )
}

function Gallery({
  lang,
  theme,
  setLang,
  setTheme,
}: {
  lang: Lang
  theme: Theme
  setLang: (lang: Lang) => void
  setTheme: (theme: Theme) => void
}) {
  const [paused, pause] = useState(false)
  const [category, filter] = useState<Category | 'all'>('all')
  const [query, search] = useState('')
  const [lab, setLab] = useState<({ item: Entry } & Partial<typeof initial.settings>) | undefined>(
    initial.lab ? { item: initial.lab, ...initial.settings } : undefined,
  )
  const open = useCallback((item: Entry) => setLab({ item }), [])
  const [guide, show] = useState(false)
  const count = capsules.length
  const hidden = useHidden()
  const t = dictionary[lang]
  const close = useCallback(() => {
    syncLabRoute()
    setLab(undefined)
    show(false)
  }, [])
  useLayoutEffect(() => {
    if (initial.lab) {
      const card = document.querySelector<HTMLElement>('.wall [data-id="' + initial.lab.id + '"]')
      card?.scrollIntoView({ block: 'center', behavior: 'instant' })
    }
  }, [])
  const items = capsules.filter((c) => {
    if (category !== 'all' && c.category !== category) return false
    const haystack = [
      c.id,
      c.engine,
      c.component,
      ...Object.values(c.title),
      ...Object.values(c.description),
      dictionary.zh[c.category],
      dictionary.en[c.category],
    ]
      .join(' ')
      .toLowerCase()
    return query
      .toLowerCase()
      .trim()
      .split(/\s+/)
      .every((word) => haystack.includes(word))
  })
  return (
    <>
      <Navbar
        {...{ count, theme, category, query, paused, setTheme }}
        first={items[0]?.id}
        onCategory={filter}
        onQuery={search}
        language={() => setLang(lang === 'zh' ? 'en' : 'zh')}
        toggle={() => pause(!paused)}
        guide={() => show(true)}
      />
      <ViewportScheduler paused={paused || hidden} covered={!!lab || guide}>
        <BentoWall
          items={items}
          open={open}
          reset={() => {
            search('')
            filter('all')
          }}
        />
      </ViewportScheduler>
      <footer className="wrapper flex items-center justify-between">
        <span>
          <a href={repository} target="_blank" rel="noopener noreferrer">
            OpticVault
          </a>{' '}
          &nbsp; / &nbsp; MIT &nbsp; · &nbsp; {t.offline}
        </span>
        <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          {t.back}
          <ArrowUp size={14} />
        </button>
      </footer>
      {lab && <LabModal {...lab} close={close} hidden={hidden} />}
      {guide && <Guide initial={items[0]?.id} close={close} />}
    </>
  )
}
const Showreel = lazy(() => import('./site/components/Showreel'))
createRoot(document.getElementById('root')!).render(
  new URLSearchParams(location.search).get('showreel') === '1' ? (
    <Suspense fallback={null}>
      <Showreel />
    </Suspense>
  ) : (
    <App />
  ),
)
