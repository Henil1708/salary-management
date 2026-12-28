import { NumberInput } from '@mantine/core'
import { decimalsOf } from '../money.ts'

/** Text while someone is still typing, such as "62500." */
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
    <NumberInput
      // The browser does not send the form while there is a problem.
      ref={(input) => input?.setCustomValidity(problem)}
      error={problem}
      label={`${label} in ${currency}`}
      required
      hideControls
      allowNegative={false}
      decimalScale={2}
      allowedDecimalSeparators={['.']}
      thousandSeparator=","
      thousandsGroupStyle={currency === 'INR' ? 'lakh' : 'thousand'}
      value={value}
      onChange={onChange}
    />
  )
}

function problemWith(amount: number, currency: string): string {
  if (!(amount > 0)) return 'The salary must be more than 0.'
  if (decimalsOf(currency) === 0 && !Number.isInteger(amount)) return `${currency} has no decimals.`
  return ''
}
