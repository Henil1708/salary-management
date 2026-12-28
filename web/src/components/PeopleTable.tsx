import { Pagination, Stack, Table, Text } from '@mantine/core'
import { type ReactNode, useState } from 'react'
import { Link } from 'react-router'
import type { PaidPerson } from '../api.ts'
import { formatMoney } from '../money.ts'
import { useLists } from '../queries.ts'

const PAGE_SIZE = 50

type Column<Person> = { title: string; right?: boolean; show: (person: Person) => ReactNode }

/** People from one of the answers, with extra columns. Shows 50 at a time. */
export function PeopleTable<Person extends PaidPerson>({
  people,
  columns,
}: {
  people: Person[]
  columns: Column<Person>[]
}) {
  const [wantedPage, setPage] = useState(1)
  const countries = useLists().data?.countries
  const pages = Math.ceil(people.length / PAGE_SIZE)
  // The list can become shorter after a new limit.
  const page = Math.min(wantedPage, pages)
  return (
    <Stack>
      <Table.ScrollContainer minWidth={800}>
        <Table className="ledger">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Name</Table.Th>
              <Table.Th ta="right">Salary per year</Table.Th>
              {columns.map(({ title, right }) => (
                <Table.Th key={title} ta={right ? 'right' : 'left'}>
                  {title}
                </Table.Th>
              ))}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {people.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((person) => (
              <Table.Tr key={person.id}>
                <Table.Td>
                  <Link to={`/employees/${person.id}`}>{person.name}</Link>
                  <Text size="sm">
                    {person.level} {person.role},{' '}
                    {countries?.find(({ code }) => code === person.countryCode)?.name}
                  </Text>
                </Table.Td>
                <Table.Td ta="right">{formatMoney(person.amountMinor, person.currency)}</Table.Td>
                {columns.map(({ title, right, show }) => (
                  <Table.Td key={title} ta={right ? 'right' : 'left'}>
                    {show(person)}
                  </Table.Td>
                ))}
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
      <Pagination
        total={pages}
        value={page}
        onChange={setPage}
        hideWithOnePage
        getControlProps={(control) => ({ 'aria-label': `${control} page` })}
      />
    </Stack>
  )
}
