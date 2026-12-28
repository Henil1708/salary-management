import {
  Button,
  Checkbox,
  Group,
  NativeSelect,
  Pagination,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { useDebouncedCallback } from '@mantine/hooks'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api } from '../api.ts'
import { ErrorMessage } from '../components/ErrorMessage.tsx'
import { formatDate } from '../dates.ts'
import { formatMoney } from '../money.ts'
import { useLists } from '../queries.ts'

const PAGE_SIZE = 50

/** The search, filters and page live in the address, so Back and shared links work. */
export function Employees() {
  const [params, setParams] = useSearchParams()
  const lists = useLists().data
  const countries = lists?.countries ?? []
  const query = params.toString()
  const { data, error, isPlaceholderData } = useQuery({
    queryKey: ['employees', query],
    queryFn: () => api.employees(query),
    placeholderData: keepPreviousData,
  })

  function change(name: string, value: string, options?: { replace: boolean }) {
    setParams((old) => {
      const next = new URLSearchParams(old)
      if (value) next.set(name, value)
      else next.delete(name)
      if (name !== 'page') next.delete('page')
      return next
    }, options)
  }
  const search = useDebouncedCallback((value: string) => {
    lastSearch.current = value
    change('search', value, { replace: true })
  }, 300)

  // Follow the address when something else changed it, such as Back. Do not disturb typing.
  const inAddress = params.get('search') ?? ''
  const [typed, setTyped] = useState(inAddress)
  const lastSearch = useRef(inAddress)
  useEffect(() => {
    if (inAddress === lastSearch.current) return
    lastSearch.current = inAddress
    setTyped(inAddress)
  }, [inAddress])

  const roles = Object.values(lists?.rolesByDepartment ?? {}).flat()
  const filters = [
    ['country', 'Country', countries.map(({ code, name }) => ({ value: code, label: name }))],
    ['department', 'Department', Object.keys(lists?.rolesByDepartment ?? {})],
    ['role', 'Role', roles],
    ['level', 'Level', lists?.levels ?? []],
  ] as const

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={1}>Employees</Title>
        <Button component={Link} to="/employees/new">
          Add employee
        </Button>
      </Group>

      <Group align="flex-end">
        <TextInput
          type="search"
          label="Search by name"
          value={typed}
          onChange={(event) => {
            setTyped(event.currentTarget.value)
            search(event.currentTarget.value)
          }}
        />
        {filters.map(([name, label, options]) => (
          <NativeSelect
            key={name}
            label={label}
            data={[{ value: '', label: 'All' }, ...options]}
            value={params.get(name) ?? ''}
            onChange={(event) => change(name, event.currentTarget.value)}
          />
        ))}
        <Checkbox
          label="Show people who left"
          pb={8}
          checked={params.get('showLeft') === 'true'}
          onChange={(event) => change('showLeft', event.currentTarget.checked ? 'true' : '')}
        />
      </Group>

      <ErrorMessage error={error} />
      {data && (
        <>
          <Text aria-live="polite">
            {data.total === 1 ? '1 person' : `${data.total.toLocaleString('en')} people`}
          </Text>
          {data.rows.length === 0 ? (
            <EmptyList total={data.total} toFirstPage={() => change('page', '')} />
          ) : (
            <Table.ScrollContainer minWidth={800}>
              <Table className="ledger" opacity={isPlaceholderData ? 0.6 : 1}>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Name</Table.Th>
                    <Table.Th>Role</Table.Th>
                    <Table.Th>Level</Table.Th>
                    <Table.Th>Department</Table.Th>
                    <Table.Th>Country</Table.Th>
                    <Table.Th ta="right">Salary per year</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {data.rows.map((row) => (
                    <Table.Tr key={row.id}>
                      <Table.Td>
                        <Link to={`/employees/${row.id}`}>{row.name}</Link>
                        {row.leftOn && <Text size="sm">Last day {formatDate(row.leftOn)}</Text>}
                      </Table.Td>
                      <Table.Td>{row.role}</Table.Td>
                      <Table.Td>{row.level}</Table.Td>
                      <Table.Td>{row.department}</Table.Td>
                      <Table.Td>
                        {countries.find(({ code }) => code === row.countryCode)?.name}
                      </Table.Td>
                      <Table.Td ta="right">
                        {row.amountMinor !== null && row.currency !== null
                          ? formatMoney(row.amountMinor, row.currency)
                          : 'Not started yet'}
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          )}
          <Pagination
            total={Math.ceil(data.total / PAGE_SIZE)}
            value={Number(params.get('page') ?? 1)}
            onChange={(page) => change('page', page === 1 ? '' : String(page))}
            hideWithOnePage
            getControlProps={(control) => ({ 'aria-label': `${control} page` })}
          />
        </>
      )}
    </Stack>
  )
}

function EmptyList({ total, toFirstPage }: { total: number; toFirstPage: () => void }) {
  if (total === 0) return <Text>Nobody matches this search.</Text>
  return (
    <Group>
      <Text>This page is empty.</Text>
      <Button variant="default" onClick={toFirstPage}>
        Go to the first page
      </Button>
    </Group>
  )
}
