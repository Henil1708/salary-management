import { Link } from 'react-router'
import type { FairPay } from '../api.ts'
import { formatGap } from '../numbers.ts'

/** With more people in one column, single blocks are too thin to click. */
const MAX_BLOCKS = 24

type Person = FairPay['flagged'][number]

/** Everyone outside the limit is one block, placed by the gap to the middle salary. */
export function GapChart({ data: { flagged, limitPercent, compared } }: { data: FairPay }) {
  const furthest = Math.max(0, ...flagged.map(({ gapPercent }) => Math.abs(gapPercent)))
  // Always wider than the limit. Gaps of more than 100% are drawn at the end.
  const edge = Math.max(limitPercent * 1.4, Math.min(furthest + 2, 100), 40)
  // Percent per column. A wide scale needs wider columns, or they are too thin to see.
  const step = Math.max(2, Math.round(edge / 23))
  const position = (percent: number) => `${((percent + edge) / (2 * edge)) * 100}%`

  const columns = Map.groupBy(flagged, ({ gapPercent }) => {
    // Columns start at the limit, so nobody is drawn inside it.
    const outside = Math.min(Math.abs(gapPercent), edge - step) - limitPercent
    const middle = limitPercent + Math.floor(outside / step) * step + step / 2
    return middle * Math.sign(gapPercent)
  })
  const highest = Math.max(1, ...[...columns.values()].map((people) => people.length))

  const within = (compared - flagged.length).toLocaleString('en')
  // With a low limit there is no space for text in the middle.
  const narrow = limitPercent / edge < 0.2

  return (
    <div>
      {narrow && (
        <p className="mb-2 text-center text-xs text-secondary-foreground">
          <span className="text-base font-semibold text-primary">{within}</span> within{' '}
          {limitPercent}%
        </p>
      )}
      <div className="relative h-36 border-b border-input">
        <div
          data-testid="fair-band"
          className="absolute inset-y-0 grid place-content-center border-x border-dashed border-chart-4 bg-secondary text-center"
          style={{ left: position(-limitPercent), right: position(-limitPercent) }}
        >
          {!narrow && (
            <>
              <span className="text-xl font-semibold text-primary">{within}</span>
              <span className="text-xs text-secondary-foreground">within {limitPercent}%</span>
            </>
          )}
        </div>
        {/* For the mouse only. The fair pay page has the same people in a list. */}
        <div aria-hidden="true">
          {[...columns].map(([middle, people]) => (
            <div
              key={middle}
              className="absolute bottom-0 flex flex-col-reverse gap-px px-px"
              style={{
                left: position(middle - step / 2),
                width: `${(step / (2 * edge)) * 100}%`,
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
        <span
          className={`absolute ${narrow ? '-translate-x-full' : '-translate-x-1/2'}`}
          style={{ left: position(-limitPercent) }}
        >
          −{limitPercent}%
        </span>
        {limitPercent / edge > 0.4 && (
          <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap">
            Middle salary
          </span>
        )}
        <span
          className={`absolute ${narrow ? '' : '-translate-x-1/2'}`}
          style={{ left: position(limitPercent) }}
        >
          +{limitPercent}%
        </span>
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
