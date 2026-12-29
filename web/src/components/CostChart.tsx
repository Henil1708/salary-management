import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartTooltip } from '@/components/ui/chart'
import type { CostHistory } from '../api.ts'
import { formatDate, formatMonth } from '../dates.ts'
import { formatShort, formatTotal } from '../money.ts'
import { countPeople } from '../numbers.ts'

/** The yearly cost of all salaries, month by month. */
export function CostChart({ history: { months, currency } }: { history: CostHistory }) {
  const first = months[0]
  const last = months.at(-1)
  if (!first || !last) return null
  return (
    <ChartContainer
      config={{ totalMinor: { label: 'Yearly cost', color: 'var(--chart-1)' } }}
      className="aspect-auto h-60 w-full lg:h-[17.5rem]"
      role="img"
      aria-label={`Yearly cost: ${formatShort(first.totalMinor, currency)} in ${formatMonth(first.date)}, ${formatShort(last.totalMinor, currency)} in ${formatMonth(last.date)}`}
    >
      <AreaChart
        accessibilityLayer={false}
        data={months}
        margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
      >
        <defs>
          <linearGradient id="cost-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.35} />
            <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.04} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="date"
          tickFormatter={formatMonth}
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={48}
        />
        <YAxis
          width={88}
          tickCount={4}
          tickFormatter={(value: number) => formatShort(value, currency)}
          tickLine={false}
          axisLine={false}
        />
        <ChartTooltip
          content={({ active, payload }) => {
            const point = payload?.[0]?.payload as CostHistory['months'][number] | undefined
            if (!active || !point) return null
            return (
              <div className="rounded-lg border bg-popover px-3 py-2 text-sm shadow-md">
                <p className="text-muted-foreground">{formatDate(point.date)}</p>
                <p className="font-semibold">{formatTotal(point.totalMinor, currency)}</p>
                <p>{countPeople(point.people)}</p>
              </div>
            )
          }}
        />
        <Area
          dataKey="totalMinor"
          type="monotone"
          stroke="var(--chart-1)"
          strokeWidth={2}
          fill="url(#cost-fill)"
          isAnimationActive={false}
        />
      </AreaChart>
    </ChartContainer>
  )
}
