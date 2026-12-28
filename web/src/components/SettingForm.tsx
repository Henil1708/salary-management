import { Button, Group, NumberInput, Stack } from '@mantine/core'
import { useState } from 'react'
import type { Settings } from '../api.ts'
import { useSaveSettings } from '../queries.ts'
import { ErrorMessage } from './ErrorMessage.tsx'

type Props = {
  setting: 'fairPayLimitPercent' | 'noRaiseMonths'
  label: string
  submitLabel: string
  max: number
  current: number
}

export function SettingForm({ setting, label, submitLabel, max, current }: Props) {
  const [value, setValue] = useState<number | string>(current)
  const [known, setKnown] = useState(current)
  if (current !== known) {
    // The setting was changed, here or somewhere else.
    setKnown(current)
    setValue(current)
  }
  const amount = Number(value)
  const fits = value !== '' && Number.isInteger(amount) && amount >= 1 && amount <= max
  const problem = fits ? '' : `Please type a whole number from 1 to ${max}.`
  const save = useSaveSettings()
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        const changes: Partial<Settings> = { [setting]: amount }
        save.mutate(changes)
      }}
    >
      <Stack gap="xs" align="flex-start">
        <Group align="flex-start">
          <NumberInput
            // The browser does not send the form while there is a problem.
            ref={(input) => input?.setCustomValidity(problem)}
            error={problem}
            label={label}
            required
            withAsterisk={false}
            min={1}
            max={max}
            clampBehavior="none"
            w="12rem"
            value={value}
            onChange={setValue}
          />
          <Button type="submit" variant="default" mt="1.6rem" loading={save.isPending}>
            {submitLabel}
          </Button>
        </Group>
        <ErrorMessage error={save.error} />
      </Stack>
    </form>
  )
}
