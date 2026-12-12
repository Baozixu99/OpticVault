import { Highlight, themes } from 'prism-react-renderer'
export default function CodeView({
  dark,
  code,
  language,
}: {
  dark: boolean
  code: string
  language: string
}) {
  return (
    <Highlight theme={dark ? themes.vsDark : themes.github} code={code} language={language}>
      {({ tokens, getLineProps, getTokenProps, style }) => (
        <pre style={{ color: style.color }}>
          {tokens.map((line, i) => (
            <div key={i} {...getLineProps({ line })}>
              {line.map((token, j) => (
                <span key={j} {...getTokenProps({ token })} />
              ))}
            </div>
          ))}
        </pre>
      )}
    </Highlight>
  )
}
