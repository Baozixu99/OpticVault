import { Terminal } from 'lucide-react'
import { useUI } from '../i18n'
import { CopyButton } from './Controls'
import { cli } from '../repository'
export function HeroStrip({ count, id, paused }: { count: number; id?: string; paused: boolean }) {
  const { t, theme } = useUI()
  return (
    <div className="status flex items-center">
      <span className={'live-dot ' + (paused ? 'idle' : '')} />
      <span aria-live="polite">{paused ? t.paused : count + ' ' + t.active}</span>
      <span className="optical">{t[theme]}</span>
      {id && (
        <CopyButton text={cli(id)} title={t.quick + ' · ' + id}>
          <Terminal size={15} />
          CLI
        </CopyButton>
      )}
    </div>
  )
}
