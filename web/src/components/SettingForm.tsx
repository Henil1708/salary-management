import { useState } from 'react'
import { Input } from '@/components/ui/input'
import type { Settings } from '../api.ts'
import { useSaveSettings } from '../queries.ts'
import { ErrorMessage } from './ErrorMessage.tsx'
import { Field } from './Field.tsx'
import { SaveButton } from './SaveButton.tsx'

type Props = {
  setting: 'fairPayLimitPercent' | 'noRaiseMonths'
  label: string
  submitLabel: string
  max: number
  current: number
}

export function SettingForm({ setting, label, submitLabel, max, current }: Props) {
  const [value, setValue] = useState(String(current))
  const [known, setKnown] = useState(current)
  if (current !== known) {
    // The setting was changed, here or somewhere else.
    setKnown(current)
    setValue(String(current))
  }
  const amount = Number(value)
  const fits = /^\d+$/.test(value) && amount >= 1 && amount <= max
  const problem = fits ? '' : `Please type a whole number from 1 to ${max}.`
  const save = useSaveSettings()
  return (
    <form
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        const changes: Partial<Settings> = { [setting]: amount }
        save.mutate(changes)
      }}
    >
      <Field label={label} problem={problem}>
        {(control) => (
          <div className="flex gap-2">
            <Input
              {...control}
              // The browser does not send the form while there is a problem.
              ref={(input) => input?.setCustomValidity(problem)}
              inputMode="numeric"
              autoComplete="off"
              className="w-20"
              value={value}
              onChange={(event) => setValue(event.currentTarget.value)}
            />
            <SaveButton variant="outline" saving={save.isPending}>
              {submitLabel}
            </SaveButton>
          </div>
        )}
      </Field>
      <ErrorMessage error={save.error} />
    </form>
  )
}
