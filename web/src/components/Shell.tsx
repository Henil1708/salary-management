import { Button, Center, Loader } from '@mantine/core'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { NavLink, Outlet, useNavigate } from 'react-router'
import { api } from '../api.ts'
import { useLists } from '../queries.ts'
import { ErrorMessage } from './ErrorMessage.tsx'

/** The menu around every page. It waits for the lists, which also shows if HR is logged in. */
export function Shell() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const lists = useLists()
  const logout = useMutation({
    mutationFn: api.logout,
    onSuccess: () => {
      queryClient.clear()
      navigate('/login')
    },
  })

  if (lists.isPending) {
    return (
      <Center h="100vh">
        <Loader aria-label="Loading" />
      </Center>
    )
  }
  if (lists.error) {
    return (
      <main className="page">
        <ErrorMessage error={lists.error} />
      </main>
    )
  }
  return (
    <>
      <header className="menu">
        <strong>ACME salaries</strong>
        <nav aria-label="Main menu">
          <NavLink to="/" end>
            Overview
          </NavLink>
          <NavLink to="/employees">Employees</NavLink>
          <NavLink to="/fair-pay">Fair pay</NavLink>
          <NavLink to="/cost">Total cost</NavLink>
          <NavLink to="/no-raise">No raise</NavLink>
        </nav>
        <Button
          variant="outline"
          color="white"
          size="xs"
          loading={logout.isPending}
          onClick={() => logout.mutate()}
        >
          Log out
        </Button>
      </header>
      <main className="page">
        <ErrorMessage error={logout.error} />
        <Outlet />
      </main>
    </>
  )
}
