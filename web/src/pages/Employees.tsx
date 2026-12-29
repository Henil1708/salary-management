import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { PlusIcon, SearchIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { api } from '../api.ts'
import { ErrorMessage } from '../components/ErrorMessage.tsx'
import { Field } from '../components/Field.tsx'
import { PageTitle } from '../components/Page.tsx'
import { Pages } from '../components/Pages.tsx'
import { SelectField } from '../components/SelectField.tsx'
import { formatDate } from '../dates.ts'
import { formatMoney } from '../money.ts'
import { countPeople } from '../numbers.ts'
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
  // Waits until HR stops typing, so not every letter is a request.
  // The timer uses the newest address, so a filter chosen in between is kept.
  const newestChange = useRef(change)
  useEffect(() => {
    newestChange.current = change
  })
  const waiting = useRef<number>(undefined)
  useEffect(() => () => clearTimeout(waiting.current), [])
  function search(value: string) {
    clearTimeout(waiting.current)
    waiting.current = window.setTimeout(() => {
      lastSearch.current = value
      newestChange.current('search', value, { replace: true })
    }, 300)
  }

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
    <div className="space-y-4">
      <PageTitle title="Employees">
        <Button asChild>
          <Link to="/employees/new">
            <PlusIcon aria-hidden="true" />
            Add employee
          </Link>
        </Button>
      </PageTitle>

      <div className="grid grid-cols-2 items-end gap-3 md:grid-cols-4 xl:grid-cols-[1.6fr_1fr_1fr_1fr_1fr]">
        <Field label="Search by name" className="col-span-2 md:col-span-4 xl:col-span-1">
          {(control) => (
            <span className="relative">
              <SearchIcon
                className="absolute top-2 left-2.5 size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                {...control}
                type="search"
                className="pl-8"
                value={typed}
                onChange={(event) => {
                  setTyped(event.currentTarget.value)
                  search(event.currentTarget.value)
                }}
              />
            </span>
          )}
        </Field>
        {filters.map(([name, label, options]) => (
          <SelectField
            key={name}
            label={label}
            empty="All"
            options={options}
            value={params.get(name) ?? ''}
            onChange={(value) => change(name, value)}
          />
        ))}
      </div>

      <ErrorMessage error={error} />
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p aria-live="polite" className="font-medium">
          {data && countPeople(data.total)}
        </p>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={params.get('showLeft') === 'true'}
            onChange={(event) => change('showLeft', event.currentTarget.checked ? 'true' : '')}
          />
          Show people who left
        </label>
      </div>
      {data && (
        <>
          {data.rows.length === 0 ? (
            <EmptyList total={data.total} toFirstPage={() => change('page', '')} />
          ) : (
            <div
              className={`overflow-hidden rounded-xl border transition-opacity ${isPlaceholderData ? 'opacity-60' : ''}`}
            >
              <Table className="min-w-[800px]">
                <TableHeader className="bg-muted">
                  <TableRow>
                    <TableHead className="pl-4">Name</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Level</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Country</TableHead>
                    <TableHead className="pr-4 text-right">Salary per year</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.rows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="py-2.5 pl-4">
                        <Link
                          to={`/employees/${row.id}`}
                          className="font-medium text-primary hover:underline"
                        >
                          {row.name}
                        </Link>
                        {row.leftOn && (
                          <span className="block text-muted-foreground">
                            Last day {formatDate(row.leftOn)}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>{row.role}</TableCell>
                      <TableCell>{row.level}</TableCell>
                      <TableCell>{row.department}</TableCell>
                      <TableCell>
                        {countries.find(({ code }) => code === row.countryCode)?.name}
                      </TableCell>
                      <TableCell className="pr-4 text-right font-medium">
                        {row.amountMinor !== null && row.currency !== null
                          ? formatMoney(row.amountMinor, row.currency)
                          : 'Not started yet'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          {data.rows.length > 0 && (
            <Pages
              page={Number(params.get('page') ?? 1)}
              total={data.total}
              pageSize={PAGE_SIZE}
              onChange={(page) => change('page', page === 1 ? '' : String(page))}
            />
          )}
        </>
      )}
    </div>
  )
}

function EmptyList({ total, toFirstPage }: { total: number; toFirstPage: () => void }) {
  return (
    <div className="grid justify-items-center gap-3 rounded-xl border border-dashed p-12">
      {total === 0 ? (
        <p>Nobody matches this search.</p>
      ) : (
        <>
          <p>This page is empty.</p>
          <Button variant="outline" onClick={toFirstPage}>
            Go to the first page
          </Button>
        </>
      )}
    </div>
  )
}
