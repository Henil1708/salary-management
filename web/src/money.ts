/** Always shows the currency code. Rupees are grouped the Indian way, in lakh. */
export function formatMoney(amountMinor: number, currency: string): string {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    currencyDisplay: 'code',
    trailingZeroDisplay: 'stripIfInteger',
  }).format(toMajor(amountMinor, currency))
}

/** 2 for dollars and cents, 0 for yen. */
export function decimalsOf(currency: string): number {
  const format = new Intl.NumberFormat('en', { style: 'currency', currency })
  return format.resolvedOptions().maximumFractionDigits ?? 2
}

/** The server counts in the smallest unit, such as cents. People type whole dollars. */
export const toMinor = (amount: number, currency: string) =>
  Math.round(amount * 10 ** decimalsOf(currency))

export const toMajor = (amountMinor: number, currency: string) =>
  amountMinor / 10 ** decimalsOf(currency)

/** For totals of millions, where cents do not help anyone. */
export const formatTotal = (amountMinor: number, currency: string) =>
  formatMoney(toMinor(Math.round(toMajor(amountMinor, currency)), currency), currency)

const CRORE = 10_000_000

/** Short, for charts: USD 580.1M or INR 5,412.3 Cr. The exact amount is one click or hover away. */
export function formatShort(amountMinor: number, currency: string): string {
  const amount = toMajor(amountMinor, currency)
  // The browser would write 5,412 crore as "5.4KCr".
  const inCrore = currency === 'INR' && amount >= CRORE
  const text = new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    currencyDisplay: 'code',
    notation: inCrore ? 'standard' : 'compact',
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  }).format(inCrore ? amount / CRORE : amount)
  return inCrore ? `${text}\u00a0Cr` : text
}
