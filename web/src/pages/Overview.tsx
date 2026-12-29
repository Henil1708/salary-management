import type { UseQueryResult } from '@tanstack/react-query'
import { ArrowRightIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import type { Cost, PaidPerson } from '../api.ts'
import { ErrorMessage } from '../components/ErrorMessage.tsx'
import { GapStrip } from '../components/GapStrip.tsx'
import { formatDate } from '../dates.ts'
import { formatMoney, formatTotal } from '../money.ts'
import { countMonths, countPeople, formatGap } from '../numbers.ts'
import { useCost, useFairPay, useLists, useNoRaise } from '../queries.ts'

const FIRST = 5

export function Overview() {
  const fairPay = useFairPay()
  const cost = useCost()
  const noRaise = useNoRaise()
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
      <div className="grid gap-4 lg:grid-cols-3">
        <Answer
          question="Is our pay fair?"
          to="/fair-pay"
          query={fairPay}
          headline={(data) => countPeople(data.flagged.length)}
          detail={(data) =>
            `paid more than ${data.limitPercent}% above or below the middle salary for the same role, level and country. ${countPeople(data.notCompared)} not compared, because their group is too small.`
          }
        />
        <Answer
          question="What do we pay in total?"
          to="/cost"
          query={cost}
          headline={(data) => formatTotal(data.totalMinor, data.currency)}
          detail={(data) =>
            `for all salaries in one year, converted with fixed rates from ${formatDate(data.asOf)}.`
          }
        />
        <Answer
          question="Who has waited too long for a raise?"
          to="/no-raise"
          query={noRaise}
          headline={(data) => countPeople(data.people.length)}
          detail={(data) => `without a raise for ${countMonths(data.months)} or more.`}
        />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {fairPay.data && fairPay.data.flagged.length > 0 && (
          <FirstPeople
            title="Largest pay gaps"
            description="Compared with the middle salary of their group"
            to="/fair-pay"
            all={fairPay.data.flagged}
            show={(person) => (
              <>
                <span className="hidden w-32 sm:block">
                  <GapStrip
                    gapPercent={person.gapPercent}
                    limitPercent={fairPay.data.limitPercent}
                  />
                </span>
                <span className="w-24 text-right font-medium">{formatGap(person.gapPercent)}</span>
              </>
            )}
          />
        )}
        {noRaise.data && noRaise.data.people.length > 0 && (
          <FirstPeople
            title="Longest without a raise"
            description="Their salary today, and how long they have waited"
            to="/no-raise"
            all={noRaise.data.people}
            show={(person) => (
              <>
                <span className="hidden text-muted-foreground sm:block">
                  {formatMoney(person.amountMinor, person.currency)}
                </span>
                <span className="w-24 text-right font-medium">
                  {countMonths(person.monthsWaited)}
                </span>
              </>
            )}
          />
        )}
      </div>
      {cost.data && cost.data.byCountry.length > 0 && <CostByCountry cost={cost.data} />}
    </div>
  )
}

type AnswerProps<Data> = {
  question: string
  to: string
  query: UseQueryResult<Data>
  headline: (data: Data) => ReactNode
  detail: (data: Data) => string
}

/** One card per pay question. The whole card opens the page with the full answer. */
function Answer<Data>({ question, to, query, headline, detail }: AnswerProps<Data>) {
  const { data, error } = query
  return (
    <section>
      <Card className="relative h-full transition-colors focus-within:border-ring hover:bg-muted">
        <CardHeader>
          <h2 className="text-sm font-medium">
            <Link to={to} className="outline-none after:absolute after:inset-0">
              {question}
            </Link>
          </h2>
          {data && <CardTitle className="text-3xl font-semibold">{headline(data)}</CardTitle>}
        </CardHeader>
        <CardContent className="text-muted-foreground">
          <ErrorMessage error={error} />
          {!data && !error && <Spinner aria-label="Loading" />}
          {data && detail(data)}
        </CardContent>
      </Card>
    </section>
  )
}

type FirstPeopleProps<Person> = {
  title: string
  description: string
  to: string
  all: Person[]
  show: (person: Person) => ReactNode
}

function FirstPeople<Person extends PaidPerson>(props: FirstPeopleProps<Person>) {
  const { title, description, to, all, show } = props
  const countries = useLists().data?.countries
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y">
          {all.slice(0, FIRST).map((person) => (
            <li key={person.id} className="flex items-center gap-4 py-2.5">
              <div className="min-w-0 flex-1">
                <Link
                  to={`/employees/${person.id}`}
                  className="font-medium text-primary hover:underline"
                >
                  {person.name}
                </Link>
                <p className="truncate text-sm text-muted-foreground">
                  {person.level} {person.role},{' '}
                  {countries?.find(({ code }) => code === person.countryCode)?.name}
                </p>
              </div>
              {show(person)}
            </li>
          ))}
        </ul>
      </CardContent>
      <CardFooter>
        <Link
          to={to}
          className="flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          See all {countPeople(all.length)}
          <ArrowRightIcon className="size-4" aria-hidden="true" />
        </Link>
      </CardFooter>
    </Card>
  )
}

function CostByCountry({ cost }: { cost: Cost }) {
  const largest = cost.byCountry[0]?.totalMinor ?? 0
  return (
    <Card>
      <CardHeader>
        <CardTitle>Cost by country</CardTitle>
        <CardDescription>All salaries for one year, in {cost.currency}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="space-y-3">
          {cost.byCountry.map(({ name, people, totalMinor }) => (
            <li
              key={name}
              className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 sm:grid-cols-[9rem_1fr_10rem]"
            >
              <span>{name}</span>
              <span
                className="order-last col-span-2 h-3 rounded-r-sm bg-primary sm:order-none sm:col-span-1"
                style={{ width: `${(totalMinor / largest) * 100}%` }}
                aria-hidden="true"
              />
              <span className="text-right">
                <span className="font-medium">{formatTotal(totalMinor, cost.currency)}</span>
                <span className="block text-xs text-muted-foreground">{countPeople(people)}</span>
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
