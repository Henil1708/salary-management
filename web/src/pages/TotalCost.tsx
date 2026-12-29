import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { CostRow } from '../api.ts'
import { CostChart } from '../components/CostChart.tsx'
import { ErrorMessage } from '../components/ErrorMessage.tsx'
import { NoAnswerYet, PageTitle } from '../components/Page.tsx'
import { formatDate } from '../dates.ts'
import { formatTotal } from '../money.ts'
import { useCost, useCostHistory, useSaveSettings } from '../queries.ts'

export function TotalCost() {
  const { data, error } = useCost()
  const history = useCostHistory()
  const save = useSaveSettings()
  if (!data) return <NoAnswerYet error={error} />

  const { currency, totalMinor } = data
  return (
    <div className="space-y-4">
      <PageTitle title="Total cost">
        <CurrencySwitch
          value={save.isPending ? (save.variables.totalsCurrency ?? currency) : currency}
          onChange={(totalsCurrency) => {
            // Not disabled while saving, because that would lose the keyboard focus.
            if (!save.isPending) save.mutate({ totalsCurrency })
          }}
        />
      </PageTitle>
      <ErrorMessage error={error} />
      <ErrorMessage error={save.error} />
      <Card>
        <CardContent className="space-y-4">
          <div>
            <p className="text-sm text-muted-foreground">All salaries for one year</p>
            <p className="text-2xl sm:text-3xl font-semibold tracking-tight">
              {formatTotal(totalMinor, currency)}
            </p>
          </div>
          {history.data && <CostChart history={history.data} />}
          {history.isPending && <Skeleton className="h-60 w-full" />}
          <ErrorMessage error={history.error} />
          <p className="text-sm text-muted-foreground">
            Converted with fixed rates from {formatDate(data.asOf)}.
          </p>
        </CardContent>
      </Card>
      {data.byCountry.length === 0 ? (
        <p className="rounded-xl border border-dashed p-12 text-center">Nobody is paid today.</p>
      ) : (
        <div className="grid items-start gap-4 xl:grid-cols-2">
          <CostTable title="By country" rows={data.byCountry} {...{ totalMinor, currency }} />
          <CostTable title="By department" rows={data.byDepartment} {...{ totalMinor, currency }} />
        </div>
      )}
    </div>
  )
}

function CurrencySwitch({
  value,
  onChange,
}: {
  value: string
  onChange: (currency: string) => void
}) {
  return (
    <fieldset className="flex rounded-lg border bg-muted p-1">
      <legend className="sr-only">Currency</legend>
      {['USD', 'EUR', 'INR'].map((currency) => (
        <label
          key={currency}
          className="cursor-pointer rounded-md px-3 py-1 text-sm font-medium text-muted-foreground has-checked:bg-card has-checked:text-foreground has-checked:shadow-sm has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
        >
          <input
            type="radio"
            name="currency"
            className="sr-only"
            checked={currency === value}
            onChange={() => onChange(currency)}
          />
          {currency}
        </label>
      ))}
    </fieldset>
  )
}

type CostTableProps = { title: string; rows: CostRow[]; totalMinor: number; currency: string }

function CostTable({ title, rows, totalMinor: total, currency }: CostTableProps) {
  const largest = rows[0]?.totalMinor ?? 0
  return (
    <Card>
      <CardHeader>
        <h2 className="font-semibold">{title}</h2>
      </CardHeader>
      <CardContent>
        <Table aria-label={title}>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-0">Name</TableHead>
              <TableHead className="text-right">People</TableHead>
              <TableHead className="text-right">Cost per year</TableHead>
              <TableHead className="pr-0 text-right">Share</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(({ name, people, totalMinor }) => (
              <TableRow key={name}>
                <TableCell className="w-2/5 pl-0">
                  {name}
                  <span className="mt-1.5 block h-2 rounded-full bg-secondary" aria-hidden="true">
                    <span
                      data-testid="cost-bar"
                      className="block h-full rounded-full bg-chart-1"
                      style={{ width: `${(totalMinor / largest) * 100}%` }}
                    />
                  </span>
                </TableCell>
                <TableCell className="text-right">{people.toLocaleString('en')}</TableCell>
                <TableCell className="text-right font-medium">
                  {formatTotal(totalMinor, currency)}
                </TableCell>
                <TableCell className="pr-0 text-right">
                  {share.format(totalMinor / total)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

const share = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 1 })
