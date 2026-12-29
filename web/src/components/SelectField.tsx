import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Field } from './Field.tsx'

type Props = {
  label: string
  /** Shown when nothing is chosen. */
  empty: string
  options: readonly (string | { value: string; label: string })[]
  value: string
  onChange: (value: string) => void
  required?: boolean
  disabled?: boolean
  description?: string
}

export function SelectField({ label, empty, options, value, onChange, ...props }: Props) {
  const { disabled = false, ...field } = props
  return (
    <Field label={label} {...field}>
      {(control) => (
        <NativeSelect
          {...control}
          className="w-full"
          disabled={disabled}
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
        >
          <NativeSelectOption value="">{empty}</NativeSelectOption>
          {options.map((option) => {
            const { value, label } =
              typeof option === 'string' ? { value: option, label: option } : option
            return (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            )
          })}
        </NativeSelect>
      )}
    </Field>
  )
}
