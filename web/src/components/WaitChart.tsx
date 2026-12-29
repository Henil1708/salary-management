import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartTooltip } from '@/components/ui/chart'
import { countPeople } from '../numbers.ts'

const STEP = 3
const BARS = 8

/** How many people have waited how long. The last bar holds everyone who waited longer. */
export function WaitChart({ waits, from }: { waits: number[]; from: number }) {
  const bars = Array.from({ length: BARS }, (_, index) => {
    const start = from + index * STEP
    const isLast = index === BARS - 1
    return {
      label: isLast ? `${start}+` : String(start),
      months: isLast ? `${start} months or more` : `${start} to ${start + STEP - 1} months`,
      people: waits.filter((wait) => wait >= start && (isLast || wait < start + STEP)).length,
    }
  })
  return (
    <ChartContainer
      config={{ people: { label: 'People', color: 'var(--chart-1)' } }}
      className="aspect-auto h-44 w-full"
      role="img"
      aria-label={bars.map(({ months, people }) => `${months}: ${countPeople(people)}`).join(', ')}
    >
      <BarChart
        accessibilityLayer={false}
        data={bars}
        margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
        barCategoryGap={4}
      >
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis width={32} tickCount={4} allowDecimals={false} tickLine={false} axisLine={false} />
        <ChartTooltip
          cursor={{ fill: 'var(--muted)' }}
          content={({ active, payload }) => {
            const bar = payload?.[0]?.payload as (typeof bars)[number] | undefined
            if (!active || !bar) return null
            return (
              <div className="rounded-lg border bg-popover px-3 py-2 text-sm shadow-md">
                <p className="font-semibold">{countPeople(bar.people)}</p>
                <p className="text-muted-foreground">{bar.months}</p>
              </div>
            )
          }}
        />
        <Bar
          dataKey="people"
          fill="var(--chart-1)"
          radius={[4, 4, 0, 0]}
          isAnimationActive={false}
        />
      </BarChart>
    </ChartContainer>
  )
}
