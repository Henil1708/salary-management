import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartTooltip } from '@/components/ui/chart'
import type { Employee } from '../api.ts'
import { formatDate, formatMonth } from '../dates.ts'
import { formatMoney, formatShort } from '../money.ts'

/** The salary of one person as steps, from joining until today or the last day. */
export function SalaryChart({ employee }: { employee: Employee }) {
  const { today, leftOn, history } = employee
  const end = leftOn && leftOn < today ? leftOn : today
  const steps = history.filter(({ effectiveOn }) => effectiveOn <= end)
  const last = steps.at(-1)
  // Someone who joined today has no line yet.
  if (!last || steps[0]?.effectiveOn === end) return null
  const points = [...steps, { ...last, effectiveOn: end }].map(({ effectiveOn, amountMinor }) => ({
    time: Date.parse(effectiveOn),
    amountMinor,
  }))
  const iso = (time: number) => new Date(time).toISOString().slice(0, 10)
  return (
    <ChartContainer
      config={{ amountMinor: { label: 'Salary', color: 'var(--chart-1)' } }}
      className="aspect-auto h-52 w-full"
      role="img"
      aria-label={`Salary over time: ${steps.map((step) => `${formatMoney(step.amountMinor, step.currency)} from ${formatDate(step.effectiveOn)}`).join(', ')}`}
    >
      <AreaChart
        accessibilityLayer={false}
        data={points}
        margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
      >
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="time"
          type="number"
          domain={['dataMin', 'dataMax']}
          tickFormatter={(time: number) => formatMonth(iso(time))}
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={48}
        />
        <YAxis
          width={88}
          tickCount={4}
          tickFormatter={(value: number) => formatShort(value, last.currency)}
          tickLine={false}
          axisLine={false}
        />
        <ChartTooltip
          content={({ active, payload }) => {
            const point = payload?.[0]?.payload as (typeof points)[number] | undefined
            if (!active || !point) return null
            return (
              <div className="rounded-lg border bg-popover px-3 py-2 text-sm shadow-md">
                <p className="text-muted-foreground">{formatDate(iso(point.time))}</p>
                <p className="font-semibold">{formatMoney(point.amountMinor, last.currency)}</p>
              </div>
            )
          }}
        />
        <Area
          dataKey="amountMinor"
          type="stepAfter"
          stroke="var(--chart-1)"
          strokeWidth={2}
          fill="var(--chart-1)"
          fillOpacity={0.12}
          isAnimationActive={false}
        />
      </AreaChart>
    </ChartContainer>
  )
}
