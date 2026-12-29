const format = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' })

/** 2027-04-01 becomes 1 Apr 2027. */
export const formatDate = (date: string) => format.format(new Date(date))

const month = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' })

/** 2027-04-01 becomes Apr 2027. */
export const formatMonth = (date: string) => month.format(new Date(date))
