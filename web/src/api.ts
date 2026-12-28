export class ApiError extends Error {
  /** 0 means that the server did not answer. */
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export type Lists = {
  countries: { code: string; name: string; currency: string }[]
  rolesByDepartment: Record<string, string[]>
  levels: string[]
}

/** The only place that talks to the server. Every problem becomes an ApiError. */
async function call<T>(method: string, path: string, body?: object): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      ...(body && {
        body: JSON.stringify(body),
        headers: { 'content-type': 'application/json' },
      }),
    })
  } catch {
    throw notAvailable()
  }
  if (response.status === 204) return undefined as T

  // When the server is off, the proxy answers with a page that is not JSON.
  const answer = await response.json().catch(() => null)
  if (!answer) throw notAvailable()
  if (!response.ok) {
    if (typeof answer.error !== 'string') throw notAvailable()
    throw new ApiError(response.status, answer.error)
  }
  return answer
}

const notAvailable = () => new ApiError(0, 'The server is not available. Please try again later.')

export const api = {
  login: (password: string) => call<void>('POST', '/login', { password }),
  logout: () => call<void>('POST', '/logout'),
  lists: () => call<Lists>('GET', '/lists'),
}
