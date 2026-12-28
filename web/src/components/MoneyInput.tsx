import { NumberInput } from '@mantine/core'
import { decimalsOf } from '../money.ts'

type Props = {
  label: string
  currency: string
  value: number | ''
  onChange: (value: number | '') => void
}

export function MoneyInput({ label, currency, value, onChange }: Props) {
  return (
    <NumberInput
      label={`${label} in ${currency}`}
      required
      hideControls
      min={1}
      allowNegative={false}
      decimalScale={decimalsOf(currency)}
      thousandSeparator=","
      thousandsGroupStyle={currency === 'INR' ? 'lakh' : 'thousand'}
      value={value}
      onChange={(next) => onChange(typeof next === 'number' ? next : '')}
    />
  )
}
