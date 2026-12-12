import { useMemo, type ReactNode } from 'react'
import { Prism, type PrismGrammar } from 'prism-react-renderer'
import './code-view.css'

// Prism's bundled grammars omit GLSL and shell commands. Keep these rules
// local to the lazy source viewer instead of extending global TSX syntax.
const shader =
  /#version\b|\bvoid\s+main\s*\(|\b(?:uniform|varying|attribute|[biu]?vec[234]|mat[234]|float)\s+\w+/
const glsl: PrismGrammar = {
  comment: /\/\/[^\n]*|\/\*[\s\S]*?\*\//,
  directive: /#\s*\w+/,
  keyword:
    /\b(?:attribute|break|case|const|continue|default|discard|do|else|flat|for|highp|if|in|inout|invariant|layout|lowp|mediump|out|precision|return|smooth|struct|switch|uniform|varying|while)\b/,
  type: /\b(?:void|bool|float|u?int|[biu]?vec[234]|mat[234](?:x[234])?|[iu]?sampler(?:2D|3D|Cube)(?:Array|Shadow)?)\b/,
  builtin: /\bgl_\w+/,
  boolean: /\b(?:true|false)\b/,
  number: /(?:\b\d+\.?\d*|\B\.\d+)(?:[eE][+-]?\d+)?[uUfF]?/,
  function: /\b[A-Za-z_]\w*(?=\s*\()/,
}
const shell: PrismGrammar = {
  function: /^\s*\w+/,
  string: /https?:\/\/\S+|"[^"]*"|'[^']*'/,
  keyword: /\b(?:add|install)\b/,
}

const colors: Record<string, string> = {
  'class-name': 'type',
  'known-class-name': 'type',
  'maybe-class-name': 'type',
  'attr-value': 'string',
  'attr-name': 'property',
  'template-punctuation': 'string',
  'function-variable': 'function',
  method: 'function',
  builtin: 'type',
  type: 'type',
  tag: 'tag',
  string: 'string',
  regex: 'string',
  keyword: 'keyword',
  comment: 'comment',
  boolean: 'boolean',
  number: 'number',
  function: 'function',
  directive: 'directive',
}

function highlight(code: string, language: string) {
  const grammar = language === 'bash' ? shell : Prism.languages[language]
  if (!grammar) return code
  const nodes: ReactNode[] = []
  // Merge unstyled runs (whitespace, operators, punctuation) and let React
  // escape all text, including HTML in user-provided examples.
  let plain = ''
  function walk(token: Prism.TokenStream, style = '', inShader = false) {
    if (typeof token === 'string') {
      if (!style) plain += token
      else {
        if (plain) nodes.push(plain)
        plain = ''
        nodes.push(
          <span key={nodes.length} className={'token ' + (inShader ? 'glsl ' : '') + style}>
            {token}
          </span>,
        )
      }
    } else if (Array.isArray(token)) {
      for (const part of token) walk(part, style, inShader)
    } else if (token.type === 'string' && typeof token.content === 'string' && shader.test(token.content)) {
      // Prism already separates template strings from JS interpolations.
      walk(Prism.tokenize(token.content, glsl), '', true)
    } else {
      walk(token.content, colors[token.type] ?? style, inShader)
    }
  }
  walk(Prism.tokenize(code, grammar))
  if (plain) nodes.push(plain)
  return nodes
}

export default function CodeView({
  dark,
  code,
  language,
  filename,
}: {
  dark: boolean
  code: string
  language: string
  filename: string
}) {
  const { body, bytes, lines } = useMemo(
    () => ({
      body: highlight(code, language),
      bytes: new TextEncoder().encode(code).length,
      lines: code
        .split('\n')
        .map((_, i) => i + 1)
        .join('\n'),
    }),
    [code, language],
  )
  const size = bytes < 1024 ? bytes + ' B' : (bytes / 1024).toFixed(1) + ' KiB'
  return (
    <div className="code-view" data-theme={dark ? 'dark' : 'light'}>
      <div
        className="code-status"
        role="group"
        aria-label={filename + ' · ' + size}
        data-filename={filename}
        data-bytes={bytes}
        data-size={size}
        title={filename}
      />
      <pre data-lines={lines} tabIndex={0} aria-label={filename}>
        <code className={'language-' + language}>{body}</code>
      </pre>
    </div>
  )
}
