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
  const save = useSaveSettings()
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        const changes: Partial<Settings> = { [setting]: Number(value) }
        save.mutate(changes)
      }}
    >
      <Stack gap="xs" align="flex-start">
        <Group align="flex-end">
          <NumberInput
            label={label}
            required
            withAsterisk={false}
            min={1}
            max={max}
            allowDecimal={false}
            w="10rem"
            value={value}
            onChange={setValue}
          />
          <Button type="submit" variant="default" loading={save.isPending}>
            {submitLabel}
          </Button>
        </Group>
        <ErrorMessage error={save.error} />
      </Stack>
    </form>
  )
}
