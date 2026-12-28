import { MantineProvider } from '@mantine/core'
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router'
import { ApiError } from './api.ts'
import { Shell } from './components/Shell.tsx'
import { AddEmployee } from './pages/AddEmployee.tsx'
import { EmployeePage } from './pages/Employee.tsx'
import { Employees } from './pages/Employees.tsx'
import { FairPay } from './pages/FairPay.tsx'
import { Login, type LoginState } from './pages/Login.tsx'
import { NoRaise } from './pages/NoRaise.tsx'
import { Overview } from './pages/Overview.tsx'
import { TotalCost } from './pages/TotalCost.tsx'
import { theme } from './theme.ts'

// Without this, tests would wait for every window to fade in and out.
const isTest = import.meta.env.MODE === 'test'

export function App() {
  const queryClient = useSessionAwareClient()
  return (
    <MantineProvider theme={theme} forceColorScheme="light" env={isTest ? 'test' : 'default'}>
      <QueryClientProvider client={queryClient}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<Shell />}>
            <Route index element={<Overview />} />
            <Route path="employees" element={<Employees />} />
            <Route path="employees/new" element={<AddEmployee />} />
            <Route path="employees/:id" element={<EmployeePage />} />
            <Route path="fair-pay" element={<FairPay />} />
            <Route path="cost" element={<TotalCost />} />
            <Route path="no-raise" element={<NoRaise />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </QueryClientProvider>
    </MantineProvider>
  )
}

/** Opens the login page when any call says that nobody is logged in. */
function useSessionAwareClient(): QueryClient {
  const navigate = useNavigate()
  const location = useLocation()
  // The client is created once, so it reads the newest page through this object.
  const [current] = useState({ navigate, location })
  Object.assign(current, { navigate, location })

  const [client] = useState(() => {
    const onError = (error: Error) => {
      const { navigate, location } = current
      if (!(error instanceof ApiError) || error.status !== 401) return
      if (location.pathname === '/login') return
      const state: LoginState = {
        // Two slashes at the start would mean another website.
        from: location.pathname.replace(/^\/+/, '/') + location.search,
        sessionEnded: client.getQueryData(['lists']) !== undefined,
      }
      client.clear()
      navigate('/login', { state, replace: true })
      // The page changes a moment later. A second call that fails now must not overwrite the message.
      current.location = { ...location, pathname: '/login' }
    }
    const client: QueryClient = new QueryClient({
      queryCache: new QueryCache({ onError }),
      mutationCache: new MutationCache({ onError }),
      defaultOptions: { queries: { retry: false } },
    })
    return client
  })
  return client
}
