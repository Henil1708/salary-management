import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, onTestFinished, test, vi } from 'vitest'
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
const months = Array.from({ length: 25 }, (_, index) => ({
  date: `${2024 + Math.floor((index + 11) / 12)}-${String(((index + 11) % 12) + 1).padStart(2, '0')}-28`,
  people: 12 + index,
  totalMinor: (600_000 + index * 12_500) * 100,
}))
const costHistory = { currency: 'USD', months }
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
  const dot = (await row('Meera Kulkarni')).querySelector<HTMLElement>('[data-testid="gap-dot"]')
  expect(Number.parseFloat(dot?.style.left ?? '')).toBeLessThan(50)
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

const overview: Record<string, Answer> = {
  ...lists,
  'GET /api/insights/fair-pay': { body: fairPay },
  'GET /api/insights/cost': { body: cost },
  'GET /api/insights/cost-history': { body: costHistory },
  'GET /api/insights/no-raise': { body: noRaise },
}
const kpi = async (name: string) => plain((await screen.findByText(name)).parentElement)

test('the overview shows the key numbers, and the change in one year', async () => {
  openApp('/', overview)
  await screen.findByText(/within 20%/)

  expect(await kpi('Yearly cost')).toBe('Yearly costUSD 900K20% in a year')
  expect(await kpi('People')).toBe('People3612 in a year')
  expect(await kpi('Outside fair pay')).toBe('Outside fair pay11 below0 above')
  expect(await kpi('Waiting for a raise')).toBe('Waiting for a raise12.8% of all people')
})

test('the overview says when the cost went down', async () => {
  const lower = months.map((month, index) => (index === 24 ? { ...month, totalMinor: 1 } : month))
  openApp('/', {
    ...overview,
    'GET /api/insights/cost-history': { body: { currency: 'USD', months: lower } },
  })

  expect(await screen.findByLabelText('Down')).toBeTruthy()
})

test('every picture on the overview opens the full answer', async () => {
  openApp('/', overview)
  await screen.findByText(/28 Dec 2026/)

  const target = (name: string) => screen.getByRole('link', { name }).getAttribute('href')
  expect(target('Is our pay fair?')).toBe('/fair-pay')
  expect(target('What do we pay in total?')).toBe('/cost')
  expect(target('Who has waited too long for a raise?')).toBe('/no-raise')
})

test('the pictures say the same in words, for people who cannot see them', async () => {
  openApp('/', overview)

  expect(
    await screen.findByRole('img', {
      name: /USD.600K in Dec 2024, USD.900K in Dec 2026/,
    }),
  ).toBeTruthy()
  expect(await screen.findByRole('img', { name: /30 to 32 months: 1 person/ })).toBeTruthy()
})

test('a block in the fair pay picture opens that person', async () => {
  openApp('/', overview)

  const block = await screen.findByTitle('Meera Kulkarni, 40% below')
  expect(block.getAttribute('href')).toBe('/employees/1')
  expect(screen.getByText('9,905')).toBeTruthy()
})

test('one answer that fails does not hide the others', async () => {
  openApp('/', {
    ...lists,
    'GET /api/insights/fair-pay': { status: 500, body: { error: 'Something went wrong.' } },
    'GET /api/insights/cost': { body: cost },
    'GET /api/insights/cost-history': { body: costHistory },
    'GET /api/insights/no-raise': { body: noRaise },
  })

  expect(await screen.findByText('Something went wrong.')).toBeTruthy()
  expect(await screen.findByText(/28 Dec 2026/)).toBeTruthy()
})

test('when the session ends during four calls, login still says so', async () => {
  const ended: Answer = { status: 401, body: { error: 'Please log in.' } }
  openApp('/', {
    ...lists,
    'GET /api/insights/fair-pay': ended,
    'GET /api/insights/cost': ended,
    'GET /api/insights/cost-history': ended,
    'GET /api/insights/no-raise': ended,
  })

  expect(await screen.findByText(/session has ended/)).toBeTruthy()
})

const patched = (fetch: ReturnType<typeof openApp>['fetch']) =>
  fetch.mock.calls.filter((call) => call[1]?.method === 'PATCH').map((call) => call[1]?.body)

test.each(['17.5', '500', '0', '-5', '1e1'])(
  'a limit of %s is refused, not changed',
  async (typed) => {
    const { fetch } = openApp('/fair-pay', {
      ...lists,
      'GET /api/insights/fair-pay': { body: fairPay },
    })
    const field = await screen.findByLabelText<HTMLInputElement>('Limit in percent')

    await userEvent.clear(field)
    await userEvent.type(field, typed)
    await userEvent.click(screen.getByRole('button', { name: 'Save limit' }))

    expect(screen.getByText('Please type a whole number from 1 to 100.')).toBeTruthy()
    expect(field.value).toBe(typed)
    expect(patched(fetch)).toEqual([])
  },
)

test('the months are saved as months', async () => {
  const { fetch } = openApp('/no-raise', {
    ...lists,
    'GET /api/insights/no-raise': { body: noRaise },
    'PATCH /api/settings': { body: {} },
  })
  const field = await screen.findByLabelText('Months without a raise')
  await userEvent.clear(field)
  await userEvent.type(field, '24')
  await userEvent.click(screen.getByRole('button', { name: 'Save months' }))

  await waitFor(() => expect(patched(fetch)).toEqual([JSON.stringify({ noRaiseMonths: 24 })]))
})

test('the field follows a limit that was changed somewhere else', async () => {
  const { answers } = openApp('/fair-pay', {
    ...lists,
    'GET /api/insights/fair-pay': { body: fairPay },
  })
  const field = await screen.findByLabelText<HTMLInputElement>('Limit in percent')
  answers['GET /api/insights/fair-pay'] = { body: { ...fairPay, limitPercent: 30 } }
  act(() => window.dispatchEvent(new Event('visibilitychange')))

  await waitFor(() => expect(field.value).toBe('30'))
})

test('a shorter list goes back to its last page', async () => {
  const people = (count: number) =>
    Array.from({ length: count }, (_, i) => ({ ...fairPay.flagged[0], id: i, name: `Person ${i}` }))
  const { answers } = openApp('/fair-pay', {
    ...lists,
    'GET /api/insights/fair-pay': { body: { ...fairPay, flagged: people(51) } },
    'PATCH /api/settings': { body: {} },
  })
  await row('Person 0')
  await userEvent.click(screen.getByRole('button', { name: 'next page' }))
  answers['GET /api/insights/fair-pay'] = { body: { ...fairPay, flagged: people(3) } }

  await userEvent.click(screen.getByRole('button', { name: 'Save limit' }))

  expect(await row('Person 2')).toBeTruthy()
})

test('departments have their own table, and bars compare with the largest', async () => {
  openApp('/cost', { ...lists, 'GET /api/insights/cost': { body: cost } })

  const departments = within(await screen.findByRole('table', { name: 'By department' }))
  expect(plain(departments.getByRole('row', { name: /Engineering/ }))).toMatch(/18.*USD 900,000/)
  const india = screen.getByRole('row', { name: /India/ })
  expect(india.querySelector<HTMLElement>('[data-testid="cost-bar"]')?.style.width).toBe('50%')
})

test('total cost says when nobody is paid', async () => {
  openApp('/cost', {
    ...lists,
    'GET /api/insights/cost': { body: { ...cost, totalMinor: 0, byCountry: [], byDepartment: [] } },
  })

  expect(await screen.findByText('Nobody is paid today.')).toBeTruthy()
  expect(screen.queryByRole('table')).toBeNull()
})

test('a currency that could not be saved shows why, and keeps the focus', async () => {
  const slow = Promise.withResolvers<void>()
  openApp('/cost', {
    ...lists,
    'GET /api/insights/cost': { body: cost },
    'PATCH /api/settings': {
      status: 500,
      body: { error: 'Something went wrong.' },
      after: slow.promise,
    },
  })
  const eur = await screen.findByRole<HTMLInputElement>('radio', { name: 'EUR' })

  await userEvent.click(eur)
  expect(eur.disabled).toBe(false)
  slow.resolve()

  expect(await screen.findByText('Something went wrong.')).toBeTruthy()
  expect(document.activeElement).toBe(eur)
})

test('a limit of one month is written as one month', async () => {
  openApp('/no-raise', {
    ...lists,
    'GET /api/insights/no-raise': { body: { months: 1, people: [] } },
  })

  expect(await screen.findByText('Nobody has waited 1 month or more.')).toBeTruthy()
})

test('the overview uses the limit from the settings', async () => {
  openApp('/', {
    ...overview,
    'GET /api/insights/fair-pay': { body: { ...fairPay, limitPercent: 35 } },
  })

  expect(await screen.findByText('within 35%')).toBeTruthy()
})

test('a failed refresh keeps the answer on the page', async () => {
  const { answers } = openApp('/fair-pay', {
    ...lists,
    'GET /api/insights/fair-pay': { body: fairPay },
  })
  await row('Meera Kulkarni')
  answers['GET /api/insights/fair-pay'] = { status: 500, body: { error: 'Something went wrong.' } }
  act(() => window.dispatchEvent(new Event('visibilitychange')))

  expect(await screen.findByText('Something went wrong.')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Meera Kulkarni' })).toBeTruthy()
})

const block = (name: string) =>
  document.querySelector<HTMLElement>(`a[title^="${name}"]`) as HTMLElement
const leftOf = (name: string) => Number.parseFloat(block(name).parentElement?.style.left ?? '')

test('the fair pay picture puts low pay left and high pay right, in two colours', async () => {
  const ravi = { ...meera, id: 2, name: 'Ravi Rao', medianMinor: 100, gapPercent: 25 }
  openApp('/fair-pay', {
    ...lists,
    'GET /api/insights/fair-pay': {
      body: { ...fairPay, flagged: [...fairPay.flagged, ravi] },
    },
  })
  await row('Ravi Rao')

  expect(leftOf('Meera Kulkarni')).toBeLessThan(50)
  expect(leftOf('Ravi Rao')).toBeGreaterThan(50)
  expect(block('Meera Kulkarni').className).toContain('bg-chart-2')
  expect(block('Ravi Rao').className).toContain('bg-chart-3')
})

test.each([1, 5, 20, 100])(
  'with a limit of %i, nobody is drawn inside it',
  async (limitPercent) => {
    const near = { ...meera, name: 'Near Limit', gapPercent: limitPercent + 0.1 }
    const far = { ...meera, id: 2, name: 'Far Away', gapPercent: 480 }
    openApp('/fair-pay', {
      ...lists,
      'GET /api/insights/fair-pay': { body: { ...fairPay, limitPercent, flagged: [near, far] } },
    })
    await row('Near Limit')

    const band = screen.getByTestId('fair-band')
    const bandEnd = 100 - Number.parseFloat(band.style.right)
    expect(leftOf('Near Limit')).toBeGreaterThanOrEqual(bandEnd - 0.001)
    expect(leftOf('Far Away')).toBeGreaterThanOrEqual(bandEnd - 0.001)
    expect(leftOf('Far Away')).toBeLessThan(100)
  },
)

test('the last bar holds everyone who waited longest', async () => {
  const people = [18, 38, 39, 70].map((monthsWaited, id) => ({ ...meera, id, monthsWaited }))
  openApp('/no-raise', {
    ...lists,
    'GET /api/insights/no-raise': { body: { months: 18, people } },
  })

  const chart = await screen.findByRole('img', { name: /18 to 20 months: 1 person/ })
  expect(chart.getAttribute('aria-label')).toContain('36 to 38 months: 1 person')
  expect(chart.getAttribute('aria-label')).toContain('39 months or more: 2 people')
})

test('a key number that failed says so', async () => {
  const failed = { status: 500, body: { error: 'Something went wrong.' } }
  openApp('/', {
    ...lists,
    'GET /api/insights/cost-history': failed,
    'GET /api/insights/cost': { body: cost },
    'GET /api/insights/fair-pay': { body: fairPay },
    'GET /api/insights/no-raise': { body: noRaise },
  })

  // The yearly cost and the number of people come from the same call.
  expect(await screen.findAllByText('Not available')).toHaveLength(2)
})

test('the keyboard shortcut of shadcn does not hide the menu', async () => {
  openApp('/no-raise', { ...lists, 'GET /api/insights/no-raise': { body: noRaise } })
  await row('Meera Kulkarni')

  await userEvent.keyboard('{Control>}b{/Control}')

  expect(document.querySelector('[data-slot="sidebar"]')?.getAttribute('data-state')).toBe(
    'expanded',
  )
})

test('on a phone, the menu closes after a choice', async () => {
  vi.stubGlobal('innerWidth', 390)
  onTestFinished(() => void vi.stubGlobal('innerWidth', 1024))
  openApp('/no-raise', {
    ...lists,
    'GET /api/insights/no-raise': { body: noRaise },
    'GET /api/insights/fair-pay': { body: fairPay },
  })
  await row('Meera Kulkarni')
  await userEvent.click(screen.getByRole('button', { name: 'Open the menu' }))

  await userEvent.click(await screen.findByRole('link', { name: 'Fair pay' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(await screen.findByRole('heading', { name: 'Fair pay' })).toBeTruthy()
})
