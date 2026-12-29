import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { type Answer, LISTS, openApp } from './app.tsx'

const PLEASE_LOG_IN: Answer = { status: 401, body: { error: 'Please log in.' } }

async function logIn(password = 'secret') {
  await userEvent.type(await screen.findByLabelText('Password'), password)
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
}

test('a visitor logs in and then sees the menu', async () => {
  const { fetch, answers } = openApp('/', {
    'GET /api/lists': PLEASE_LOG_IN,
    'POST /api/login': { status: 204 },
  })
  await screen.findByLabelText('Password')
  expect(screen.queryByText(/session has ended/)).toBeNull()

  answers['GET /api/lists'] = { body: LISTS }
  await logIn()

  expect(await screen.findByRole('navigation')).toBeTruthy()
  expect(fetch).toHaveBeenCalledWith(
    '/api/login',
    expect.objectContaining({ method: 'POST', body: JSON.stringify({ password: 'secret' }) }),
  )
})

test('a wrong password shows the message from the server', async () => {
  openApp('/login', {
    'POST /api/login': { status: 401, body: { error: 'The password is not correct.' } },
  })

  await logIn('wrong')

  expect(await screen.findByText('The password is not correct.')).toBeTruthy()
})

test.each<[string, Answer]>([
  ['no answer', new TypeError('Failed to fetch')],
  ['an error page from the proxy', { status: 502, body: undefined }],
  ['an error without a message', { status: 500, body: { error: { code: 5 } } }],
])('%s shows that the server is not available', async (_name, answer) => {
  openApp('/', { 'GET /api/lists': answer })

  expect(
    await screen.findByText('The server is not available. Please try again later.'),
  ).toBeTruthy()
})

test('logging out goes back to login and forgets the data', async () => {
  const { answers, fetch } = openApp('/', {
    'GET /api/lists': { body: LISTS },
    'POST /api/logout': { status: 204 },
  })
  const button = await screen.findByRole('button', { name: 'Log out' })
  answers['GET /api/lists'] = PLEASE_LOG_IN

  await userEvent.click(button)

  expect(await screen.findByLabelText('Password')).toBeTruthy()
  expect(screen.queryByText(/session has ended/)).toBeNull()

  answers['POST /api/login'] = { status: 204 }
  answers['GET /api/lists'] = { body: LISTS }
  await logIn()
  await screen.findByRole('navigation')
  // Asked again, instead of using what it remembered from before.
  expect(fetch.mock.calls.filter(([url]) => url === '/api/lists').length).toBeGreaterThan(1)
})

test('a failed logout says why and stays on the page', async () => {
  const failed = { status: 500, body: { error: 'Could not log out.' } }
  openApp('/', { 'GET /api/lists': { body: LISTS }, 'POST /api/logout': failed })

  await userEvent.click(await screen.findByRole('button', { name: 'Log out' }))

  expect(await screen.findByText('Could not log out.')).toBeTruthy()
  expect(screen.getByRole('navigation')).toBeTruthy()
})

test('an address that looks like another website does not break the login', async () => {
  const { answers } = openApp('//evil.example/x', {
    'GET /api/lists': PLEASE_LOG_IN,
    'POST /api/login': { status: 204 },
  })
  await screen.findByLabelText('Password')
  answers['GET /api/lists'] = { body: LISTS }

  await logIn()

  expect(await screen.findByRole('navigation')).toBeTruthy()
})

test('when the session ends while saving, login says so', async () => {
  openApp('/', { 'GET /api/lists': { body: LISTS }, 'POST /api/logout': PLEASE_LOG_IN })

  await userEvent.click(await screen.findByRole('button', { name: 'Log out' }))

  await waitFor(() => expect(screen.getByText(/session has ended/)).toBeTruthy())
})
