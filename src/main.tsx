import { useState, useEffect, useCallback, useMemo } from 'react'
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
import './site/style.css'

function App() {
  const [lang, setLang] = useState<Lang>('zh')
  const [theme, setTheme] = useState<Theme>('light')
  const [paused, pause] = useState(false)
  const [category, filter] = useState<Category | 'all'>('all')
  const [query, search] = useState('')
  const [lab, open] = useState<Entry>()
  const [guide, show] = useState(false)
  const count = capsules.length
  const hidden = useHidden()
  const ui = useMemo(() => ({ lang, theme }), [lang, theme])
  const t = dictionary[lang]
  const close = useCallback(() => {
    open(undefined)
    show(false)
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'
    document.title = 'OpticVault · ' + t.title
  }, [theme, lang, t])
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
    <Preferences.Provider value={ui}>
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
      {lab && <LabModal item={lab} close={close} hidden={hidden} />}
      {guide && <Guide initial={items[0]?.id} close={close} />}
    </Preferences.Provider>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
