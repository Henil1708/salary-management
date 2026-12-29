import { Link } from 'react-router'
import type { FairPay } from '../api.ts'
import { formatGap } from '../numbers.ts'

const STEP = 2
/** With more people in one column, single blocks are too thin to click. */
const MAX_BLOCKS = 24

type Person = FairPay['flagged'][number]

/** Everyone outside the limit is one block, placed by the gap to the middle salary. */
export function GapChart({ data: { flagged, limitPercent, compared } }: { data: FairPay }) {
  const furthest = Math.max(0, ...flagged.map(({ gapPercent }) => Math.abs(gapPercent)))
  const edge = Math.min(100, Math.max(limitPercent * 1.4, furthest + STEP, 40))
  const position = (percent: number) => `${((percent + edge) / (2 * edge)) * 100}%`

  const columns = Map.groupBy(flagged, ({ gapPercent }) => {
    const inside = Math.max(-edge + STEP, Math.min(edge - STEP, gapPercent))
    return (Math.floor(Math.abs(inside) / STEP) * STEP + STEP / 2) * Math.sign(inside)
  })
  const highest = Math.max(1, ...[...columns.values()].map((people) => people.length))

  return (
    <div>
      <div className="relative h-36 border-b border-input">
        <div
          className="absolute inset-y-0 grid place-content-center border-x border-dashed border-chart-4 bg-secondary px-1 text-center"
          style={{ left: position(-limitPercent), right: position(-limitPercent) }}
        >
          <span className="text-xl font-semibold text-primary">
            {(compared - flagged.length).toLocaleString('en')}
          </span>
          <span className="text-xs text-secondary-foreground">within {limitPercent}%</span>
        </div>
        {/* For the mouse only. The fair pay page has the same people in a list. */}
        <div aria-hidden="true">
          {[...columns].map(([middle, people]) => (
            <div
              key={middle}
              className="absolute bottom-0 flex flex-col-reverse gap-px px-px"
              style={{
                left: position(middle - STEP / 2),
                width: `${(STEP / (2 * edge)) * 100}%`,
                height: `${(people.length / Math.max(highest, 10)) * 100}%`,
              }}
            >
              {highest > MAX_BLOCKS ? (
                <span
                  className={`flex-1 ${colour(middle)}`}
                  title={`${people.length} people, about ${formatGap(middle)}`}
                />
              ) : (
                people.map((person) => <Block key={person.id} person={person} />)
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="relative mt-1.5 h-4 text-xs text-muted-foreground" aria-hidden="true">
        {[-limitPercent, 0, limitPercent].map((percent) => (
          <span
            key={percent}
            className="absolute -translate-x-1/2 whitespace-nowrap"
            style={{ left: position(percent) }}
          >
            {percent === 0 ? 'Middle salary' : `${percent > 0 ? '+' : '−'}${limitPercent}%`}
          </span>
        ))}
      </div>
    </div>
  )
}

const colour = (gapPercent: number) => (gapPercent < 0 ? 'bg-chart-2' : 'bg-chart-3')

function Block({ person }: { person: Person }) {
  return (
    <Link
      to={`/employees/${person.id}`}
      tabIndex={-1}
      title={`${person.name}, ${formatGap(person.gapPercent)}`}
      className={`flex-1 rounded-[2px] hover:opacity-60 ${colour(person.gapPercent)}`}
    />
  )
}
