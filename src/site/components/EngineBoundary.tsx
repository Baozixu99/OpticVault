import { Suspense, type ReactNode } from 'react'
import { useUI } from '../i18n'

export function EngineSkeleton() {
  const { t } = useUI()
  return (
    <div role="status" aria-label={t.loading} className="skeleton">
      <span />
      <i />
      <i />
    </div>
  )
}
export function EngineBoundary({ children }: { children: ReactNode }) {
  return <Suspense fallback={<EngineSkeleton />}>{children}</Suspense>
}
