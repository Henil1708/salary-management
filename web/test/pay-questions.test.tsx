import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { type Answer, LISTS, openApp } from './app.tsx'

const lists: Record<string, Answer> = { 'GET /api/lists': { body: LISTS } }
const plain = (node: Element | null | undefined) => node?.textContent?.replace(/\s/g, ' ') ?? ''

const meera = {
  id: 1,
  name: 'Meera Kulkarni',
  countryCode: 'IN',
  department: 'Engineering',
  role: 'Software Engineer',
  level: 'Mid',
  amountMinor: 180_000_000,
  currency: 'INR',
  waitingSince: '2024-06-01',
}
const fairPay = {
  limitPercent: 20,
  compared: 9_906,
  notCompared: 94,
  flagged: [{ ...meera, medianMinor: 300_000_000, gapPercent: -40 }],
}
const cost = {
  currency: 'USD',
  asOf: '2026-12-28',
  totalMinor: 900_000_00,
  byCountry: [
    { name: 'United States', people: 6, totalMinor: 600_000_00 },
    { name: 'India', people: 12, totalMinor: 300_000_00 },
  ],
  byDepartment: [{ name: 'Engineering', people: 18, totalMinor: 900_000_00 }],
}
const noRaise = { months: 18, people: [{ ...meera, monthsWaited: 30 }] }

const row = async (name: string) =>
  (await screen.findByRole('link', { name })).closest('tr') as HTMLTableRowElement

test('fair pay lists the person, the group and the gap, and who was not compared', async () => {
  openApp('/fair-pay', { ...lists, 'GET /api/insights/fair-pay': { body: fairPay } })

  const text = plain(await row('Meera Kulkarni'))
  expect(text).toContain('Mid Software Engineer, India')
  expect(text).toContain('INR 18,00,000')
  expect(text).toContain('INR 30,00,000')
  expect(text).toContain('40% below')
  expect(screen.getByText(/94 people were not compared/)).toBeTruthy()
})

test('a gap just over the limit is never shown as the limit itself', async () => {
  const flagged = [{ ...meera, medianMinor: 100, gapPercent: 20.01 }]
  openApp('/fair-pay', {
    ...lists,
    'GET /api/insights/fair-pay': { body: { ...fairPay, flagged } },
  })

  expect(plain(await row('Meera Kulkarni'))).toContain('20.1% above')
})

test('a new limit is saved and the list is loaded again', async () => {
  const { answers, fetch } = openApp('/fair-pay', {
    ...lists,
    'GET /api/insights/fair-pay': { body: fairPay },
    'PATCH /api/settings': { body: {} },
  })
  const field = await screen.findByLabelText('Limit in percent')
  answers['GET /api/insights/fair-pay'] = { body: { ...fairPay, limitPercent: 45, flagged: [] } }

  await userEvent.clear(field)
  await userEvent.type(field, '45')
  await userEvent.click(screen.getByRole('button', { name: 'Save limit' }))

  expect(await screen.findByText('Nobody is outside this limit.')).toBeTruthy()
  expect(fetch).toHaveBeenCalledWith(
    '/api/settings',
    expect.objectContaining({ body: JSON.stringify({ fairPayLimitPercent: 45 }) }),
  )
})

test('a long list is shown 50 people at a time', async () => {
  const flagged = Array.from({ length: 51 }, (_, i) => ({
    ...fairPay.flagged[0],
    id: i,
    name: `Person ${i}`,
  }))
  openApp('/fair-pay', {
    ...lists,
    'GET /api/insights/fair-pay': { body: { ...fairPay, flagged } },
  })
  await row('Person 49')
  expect(screen.queryByRole('link', { name: 'Person 50' })).toBeNull()

  await userEvent.click(screen.getByRole('button', { name: 'next page' }))

  expect(await row('Person 50')).toBeTruthy()
})

test('every total shows its currency, and the page shows the rate date', async () => {
  openApp('/cost', { ...lists, 'GET /api/insights/cost': { body: cost } })

  expect(await screen.findByText(/rates from 28 Dec 2026/)).toBeTruthy()
  expect(plain(document.body)).toContain('USD 900,000')
  const countries = within(screen.getByRole('table', { name: 'By country' }))
  expect(plain(countries.getByRole('row', { name: /United States/ }))).toMatch(
    /6.*USD 600,000.*66\.7%/,
  )
  expect(plain(countries.getByRole('row', { name: /India/ }))).toMatch(/12.*USD 300,000.*33\.3%/)
})

test('HR can switch the currency', async () => {
  const { answers } = openApp('/cost', {
    ...lists,
    'GET /api/insights/cost': { body: cost },
    'PATCH /api/settings': { body: {} },
  })
  await screen.findByRole('radio', { name: 'USD' })
  answers['GET /api/insights/cost'] = {
    body: { ...cost, currency: 'INR', totalMinor: 8_415_000_000 },
  }

  await userEvent.click(screen.getByRole('radio', { name: 'INR' }))

  expect(await screen.findByText((_, node) => plain(node) === 'INR 8,41,50,000')).toBeTruthy()
})

test('no raise shows how long each person waited', async () => {
  openApp('/no-raise', { ...lists, 'GET /api/insights/no-raise': { body: noRaise } })

  const text = plain(await row('Meera Kulkarni'))
  expect(text).toContain('30 months')
  expect(text).toContain('1 Jun 2024')
})

test('no raise says when nobody is waiting', async () => {
  openApp('/no-raise', {
    ...lists,
    'GET /api/insights/no-raise': { body: { months: 18, people: [] } },
  })

  expect(await screen.findByText('Nobody has waited 18 months or more.')).toBeTruthy()
})

test('a refused setting shows the reason', async () => {
  openApp('/no-raise', {
    ...lists,
    'GET /api/insights/no-raise': { body: noRaise },
    'PATCH /api/settings': { status: 400, body: { error: 'Too many months' } },
  })

  await userEvent.click(await screen.findByRole('button', { name: 'Save months' }))

  expect(await screen.findByText('Too many months')).toBeTruthy()
})

test('the overview answers the three questions and links to each page', async () => {
  openApp('/', {
    ...lists,
    'GET /api/insights/fair-pay': { body: fairPay },
    'GET /api/insights/cost': { body: cost },
    'GET /api/insights/no-raise': { body: noRaise },
  })

  const answer = async (name: string) =>
    plain((await screen.findByRole('link', { name })).closest('section'))
  await screen.findByText(/28 Dec 2026/)
  expect(await answer('Is our pay fair?')).toContain('1 person')
  expect(await answer('What do we pay in total?')).toContain('USD 900,000')
  expect(await answer('Who has waited too long for a raise?')).toContain('1 person')
  expect(screen.getByRole('link', { name: 'Is our pay fair?' }).getAttribute('href')).toBe(
    '/fair-pay',
  )
})

test('one answer that fails does not hide the others', async () => {
  openApp('/', {
    ...lists,
    'GET /api/insights/fair-pay': { status: 500, body: { error: 'Something went wrong.' } },
    'GET /api/insights/cost': { body: cost },
    'GET /api/insights/no-raise': { body: noRaise },
  })

  expect(await screen.findByText('Something went wrong.')).toBeTruthy()
  expect(await screen.findByText(/28 Dec 2026/)).toBeTruthy()
})

test('when the session ends during three calls, login still says so', async () => {
  const ended: Answer = { status: 401, body: { error: 'Please log in.' } }
  openApp('/', {
    ...lists,
    'GET /api/insights/fair-pay': ended,
    'GET /api/insights/cost': ended,
    'GET /api/insights/no-raise': ended,
  })

  expect(await screen.findByText(/session has ended/)).toBeTruthy()
})
