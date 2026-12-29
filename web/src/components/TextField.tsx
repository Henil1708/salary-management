import type { ComponentProps } from 'react'
import { Input } from '@/components/ui/input'
import { Field } from './Field.tsx'

type Props = Omit<ComponentProps<'input'>, 'onChange' | 'value'> & {
  label: string
  description?: string
  value: string
  onChange: (value: string) => void
}

export function TextField({ label, description, value, onChange, required, ...input }: Props) {
  return (
    <Field
      label={label}
      {...(required !== undefined && { required })}
      {...(description && { description })}
    >
      {(control) => (
        <Input
          {...input}
          {...control}
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
        />
      )}
    </Field>
  )
}
