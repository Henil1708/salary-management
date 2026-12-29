import type { ComponentProps } from 'react'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'

/** Cannot be pressed again while saving. */
export function SaveButton({
  saving,
  disabled,
  children,
  ...props
}: ComponentProps<typeof Button> & { saving: boolean }) {
  return (
    <Button type="submit" disabled={saving || disabled} aria-busy={saving} {...props}>
      {saving && <Spinner aria-hidden="true" />}
      {children}
    </Button>
  )
}
