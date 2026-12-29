import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'

type Props = { page: number; total: number; pageSize: number; onChange: (page: number) => void }

/** Moves through a long list. Hidden when everything fits on one page. */
export function Pages({ page, total, pageSize, onChange }: Props) {
  const last = Math.ceil(total / pageSize)
  if (last <= 1) return null
  const buttons = [
    { name: 'first page', to: 1, icon: ChevronsLeftIcon, off: page <= 1 },
    { name: 'previous page', to: page - 1, icon: ChevronLeftIcon, off: page <= 1 },
    { name: 'next page', to: page + 1, icon: ChevronRightIcon, off: page >= last },
    { name: 'last page', to: last, icon: ChevronsRightIcon, off: page >= last },
  ]
  return (
    <nav aria-label="Pages" className="flex items-center justify-end gap-1">
      <span className="mr-3 text-sm text-muted-foreground">
        Page {page} of {last}
      </span>
      {buttons.map(({ name, to, icon: Icon, off }) => (
        <Button
          key={name}
          variant="outline"
          size="icon"
          aria-label={name}
          disabled={off}
          onClick={() => onChange(to)}
        >
          <Icon aria-hidden="true" />
        </Button>
      ))}
    </nav>
  )
}
