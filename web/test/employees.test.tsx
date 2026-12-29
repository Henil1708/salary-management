import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { type Answer, LISTS, openApp } from './app.tsx'

const money = (text: string) => (_: string, node: Element | null) =>
  node?.children.length === 0 && node.textContent?.replace(/\s/g, ' ').includes(text) === true

const plain = (node: Element) => node.textContent?.replace(/\s/g, ' ')

/** Coming back to the browser tab makes the page ask the server again. */
const returnToWindow = () => act(() => window.dispatchEvent(new Event('visibilitychange')))

const start = {
  entryId: 1,
  kind: 'start',
  amountMinor: 300_000_000,
  currency: 'INR',
  effectiveOn: '2024-01-01',
  reason: 'Joined',
  countsAsRaise: false,
  lowerThanBefore: false,
  replaced: [],
}
const raise = {
  ...start,
  entryId: 2,
  kind: 'raise',
  amountMinor: 330_000_000,
  effectiveOn: '2025-01-01',
  reason: 'Yearly review',
  countsAsRaise: true,
}
const asha = {
  id: 7,
  name: 'Asha Rao',
  countryCode: 'IN',
  department: 'Engineering',
  role: 'Software Engineer',
  level: 'Mid',
  leftOn: null,
  joinedOn: '2024-01-01',
  today: '2026-06-15',
  currentSalary: raise,
  history: [start, raise],
}

const openAsha = (employee: object = {}, answers: Record<string, Answer> = {}) =>
  openApp('/employees/7', {
    'GET /api/lists': { body: LISTS },
    'GET /api/employees/7': { body: { ...asha, ...employee } },
    ...answers,
  })

const sent = (fetch: ReturnType<typeof openApp>['fetch'], url: string) =>
  JSON.parse(String(fetch.mock.calls.find((call) => call[0] === url && call[1]?.body)?.[1]?.body))

async function fillSalary(amount: string, date: string, reason: string) {
  const form = within(await screen.findByRole('dialog'))
  const amountField = form.getByLabelText(/^New salary/)
  await userEvent.clear(amountField)
  await userEvent.type(amountField, amount)
  const dateField = form.getByLabelText(/^From/)
  await userEvent.clear(dateField)
  await userEvent.type(dateField, date)
  await userEvent.type(form.getByLabelText(/^Reason/), reason)
  return form
}

test('the list takes its search, filters and page from the address', async () => {
  const { answers } = openApp('/employees?search=rao&country=IN&page=2', {
    'GET /api/lists': { body: LISTS },
    'GET /api/employees?search=rao&country=IN&page=2': {
      body: { total: 51, rows: [{ ...asha, amountMinor: 330_000_000, currency: 'INR' }] },
    },
  })

  const link = await screen.findByRole('link', { name: 'Asha Rao' })
  expect(link.getAttribute('href')).toBe('/employees/7')
  expect(screen.getByText(money('INR 33,00,000'))).toBeTruthy()
  expect(screen.getByText('51 people')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'next page' })).toBeTruthy()
  expect(screen.getByLabelText<HTMLInputElement>('Search by name').value).toBe('rao')

  // A new filter starts again at the first page.
  answers['GET /api/employees?search=rao&country=US'] = { body: { total: 0, rows: [] } }
  await userEvent.selectOptions(screen.getByLabelText('Country'), 'US')

  expect(await screen.findByText('Nobody matches this search.')).toBeTruthy()
})

test('a new employee is saved in the currency of the country', async () => {
  const { fetch } = openApp('/employees/new', {
    'GET /api/lists': { body: LISTS },
    'POST /api/employees': { status: 201, body: asha },
    'GET /api/employees/7': { body: asha },
  })

  await userEvent.type(await screen.findByLabelText(/^Name/), 'Asha Rao')
  await userEvent.selectOptions(screen.getByLabelText(/^Country/), 'IN')
  await userEvent.selectOptions(screen.getByLabelText(/^Department/), 'Engineering')
  await userEvent.selectOptions(screen.getByLabelText(/^Role/), 'Software Engineer')
  await userEvent.selectOptions(screen.getByLabelText(/^Level/), 'Mid')
  await userEvent.type(screen.getByLabelText('Salary per year in INR *'), '3000000')
  await userEvent.type(screen.getByLabelText(/^Joining date/), '2024-01-01')
  await userEvent.click(screen.getByRole('button', { name: 'Add employee' }))

  expect(await screen.findByRole('heading', { name: 'Asha Rao' })).toBeTruthy()
  expect(sent(fetch, '/api/employees')).toEqual({
    name: 'Asha Rao',
    countryCode: 'IN',
    department: 'Engineering',
    role: 'Software Engineer',
    level: 'Mid',
    amountMinor: 300_000_000,
    joinedOn: '2024-01-01',
  })
})

test('a corrected entry shows the new and the old values', async () => {
  const corrected = {
    ...raise,
    entryId: 3,
    amountMinor: 340_000_000,
    reason: 'Typing mistake',
    replaced: [{ ...raise, id: 2, kind: 'raise' }],
  }
  openAsha({ currentSalary: corrected, history: [start, corrected] })

  expect((await screen.findAllByText(money('INR 34,00,000'))).length).toBeGreaterThan(0)
  expect(
    screen.getByText(money('Before the correction: INR 33,00,000 from 1 Jan 2025')),
  ).toBeTruthy()
  expect(screen.getByText('Typing mistake')).toBeTruthy()
})

test('a planned raise shows when it starts, and is not the salary today', async () => {
  const planned = { ...raise, entryId: 3, amountMinor: 400_000_000, effectiveOn: '2027-04-01' }
  openAsha({ history: [start, raise, planned] })

  expect(await screen.findByText('Starts on 1 Apr 2027')).toBeTruthy()
  expect(screen.getByTestId('current-salary').textContent?.replace(/\s/g, ' ')).toContain(
    'INR 33,00,000',
  )
})

test('a refused raise shows the reason and keeps what HR typed', async () => {
  const message = 'The new salary must be higher than the salary before it.'
  const { fetch } = openAsha(
    {},
    {
      'POST /api/employees/7/raises': { status: 409, body: { error: message } },
    },
  )
  await userEvent.click(await screen.findByRole('button', { name: 'Record a raise' }))

  const form = await fillSalary('3200000', '2026-07-01', 'Yearly review')
  await userEvent.click(form.getByRole('button', { name: 'Save raise' }))

  expect(await form.findByText(message)).toBeTruthy()
  expect(form.getByLabelText<HTMLInputElement>(/^Reason/).value).toBe('Yearly review')
  expect(form.getByLabelText<HTMLInputElement>(/^From/).value).toBe('2026-07-01')
  expect(sent(fetch, '/api/employees/7/raises')).toEqual({
    amountMinor: 320_000_000,
    effectiveOn: '2026-07-01',
    reason: 'Yearly review',
  })
})

test('a double click sends one raise, and the window stays open while saving', async () => {
  const saving = Promise.withResolvers<void>()
  const { fetch } = openAsha(
    {},
    { 'POST /api/employees/7/raises': { status: 201, body: asha, after: saving.promise } },
  )
  await userEvent.click(await screen.findByRole('button', { name: 'Record a raise' }))

  const form = await fillSalary('3500000', '2026-07-01', 'Yearly review')
  const save = form.getByRole('button', { name: 'Save raise' })
  await userEvent.dblClick(save)
  fireEvent.submit(save.closest('form') as HTMLFormElement)
  await userEvent.keyboard('{Escape}')
  expect(screen.getByRole('dialog')).toBeTruthy()
  saving.resolve()

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(fetch.mock.calls.filter((call) => call[0].endsWith('/raises'))).toHaveLength(1)
})

test('a correction starts with the values of the entry', async () => {
  const { fetch } = openAsha(
    {},
    {
      'POST /api/salary-entries/2/correction': { status: 201, body: asha },
    },
  )
  await userEvent.click(await screen.findByRole('button', { name: 'Correct 1 Jan 2025' }))
  const form = within(await screen.findByRole('dialog'))
  expect(form.getByLabelText<HTMLInputElement>(/^From/).value).toBe('2025-01-01')

  await userEvent.type(form.getByLabelText(/^Reason/), 'Checked')
  await userEvent.click(form.getByRole('button', { name: 'Save correction' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(sent(fetch, '/api/salary-entries/2/correction')).toEqual({
    amountMinor: 330_000_000,
    effectiveOn: '2025-01-01',
    reason: 'Checked',
  })
})

test('cancelling a raise sets the amount back to the salary before it', async () => {
  const { fetch } = openAsha(
    {},
    {
      'POST /api/salary-entries/2/correction': { status: 201, body: asha },
    },
  )
  await userEvent.click(await screen.findByRole('button', { name: 'Cancel raise of 1 Jan 2025' }))
  const form = within(await screen.findByRole('dialog'))

  await userEvent.type(form.getByLabelText(/^Reason/), 'Wrong person')
  await userEvent.click(form.getByRole('button', { name: 'Cancel this raise' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(sent(fetch, '/api/salary-entries/2/correction')).toEqual({
    amountMinor: 300_000_000,
    effectiveOn: '2025-01-01',
    reason: 'Wrong person',
  })
})

test('a cancelled raise and a lower salary are marked', async () => {
  const cancelled = {
    ...raise,
    amountMinor: 300_000_000,
    countsAsRaise: false,
    replaced: [{ ...raise, id: 2, kind: 'raise' }],
  }
  const lower = {
    ...raise,
    entryId: 5,
    amountMinor: 290_000_000,
    effectiveOn: '2026-01-01',
    countsAsRaise: false,
    lowerThanBefore: true,
  }
  openAsha({ currentSalary: lower, history: [start, cancelled, lower] })

  expect(await screen.findByText('Cancelled')).toBeTruthy()
  expect(screen.getByText('Lower than the salary before it. Please check.')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Cancel raise of 1 Jan 2025' })).toBeNull()
})

test('the leaving date can be set and cleared', async () => {
  const { fetch } = openAsha(
    { leftOn: '2026-12-31' },
    {
      'PATCH /api/employees/7': { body: { ...asha, leftOn: null } },
    },
  )
  expect(await screen.findByText('Last day is 31 Dec 2026')).toBeTruthy()

  await userEvent.click(screen.getByRole('button', { name: 'Change leaving date' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Remove leaving date' }))

  await waitFor(() => expect(screen.queryByText('Last day is 31 Dec 2026')).toBeNull())
  expect(sent(fetch, '/api/employees/7')).toEqual({ leftOn: null })
})

test('changing the department asks for a role from that department', async () => {
  const { fetch } = openAsha({}, { 'PATCH /api/employees/7': { body: asha } })
  await userEvent.click(await screen.findByRole('button', { name: 'Edit details' }))
  const form = within(await screen.findByRole('dialog'))

  await userEvent.selectOptions(form.getByLabelText(/^Department/), 'Sales')
  expect(form.getByLabelText<HTMLSelectElement>(/^Role/).value).toBe('')
  await userEvent.selectOptions(form.getByLabelText(/^Role/), 'Sales Manager')
  await userEvent.click(form.getByRole('button', { name: 'Save details' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(sent(fetch, '/api/employees/7')).toEqual({
    name: 'Asha Rao',
    department: 'Sales',
    role: 'Sales Manager',
    level: 'Mid',
  })
})

test('an unknown employee shows the message from the server', async () => {
  openApp('/employees/99', {
    'GET /api/lists': { body: LISTS },
    'GET /api/employees/99': { status: 404, body: { error: 'This employee does not exist.' } },
  })

  expect(await screen.findByText('This employee does not exist.')).toBeTruthy()
})

const usd = (item: object, amount: number) => ({
  ...item,
  currency: 'USD',
  amountMinor: amount * 100,
})
const yen = { ...start, currency: 'JPY', amountMinor: 6_000_000 }

test.each([
  ['62500.50', 6_250_050],
  ['62500.05', 6_250_005],
  ['62500.', 6_250_000],
  ['1,234,567', 123_456_700],
])('%s typed as a salary is saved as typed', async (typed, amountMinor) => {
  const { fetch } = openAsha(
    { currentSalary: usd(start, 50_000), history: [usd(start, 50_000)] },
    { 'POST /api/employees/7/raises': { status: 201, body: asha } },
  )
  await userEvent.click(await screen.findByRole('button', { name: 'Record a raise' }))

  const form = await fillSalary(typed, '2026-07-01', 'Yearly review')
  await userEvent.click(form.getByRole('button', { name: 'Save raise' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(sent(fetch, '/api/employees/7/raises').amountMinor).toBe(amountMinor)
})

test.each([
  ['7000000.50', 'JPY has no decimals.'],
  ['0', 'The salary must be more than 0.'],
])('%s yen is refused in the form', async (typed, message) => {
  const { fetch } = openAsha({ currentSalary: yen, history: [yen] })
  await userEvent.click(await screen.findByRole('button', { name: 'Record a raise' }))

  const form = await fillSalary(typed, '2026-07-01', 'Yearly review')
  await userEvent.click(form.getByRole('button', { name: 'Save raise' }))

  expect(form.getByText(message)).toBeTruthy()
  expect(fetch.mock.calls.filter((call) => call[1]?.method === 'POST')).toHaveLength(0)
})

test('a slow old answer does not replace the salary that was just saved', async () => {
  const slow = Promise.withResolvers<void>()
  const newest = { ...raise, entryId: 3, amountMinor: 350_000_000, effectiveOn: '2026-06-01' }
  const { answers } = openAsha(
    {},
    {
      'GET /api/employees': {
        body: { total: 1, rows: [{ ...asha, amountMinor: 1, currency: 'INR' }] },
      },
      'POST /api/employees/7/raises': {
        status: 201,
        body: { ...asha, currentSalary: newest, history: [start, raise, newest] },
      },
    },
  )
  await screen.findByTestId('current-salary')
  answers['GET /api/employees/7'] = { body: asha, after: slow.promise }
  await userEvent.click(screen.getByRole('link', { name: 'Employees' }))
  await userEvent.click(await screen.findByRole('link', { name: 'Asha Rao' }))

  await userEvent.click(await screen.findByRole('button', { name: 'Record a raise' }))
  const form = await fillSalary('3500000', '2026-06-01', 'Yearly review')
  await userEvent.click(form.getByRole('button', { name: 'Save raise' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  slow.resolve()
  await new Promise((done) => setTimeout(done, 20))

  expect(plain(screen.getByTestId('current-salary'))).toContain('INR 35,00,000')
})

test('an open cancel form uses the newest salary before the raise', async () => {
  const { answers, fetch } = openAsha(
    {},
    { 'POST /api/salary-entries/2/correction': { status: 201, body: asha } },
  )
  await userEvent.click(await screen.findByRole('button', { name: 'Cancel raise of 1 Jan 2025' }))
  const form = within(await screen.findByRole('dialog'))
  const corrected = {
    ...start,
    entryId: 9,
    amountMinor: 310_000_000,
    replaced: [{ ...start, id: 1 }],
  }
  answers['GET /api/employees/7'] = { body: { ...asha, history: [corrected, raise] } }
  returnToWindow()
  expect(await form.findByText(money('INR 31,00,000'))).toBeTruthy()

  await userEvent.type(form.getByLabelText(/^Reason/), 'Wrong person')
  await userEvent.click(form.getByRole('button', { name: 'Cancel this raise' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(sent(fetch, '/api/salary-entries/2/correction').amountMinor).toBe(310_000_000)
})

test('a form for an entry that was changed somewhere else asks to open it again', async () => {
  const { answers } = openAsha()
  await userEvent.click(await screen.findByRole('button', { name: 'Correct 1 Jan 2025' }))
  const corrected = { ...raise, entryId: 9, replaced: [{ ...raise, id: 2 }] }
  answers['GET /api/employees/7'] = { body: { ...asha, history: [start, corrected] } }
  returnToWindow()

  expect(await screen.findByText(/changed somewhere else/)).toBeTruthy()
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('a failed refresh keeps the page and the open form', async () => {
  const { answers } = openAsha()
  await userEvent.click(await screen.findByRole('button', { name: 'Record a raise' }))
  answers['GET /api/employees/7'] = { status: 500, body: { error: 'Something went wrong.' } }
  returnToWindow()

  expect(await screen.findByText('Something went wrong.')).toBeTruthy()
  expect(screen.getByRole('dialog')).toBeTruthy()
})

test('a raise that did not change is not called cancelled', async () => {
  const same = { ...raise, entryId: 3, effectiveOn: '2026-01-01', countsAsRaise: false }
  openAsha({ history: [start, raise, same] })

  await screen.findByText('1 Jan 2026')
  expect(screen.queryByText('Cancelled')).toBeNull()
  expect(screen.getByText('+10%')).toBeTruthy()
})

test('a raise after the last day does not start', async () => {
  const planned = { ...raise, entryId: 3, amountMinor: 400_000_000, effectiveOn: '2027-04-01' }
  openAsha({ leftOn: '2027-01-31', history: [start, raise, planned] })

  expect(await screen.findByText('Does not start, because the last day is earlier.')).toBeTruthy()
  expect(screen.queryByText(/^Starts on/)).toBeNull()
})

test('for someone who left, the page says last salary', async () => {
  openAsha({ leftOn: '2026-01-31' })

  expect(plain(await screen.findByTestId('current-salary'))).toContain('Last salary')
})

test('the search box follows the address', async () => {
  const everyone = { body: { total: 2, rows: [] } }
  openApp('/employees', {
    'GET /api/lists': { body: LISTS },
    'GET /api/employees': everyone,
    'GET /api/employees?search=rao': { body: { total: 0, rows: [] } },
  })
  const box = await screen.findByLabelText<HTMLInputElement>('Search by name')
  await userEvent.type(box, 'rao')
  expect(await screen.findByText('Nobody matches this search.')).toBeTruthy()
  expect(box.value).toBe('rao')

  await userEvent.click(screen.getByRole('link', { name: 'Employees' }))

  await waitFor(() => expect(box.value).toBe(''))
})

test('a page after the last one says so', async () => {
  openApp('/employees?page=999', {
    'GET /api/lists': { body: LISTS },
    'GET /api/employees?page=999': { body: { total: 51, rows: [] } },
    'GET /api/employees': {
      body: { total: 51, rows: [{ ...asha, amountMinor: 1, currency: 'INR' }] },
    },
  })
  expect(await screen.findByText('This page is empty.')).toBeTruthy()

  await userEvent.click(screen.getByRole('button', { name: 'Go to the first page' }))

  expect(await screen.findByRole('link', { name: 'Asha Rao' })).toBeTruthy()
})

test('after a change, the list never shows the old salary', async () => {
  const rows = (amountMinor: number) => ({
    body: { total: 1, rows: [{ ...asha, amountMinor, currency: 'INR' }] },
  })
  const { answers } = openApp('/employees', {
    'GET /api/lists': { body: LISTS },
    'GET /api/employees': rows(330_000_000),
    'GET /api/employees/7': { body: asha },
    'POST /api/employees/7/raises': { status: 201, body: asha },
  })
  await userEvent.click(await screen.findByRole('link', { name: 'Asha Rao' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Record a raise' }))
  const form = await fillSalary('3500000', '2026-06-01', 'Yearly review')
  await userEvent.click(form.getByRole('button', { name: 'Save raise' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  const slow = Promise.withResolvers<void>()
  answers['GET /api/employees'] = { ...rows(350_000_000), after: slow.promise }

  await userEvent.click(screen.getByRole('link', { name: 'Employees' }))

  await screen.findByRole('heading', { name: 'Employees' })
  expect(screen.queryByText(money('INR 33,00,000'))).toBeNull()
  slow.resolve()
  expect(await screen.findByText(money('INR 35,00,000'))).toBeTruthy()
})

test('closing a window puts the focus back on its button', async () => {
  openAsha()
  const button = await screen.findByRole('button', { name: 'Record a raise' })
  await userEvent.click(button)
  const form = within(await screen.findByRole('dialog'))

  await userEvent.click(form.getAllByRole('button', { name: 'Close' })[1] as HTMLElement)

  await waitFor(() => expect(document.activeElement).toBe(button))
})

test('after the session ended, login brings HR back to the same page', async () => {
  const { answers } = openApp('/employees?search=rao', {
    'GET /api/lists': { status: 401, body: { error: 'Please log in.' } },
    'POST /api/login': { status: 204 },
    'GET /api/employees?search=rao': { body: { total: 0, rows: [] } },
  })
  await userEvent.type(await screen.findByLabelText('Password'), 'secret')
  answers['GET /api/lists'] = { body: LISTS }

  await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

  expect(await screen.findByLabelText<HTMLInputElement>('Search by name')).toHaveProperty(
    'value',
    'rao',
  )
})

test('after a raise, the pay answers never show the old list', async () => {
  const slow = Promise.withResolvers<void>()
  const waiting = { ...asha, amountMinor: 330_000_000, currency: 'INR', monthsWaited: 20 }
  const { answers } = openApp('/no-raise', {
    'GET /api/lists': { body: LISTS },
    'GET /api/insights/no-raise': {
      body: { months: 18, people: [{ ...waiting, waitingSince: '2025-01-01' }] },
    },
    'GET /api/employees/7': { body: asha },
    'POST /api/employees/7/raises': { status: 201, body: asha },
  })
  await userEvent.click(await screen.findByRole('link', { name: 'Asha Rao' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Record a raise' }))
  const form = await fillSalary('3500000', '2026-06-01', 'Yearly review')
  await userEvent.click(form.getByRole('button', { name: 'Save raise' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  answers['GET /api/insights/no-raise'] = { body: { months: 18, people: [] }, after: slow.promise }

  await userEvent.click(screen.getByRole('link', { name: 'No raise' }))
  expect(screen.queryByRole('link', { name: 'Asha Rao' })).toBeNull()
  slow.resolve()

  expect(await screen.findByText('Nobody has waited 18 months or more.')).toBeTruthy()
})

test('the salary chart stops today, and does not show a planned raise', async () => {
  const planned = { ...raise, entryId: 3, amountMinor: 400_000_000, effectiveOn: '2027-04-01' }
  openAsha({ history: [start, raise, planned] })

  const chart = await screen.findByRole('img', { name: /^Salary over time/ })
  expect(chart.getAttribute('aria-label')?.replace(/\s/g, ' ')).toBe(
    'Salary over time: INR 30,00,000 from 1 Jan 2024, INR 33,00,000 from 1 Jan 2025',
  )
})

test('a filter chosen right after typing keeps both', async () => {
  const none = { body: { total: 0, rows: [] } }
  const { fetch } = openApp('/employees', {
    'GET /api/lists': { body: LISTS },
    'GET /api/employees': none,
    'GET /api/employees?country=IN': none,
    'GET /api/employees?search=rao': none,
    'GET /api/employees?country=IN&search=rao': none,
  })
  await userEvent.type(await screen.findByLabelText('Search by name'), 'rao')
  await userEvent.selectOptions(screen.getByLabelText('Country'), 'IN')

  await waitFor(() =>
    expect(fetch.mock.calls.map(([url]) => url)).toContain('/api/employees?country=IN&search=rao'),
  )
  expect(screen.getByLabelText<HTMLSelectElement>('Country').value).toBe('IN')
})

test('two sends at the same moment save one raise', async () => {
  const { fetch } = openAsha(
    {},
    { 'POST /api/employees/7/raises': { status: 500, body: { error: 'Something went wrong.' } } },
  )
  await userEvent.click(await screen.findByRole('button', { name: 'Record a raise' }))
  await fillSalary('3500000', '2026-07-01', 'Yearly review')
  const form = screen.getByRole('dialog').querySelector('form') as HTMLFormElement
  const posts = () => fetch.mock.calls.filter((call) => call[1]?.method === 'POST').length

  fireEvent.submit(form)
  fireEvent.submit(form)
  expect(await screen.findByText('Something went wrong.')).toBeTruthy()
  expect(posts()).toBe(1)

  // After an error, HR can try again.
  fireEvent.submit(form)
  await waitFor(() => expect(posts()).toBe(2))
})

test('the salary chart of someone who left stops at the last day', async () => {
  openAsha({ leftOn: '2024-12-31' })

  const chart = await screen.findByRole('img', { name: /^Salary over time/ })
  expect(chart.getAttribute('aria-label')).not.toContain('1 Jan 2025')
})

test('someone who joined today has no empty chart', async () => {
  openAsha({ today: '2024-01-01', history: [start] })

  await screen.findByTestId('current-salary')
  expect(screen.queryByRole('img', { name: /^Salary over time/ })).toBeNull()
})
