import { useState, type ReactNode, useRef, useEffect, useLayoutEffect } from 'react'
import { Check, Copy, Moon, Sun, X } from 'lucide-react'
import { useUI } from '../i18n'
import type { Theme } from '../../capsules/types'

export function ThemeSwitch({ value, onChange }: { value: Theme; onChange: (value: Theme) => void }) {
  const { t } = useUI()
  return (
    <div className="segment inline-flex" aria-label={t.theme} role="group">
      {(['light', 'dark'] as const).map((mode, i) => {
        const Icon = i ? Moon : Sun
        return (
          <button
            className="icon"
            key={mode}
            title={t[mode]}
            aria-label={t[mode]}
            aria-pressed={value === mode}
            onClick={() => onChange(mode)}
          >
            <Icon size={17} />
          </button>
        )
      })}
    </div>
  )
}
export function CopyButton({
  text,
  children,
  title,
}: {
  text: string
  children?: ReactNode
  title?: string
}) {
  const { t } = useUI()
  const [status, set] = useState<'copied' | 'manual'>()
  const timeout = useRef(0)
  useEffect(() => () => clearTimeout(timeout.current), [])
  return (
    <button
      disabled={!text}
      className="copy inline-flex items-center gap-2"
      title={title ?? t.copy}
      aria-label={title ?? t.copy}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          set('copied')
        } catch {
          const field = document.createElement('textarea')
          field.value = text
          ;(document.querySelector('dialog[open]') ?? document.body).appendChild(field)
          field.select()
          const ok = document.execCommand('copy')
          field.remove()
          if (!ok) window.prompt(t.manual, text)
          set(ok ? 'copied' : 'manual')
        }
        clearTimeout(timeout.current)
        timeout.current = window.setTimeout(() => set(undefined), 1600)
      }}
    >
      {status ? (
        <>
          <Check size={14} />
          {t[status]}
        </>
      ) : (
        (children ?? (
          <>
            <Copy size={14} />
            {t.copy}
          </>
        ))
      )}
    </button>
  )
}
export const cli = (id: string) =>
  'npx shadcn@latest add ' + new URL('./r/' + id + '.json', document.baseURI).href

export function Overlay({
  children,
  close,
  label,
  small = false,
}: {
  children: ReactNode
  close: () => void
  label: string
  small?: boolean
}) {
  const { t } = useUI()
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    const original = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialog.showModal()
    return () => {
      dialog.close()
      document.body.style.overflow = original
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={small ? 'guide' : 'lab'}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-body">
        <button type="button" className="icon close" title={t.close} aria-label={t.close} onClick={close}>
          <X size={19} />
        </button>
        {children}
      </div>
    </dialog>
  )
}
