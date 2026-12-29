import { useMutation } from '@tanstack/react-query'
import { BanknoteIcon, EyeIcon, EyeOffIcon } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { api } from '../api.ts'
import { ErrorMessage } from '../components/ErrorMessage.tsx'
import { Field } from '../components/Field.tsx'
import { SaveButton } from '../components/SaveButton.tsx'

export type LoginState = { from?: string; sessionEnded?: boolean } | null

export function Login() {
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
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
    <main className="grid min-h-svh place-items-center bg-sidebar p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground">
            <BanknoteIcon className="size-6" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-xl font-semibold">ACME salaries</h1>
            <p className="text-sm text-muted-foreground">For the HR manager</p>
          </div>
        </div>
        <Card>
          <CardContent>
            <form onSubmit={submit} className="grid gap-4">
              {state?.sessionEnded && !login.error && (
                <Alert>
                  <AlertDescription>Your session has ended. Please log in again.</AlertDescription>
                </Alert>
              )}
              <ErrorMessage error={login.error} />
              <Field label="Password">
                {(control) => (
                  <span className="relative">
                    <Input
                      {...control}
                      type={visible ? 'text' : 'password'}
                      autoComplete="current-password"
                      autoFocus
                      className="h-10 pr-10"
                      value={password}
                      onChange={(event) => setPassword(event.currentTarget.value)}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute top-1 right-1"
                      aria-label={visible ? 'Hide what I typed' : 'Show what I typed'}
                      onClick={() => setVisible(!visible)}
                    >
                      {visible ? <EyeOffIcon /> : <EyeIcon />}
                    </Button>
                  </span>
                )}
              </Field>
              <SaveButton className="h-10" saving={login.isPending} disabled={!password}>
                Log in
              </SaveButton>
            </form>
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
