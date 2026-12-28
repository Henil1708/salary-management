import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { vi } from 'vitest'
import { App } from '../src/App.tsx'

export type Answer = { status?: number; body?: unknown } | Error

export const LISTS = {
  countries: [
    { code: 'IN', name: 'India', currency: 'INR' },
    { code: 'US', name: 'United States', currency: 'USD' },
  ],
  rolesByDepartment: { Engineering: ['Software Engineer'], Sales: ['Sales Manager'] },
  levels: ['Junior', 'Mid', 'Senior', 'Lead'],
}

/** Opens the app at a page, with a pretend server. Change "answers" to change what it says. */
export function openApp(page: string, answers: Record<string, Answer>) {
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    const answer = answers[`${init?.method ?? 'GET'} ${url}`]
    if (!answer) throw new Error(`The test has no answer for ${init?.method ?? 'GET'} ${url}`)
    if (answer instanceof Error) throw answer
    const { status = 200, body } = answer
    return new Response(body === undefined ? null : JSON.stringify(body), { status })
  })
  vi.stubGlobal('fetch', fetch)
  render(
    <MemoryRouter initialEntries={[page]}>
      <App />
    </MemoryRouter>,
  )
  return { fetch, answers }
}
