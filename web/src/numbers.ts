export const countPeople = (count: number) =>
  count === 1 ? '1 person' : `${count.toLocaleString('en')} people`

export const countMonths = (count: number) => (count === 1 ? '1 month' : `${count} months`)

// Rounded up, so that 20.01% never looks like exactly 20%.
const gap = new Intl.NumberFormat('en', { maximumFractionDigits: 1, roundingMode: 'ceil' })

/** -40 becomes "40% below". */
export const formatGap = (percent: number) =>
  `${gap.format(Math.abs(percent))}% ${percent < 0 ? 'below' : 'above'}`
