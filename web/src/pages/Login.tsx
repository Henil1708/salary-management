import { Alert, Button, PasswordInput, Stack, Text, Title } from '@mantine/core'
import { useMutation } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { api } from '../api.ts'
import { ErrorMessage } from '../components/ErrorMessage.tsx'

export type LoginState = { from?: string; sessionEnded?: boolean } | null

export function Login() {
  const [password, setPassword] = useState('')
  const navigate = useNavigate()
  const state = useLocation().state as LoginState
  const login = useMutation({
    mutationFn: api.login,
    // Do not keep the typed password in memory.
    gcTime: 0,
    onSuccess: () => navigate(state?.from ?? '/', { replace: true }),
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    login.mutate(password)
  }

  return (
    <main className="login">
      <form onSubmit={submit}>
        <Stack>
          <div>
            <Title order={1}>ACME salaries</Title>
            <Text>For the HR manager</Text>
          </div>
          {state?.sessionEnded && !login.error && (
            <Alert color="yellow">Your session has ended. Please log in again.</Alert>
          )}
          <ErrorMessage error={login.error} />
          <PasswordInput
            label="Password"
            autoComplete="current-password"
            autoFocus
            value={password}
            onChange={(event) => setPassword(event.currentTarget.value)}
          />
          <Button type="submit" loading={login.isPending} disabled={!password}>
            Log in
          </Button>
        </Stack>
      </form>
    </main>
  )
}
