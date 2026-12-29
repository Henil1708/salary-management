import { NumericFormat } from 'react-number-format'
import { Input } from '@/components/ui/input'
import { decimalsOf } from '../money.ts'
import { Field } from './Field.tsx'

/** The typed number without commas, such as "62500.5". */
export type TypedAmount = number | string

type Props = {
  label: string
  currency: string
  value: TypedAmount
  onChange: (value: TypedAmount) => void
}

export function MoneyInput({ label, currency, value, onChange }: Props) {
  const problem = value === '' ? '' : problemWith(Number(value), currency)
  return (
    <Field label={`${label} in ${currency}`} required problem={problem}>
      {(control) => (
        <NumericFormat
          {...control}
          customInput={Input}
          // The browser does not send the form while there is a problem.
          getInputRef={(input: HTMLInputElement | null) => input?.setCustomValidity(problem)}
          inputMode="decimal"
          autoComplete="off"
          allowNegative={false}
          decimalScale={2}
          allowedDecimalSeparators={['.']}
          thousandSeparator=","
          thousandsGroupStyle={currency === 'INR' ? 'lakh' : 'thousand'}
          valueIsNumericString
          value={String(value)}
          onValueChange={(typed) => onChange(typed.value)}
        />
      )}
    </Field>
  )
}

function problemWith(amount: number, currency: string): string {
  if (!(amount > 0)) return 'The salary must be more than 0.'
  if (decimalsOf(currency) === 0 && !Number.isInteger(amount)) return `${currency} has no decimals.`
  return ''
}
