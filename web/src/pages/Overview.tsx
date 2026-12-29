import type { UseQueryResult } from '@tanstack/react-query'
import { ArrowRightIcon, TrendingDownIcon, TrendingUpIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type { Cost, CostHistory, FairPay } from '../api.ts'
import { CostChart } from '../components/CostChart.tsx'
import { ErrorMessage } from '../components/ErrorMessage.tsx'
import { GapChart } from '../components/GapChart.tsx'
import { WaitChart } from '../components/WaitChart.tsx'
import { formatDate } from '../dates.ts'
import { formatShort } from '../money.ts'
import { countPeople } from '../numbers.ts'
import { useCost, useCostHistory, useFairPay, useNoRaise } from '../queries.ts'

const percent = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 1 })

export function Overview() {
  const history = useCostHistory()
  const cost = useCost()
  const fairPay = useFairPay()
  const noRaise = useNoRaise()
  const now = history.data?.months.at(-1)
  const yearAgo = history.data?.months.at(-13)
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>

      <dl className="grid grid-cols-2 overflow-hidden rounded-xl border lg:grid-cols-4 lg:divide-x [&>div]:max-lg:nth-[-n+2]:border-b [&>div]:max-lg:odd:border-r">
        <Kpi
          name="Yearly cost"
          failed={history.isError}
          value={now && history.data && formatShort(now.totalMinor, history.data.currency)}
        >
          {now && yearAgo && yearAgo.totalMinor > 0 && (
            <Change
              amount={now.totalMinor - yearAgo.totalMinor}
              text={percent.format(Math.abs(now.totalMinor / yearAgo.totalMinor - 1))}
            />
          )}
        </Kpi>
        <Kpi name="People" failed={history.isError} value={now?.people.toLocaleString('en')}>
          {now && yearAgo && (
            <Change
              amount={now.people - yearAgo.people}
              text={Math.abs(now.people - yearAgo.people).toLocaleString('en')}
            />
          )}
        </Kpi>
        <Kpi
          name="Outside fair pay"
          failed={fairPay.isError}
          value={fairPay.data?.flagged.length.toLocaleString('en')}
        >
          {fairPay.data && <BelowAbove flagged={fairPay.data.flagged} />}
        </Kpi>
        <Kpi
          name="Waiting for a raise"
          failed={noRaise.isError}
          value={noRaise.data?.people.length.toLocaleString('en')}
        >
          {noRaise.data && now && now.people > 0 && (
            <>{percent.format(noRaise.data.people.length / now.people)} of all people</>
          )}
        </Kpi>
      </dl>

      <div className="grid gap-4 lg:grid-cols-3">
        <Answer
          question="What do we pay in total?"
          to="/cost"
          query={history}
          className="lg:col-span-2"
          show={(data: CostHistory) => <CostChart history={data} />}
        />
        <Answer
          question="Where does it go?"
          to="/cost"
          query={cost}
          show={(data: Cost) => <CountryBars cost={data} />}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Answer
          question="Is our pay fair?"
          to="/fair-pay"
          query={fairPay}
          note={(data) => `${countPeople(data.notCompared)} not compared, group too small`}
          show={(data) => <GapChart data={data} />}
        />
        <Answer
          question="Who has waited too long for a raise?"
          to="/no-raise"
          query={noRaise}
          note={() => 'People by months since the last raise'}
          show={(data) => (
            <WaitChart waits={data.people.map((p) => p.monthsWaited)} from={data.months} />
          )}
        />
      </div>
    </div>
  )
}

type KpiProps = { name: string; value?: ReactNode; failed: boolean; children: ReactNode }

function Kpi({ name, value, failed, children }: KpiProps) {
  const waiting = failed ? (
    <span className="text-base font-normal text-muted-foreground">Not available</span>
  ) : (
    <Skeleton className="my-1 h-7 w-24" />
  )
  return (
    <div className="p-4">
      <dt className="text-sm text-muted-foreground">{name}</dt>
      <dd>
        <span className="block text-2xl font-semibold tracking-tight md:text-3xl">
          {value ?? waiting}
        </span>
        <span className="mt-1 flex min-h-5 flex-wrap items-center gap-x-3 text-sm">{children}</span>
      </dd>
    </div>
  )
}

/** More cost is not good or bad by itself, so the arrow has no warning colour. */
function Change({ amount, text }: { amount: number; text: string }) {
  if (amount === 0) return <>Same as a year ago</>
  const Icon = amount > 0 ? TrendingUpIcon : TrendingDownIcon
  return (
    <span className="flex items-center gap-1.5">
      <Icon className="size-4 text-primary" aria-label={amount > 0 ? 'Up' : 'Down'} />
      {text} in a year
    </span>
  )
}

function BelowAbove({ flagged }: { flagged: FairPay['flagged'] }) {
  const below = flagged.filter(({ gapPercent }) => gapPercent < 0).length
  return (
    <>
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-[2px] bg-chart-2" />
        {below} below
      </span>
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-[2px] bg-chart-3" />
        {flagged.length - below} above
      </span>
    </>
  )
}

type AnswerProps<Data> = {
  question: string
  to: string
  query: UseQueryResult<Data>
  show: (data: Data) => ReactNode
  note?: (data: Data) => string
  className?: string
}

/** One pay question with its picture. The title opens the full answer. */
function Answer<Data>({ question, to, query, show, note, className }: AnswerProps<Data>) {
  const { data, error } = query
  return (
    <section className={className}>
      <Card className="h-full gap-3">
        <CardHeader className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h2 className="font-semibold">
            <Link to={to} className="group flex items-center gap-1.5 hover:text-primary">
              {question}
              <ArrowRightIcon
                className="size-4 text-primary transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </h2>
          {data && note && <p className="text-xs text-muted-foreground">{note(data)}</p>}
        </CardHeader>
        <CardContent>
          <ErrorMessage error={error} />
          {!data && !error && <Skeleton className="h-44 w-full" />}
          {data && show(data)}
        </CardContent>
      </Card>
    </section>
  )
}

function CountryBars({ cost }: { cost: Cost }) {
  const largest = cost.byCountry[0]?.totalMinor ?? 0
  return (
    <>
      <ul className="space-y-2.5">
        {cost.byCountry.map(({ name, totalMinor }) => (
          <li key={name} className="text-sm">
            <span className="flex justify-between">
              <span>{name}</span>
              <span className="font-medium">{formatShort(totalMinor, cost.currency)}</span>
            </span>
            <span className="mt-1 block h-2 rounded-full bg-secondary" aria-hidden="true">
              <span
                className="block h-full rounded-full bg-chart-1"
                style={{ width: `${(totalMinor / largest) * 100}%` }}
              />
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted-foreground">Fixed rates from {formatDate(cost.asOf)}</p>
    </>
  )
}
