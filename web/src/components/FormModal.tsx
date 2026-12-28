import { Button, Group, Modal, Stack } from '@mantine/core'
import { type ReactNode, useEffect, useState } from 'react'
import { ErrorMessage } from './ErrorMessage.tsx'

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

  const close = () => {
    if (!saving) onClose()
  }
  return (
    <Modal
      opened
      onClose={close}
      title={title}
      styles={{ title: { fontWeight: 650 } }}
      closeButtonProps={{ 'aria-label': 'Close' }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (!saving) onSubmit()
        }}
      >
        <Stack>
          {children}
          <ErrorMessage error={error} />
          <Group justify="flex-end">
            <Button variant="default" disabled={saving} onClick={close}>
              Close
            </Button>
            <Button type="submit" loading={saving}>
              {submitLabel}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  )
}
