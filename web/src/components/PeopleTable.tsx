import { type ReactNode, useState } from 'react'
import { Link } from 'react-router'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { PaidPerson } from '../api.ts'
import { formatMoney } from '../money.ts'
import { useLists } from '../queries.ts'
import { Pages } from './Pages.tsx'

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
  // The list can become shorter after a new limit.
  const page = Math.min(wantedPage, Math.ceil(people.length / PAGE_SIZE))
  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-xl border">
        <Table className="min-w-[800px]">
          <TableHeader className="bg-muted">
            <TableRow>
              <TableHead className="pl-4">Name</TableHead>
              <TableHead className="text-right">Salary per year</TableHead>
              {columns.map(({ title, right }) => (
                <TableHead key={title} className={right ? 'text-right last:pr-4' : 'pl-8'}>
                  {title}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {people.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((person) => (
              <TableRow key={person.id}>
                <TableCell className="py-2.5 pl-4">
                  <Link
                    to={`/employees/${person.id}`}
                    className="font-medium text-primary hover:underline"
                  >
                    {person.name}
                  </Link>
                  <span className="block text-muted-foreground">
                    {person.level} {person.role},{' '}
                    {countries?.find(({ code }) => code === person.countryCode)?.name}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  {formatMoney(person.amountMinor, person.currency)}
                </TableCell>
                {columns.map(({ title, right, show }) => (
                  <TableCell key={title} className={right ? 'text-right last:pr-4' : 'pl-8'}>
                    {show(person)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Pages page={page} total={people.length} pageSize={PAGE_SIZE} onChange={setPage} />
    </div>
  )
}
