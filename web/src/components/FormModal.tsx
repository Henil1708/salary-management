import { Button, Group, Modal, Stack } from '@mantine/core'
import type { ReactNode } from 'react'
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

/** A window with a form. The save button is off while saving, so a double click saves once. */
export function FormModal(props: Props) {
  const { title, submitLabel, error, saving, onSubmit, onClose, children } = props
  return (
    <Modal
      opened
      onClose={onClose}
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
            <Button variant="default" onClick={onClose}>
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
