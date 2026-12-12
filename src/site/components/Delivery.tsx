import { lazy, memo, Suspense, useState, useEffect } from 'react'
import { Code2, FileCode2, Terminal, Sparkles, PanelsTopLeft } from 'lucide-react'
import { useUI } from '../i18n'
import type { Entry, Theme } from '../../capsules/types'
import { prompt } from '../../capsules/integration'
import { CopyButton } from './Controls'
import { cli } from '../repository'
import { embedCode } from '../routes'
const CodeView = lazy(() => import('./CodeView'))
export const Delivery = memo(function Delivery({
  item,
  jsx,
  theme,
  preset,
}: {
  item: Entry
  jsx: string
  theme: Theme
  preset?: number
}) {
  const { t, lang } = useUI()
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
  const tabs = [
    { title: t.usage, Icon: Code2, filename: 'Usage.tsx', language: 'tsx', content: () => jsx },
    {
      title: t.source,
      Icon: FileCode2,
      filename: item.component + '.tsx',
      language: 'tsx',
      content: () => source,
    },
    {
      title: 'CLI & Registry',
      Icon: Terminal,
      filename: 'install.sh',
      language: 'bash',
      content: () => cli(item.id),
    },
    {
      title: t.prompt,
      Icon: Sparkles,
      filename: 'prompt.txt',
      language: 'text',
      content: () => prompt(item, lang, jsx) + '\n\n' + cli(item.id),
    },
    {
      title: t.embed,
      Icon: PanelsTopLeft,
      filename: 'embed.html',
      language: 'markup',
      content: () => embedCode(item, theme, lang, preset),
    },
  ]
  const { language, filename, content } = tabs[index]
  const code = content()
  return (
    <section className="delivery">
      <div className="tabs flex items-center">
        <div className="tab-options flex items-center">
          {tabs.map(({ title, Icon }, i) => (
            <button
              key={i}
              title={title}
              aria-label={title}
              aria-pressed={index === i}
              onClick={() => select(i)}
            >
              <Icon size={15} />
              <span>{title}</span>
            </button>
          ))}
        </div>
        <span className="dependency ml-auto">{item.engine === 'Three.js' ? 'three' : t.noDeps}</span>
        <CopyButton key={index} text={code} title={language === 'markup' ? t.copyEmbed : t.copy} />
      </div>
      <div className="content" key={index}>
        {!code ? (
          <p>{failed ? t.error : t.loading}</p>
        ) : language === 'text' ? (
          <pre className="wrap">{code}</pre>
        ) : (
          <Suspense fallback={<pre>{code}</pre>}>
            <CodeView dark={theme === 'dark'} code={code} filename={filename} language={language} />
          </Suspense>
        )}
      </div>
    </section>
  )
})
