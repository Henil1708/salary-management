import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ErrorMessage } from './ErrorMessage.tsx'
import { SaveButton } from './SaveButton.tsx'

type Props = {
  title: string
  submitLabel: string
  error: Error | null
  saving: boolean
  onSubmit: () => void
  onClose: () => void
  children: ReactNode
}

/** A window with a form. While saving, it cannot be sent again or closed. */
export function FormModal(props: Props) {
  const { title, submitLabel, error, saving, onSubmit, onClose, children } = props
  const [opener] = useState(() => document.activeElement)
  useEffect(() => () => (opener as HTMLElement | null)?.focus(), [opener])

  // "saving" arrives a moment later, so a second send at once needs its own stop.
  const sent = useRef(false)
  useEffect(() => {
    if (!saving || error) sent.current = false
  }, [saving, error])

  const close = () => {
    if (!saving) onClose()
  }
  return (
    <Dialog open onOpenChange={close}>
      <DialogContent
        aria-describedby={undefined}
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto"
      >
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (saving || sent.current) return
            sent.current = true
            onSubmit()
          }}
        >
          {children}
          <ErrorMessage error={error} />
          <div className="mt-2 flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={saving} onClick={close}>
              Close
            </Button>
            <SaveButton saving={saving}>{submitLabel}</SaveButton>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
