import { lazy, memo, Suspense, useState, useEffect } from 'react'
import { Code2, FileCode2, Terminal, Sparkles } from 'lucide-react'
import { useUI } from '../i18n'
import type { Entry } from '../../capsules/types'
import { prompt } from '../../capsules/integration'
import { CopyButton, cli } from './Controls'
const CodeView = lazy(() => import('./CodeView'))
const icons = [Code2, FileCode2, Terminal, Sparkles]
export const Delivery = memo(function Delivery({ item, jsx }: { item: Entry; jsx: string }) {
  const { t, lang, theme } = useUI()
  const [index, select] = useState(0)
  const [source, setSource] = useState('')
  const [failed, fail] = useState(false)
  useEffect(() => {
    if (index === 1 && !source)
      item
        .source()
        .then(setSource)
        .catch(() => fail(true))
  }, [item, index, source])
  const code = [jsx, source, cli(item.id), prompt(item, lang, jsx) + '\n\n' + cli(item.id)][index]
  return (
    <section className="delivery">
      <div className="tabs flex items-center">
        {[t.usage, t.source, 'CLI & Registry', t.prompt].map((tab, i) => {
          const Icon = icons[i]
          return (
            <button key={i} aria-pressed={index === i} onClick={() => select(i)}>
              <Icon size={15} />
              {tab}
            </button>
          )
        })}
        <span className="dependency ml-auto">{item.engine === 'Three.js' ? 'three' : t.noDeps}</span>
        <CopyButton text={code} />
      </div>
      <div className="content" key={index}>
        {!code ? (
          <p>{failed ? t.error : t.loading}</p>
        ) : index === 3 ? (
          <pre className="wrap">{code}</pre>
        ) : (
          <Suspense fallback={<pre>{code}</pre>}>
            <CodeView dark={theme === 'dark'} code={code} language={index === 2 ? 'bash' : 'tsx'} />
          </Suspense>
        )}
      </div>
    </section>
  )
})
