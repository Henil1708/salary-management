import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { type Answer, LISTS, openApp } from './app.tsx'

const money = (text: string) => (_: string, node: Element | null) =>
  node?.children.length === 0 && node.textContent?.replace(/\s/g, ' ').includes(text) === true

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

test('a double click sends one raise', async () => {
  const { fetch } = openAsha({}, { 'POST /api/employees/7/raises': { status: 201, body: asha } })
  await userEvent.click(await screen.findByRole('button', { name: 'Record a raise' }))

  const form = await fillSalary('3500000', '2026-07-01', 'Yearly review')
  await userEvent.dblClick(form.getByRole('button', { name: 'Save raise' }))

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
