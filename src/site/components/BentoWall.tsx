import { SearchX } from 'lucide-react'
import type { Entry } from '../../capsules/types'
import { useUI } from '../i18n'
import { Card } from './CapsuleCardFrame'
export function BentoWall({
  items,
  open,
  reset,
}: {
  items: Entry[]
  open: (item: Entry) => void
  reset: () => void
}) {
  const { t } = useUI()
  return items.length ? (
    <main data-complete={items.length >= 10} className="wrapper wall grid grid-flow-dense xl:grid-cols-4">
      {items.map((item) => (
        <Card key={item.id} item={item} open={open} />
      ))}
    </main>
  ) : (
    <main className="empty flex items-center flex-col gap-5">
      <SearchX size={30} />
      {t.empty}
      <button className="primary" onClick={reset}>
        {t.reset}
      </button>
    </main>
  )
}
