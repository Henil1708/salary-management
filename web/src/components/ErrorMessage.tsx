import { Alert } from '@mantine/core'

export function ErrorMessage({ error }: { error: Error | null }) {
  if (!error) return null
  return (
    <Alert color="red" role="alert">
      {error.message}
    </Alert>
  )
}
