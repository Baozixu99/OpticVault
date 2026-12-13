import { useState } from 'react'
import { ArrowUpRight, Terminal } from 'lucide-react'
import { useUI } from '../i18n'
import { CopyButton, Overlay } from './Controls'
import { cli } from '../repository'
import { capsules } from '../../capsules'
import { siteBase } from '../routes'
import { name, version } from '../../../packages/opticvault-mcp/package.json'

const filename = name + '-' + version + '.tgz'
const archive = new URL('mcp/' + filename, siteBase).href
const configurations = [
  { command: 'npx', args: ['--yes', '--package=' + archive, name], env: { PUBLIC_ORIGIN: siteBase } },
  { command: 'npx', args: ['--offline', '--yes', '--package=/absolute/path/to/' + filename, name] },
  { command: 'node', args: ['/absolute/path/to/OpticVault/scripts/mcp-server.mjs'] },
].map((opticvault) => JSON.stringify({ mcpServers: { opticvault } }, null, 2))

export function Guide({ initial, close }: { initial?: string; close: () => void }) {
  const { t, lang } = useUI()
  const [mode, setMode] = useState(0)
  const mcp = configurations[mode]
  const [id, set] = useState(initial ?? capsules[0]?.id)
  const entry = capsules.find((c) => c.id === id)
  return (
    <Overlay label={t.guide} close={close} small>
      <h2>{t.guide}</h2>
      <p>{t.intro}</p>
      {entry && (
        <>
          <label>
            {t.select}
            <select value={id} onChange={(e) => set(e.target.value)}>
              {capsules.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title[lang]}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-center gap-2">
            <Terminal size={16} />
            {t.install}
            <div className="ml-auto">
              <CopyButton text={cli(id)} />
            </div>
          </div>
          <pre>{cli(id) + '\n\n<div style={{ height: 420 }}>\n  <' + entry.component + ' />\n</div>'}</pre>
        </>
      )}
      <section className="mcp">
        <div className="flex items-center justify-between gap-2">
          <h3>MCP Server · stdio</h3>
          <CopyButton key={mode} text={mcp} title={t.mcpCopy} />
        </div>
        <div className="mcp-options" role="group" aria-label="MCP">
          {['npx', t.mcpOffline, t.mcpLocal].map((label, index) => (
            <button key={label} aria-pressed={index === mode} onClick={() => setMode(index)}>
              {label}
            </button>
          ))}
        </div>
        <p>{[t.mcpHosted, t.mcpDownload, t.mcpHelp][mode]}</p>
        <div className="links flex gap-5">
          <a download={filename} href={archive}>
            {filename}
          </a>
          <a href={archive + '.sha256'} download>
            SHA-256
          </a>
        </div>
        <pre>{mcp}</pre>
      </section>
      <h3>{t.ai}</h3>
      <div className="links flex gap-5">
        <a target="_blank" rel="noreferrer" href="./llms.txt">
          {t.catalog} <ArrowUpRight size={15} />
        </a>
        <a target="_blank" rel="noreferrer" href="./llms-full.txt">
          {t.manualFull} <ArrowUpRight size={15} />
        </a>
      </div>
    </Overlay>
  )
}
