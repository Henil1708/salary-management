/** The strip goes from 60% below to 60% above the middle salary. */
const EDGE = 60
const position = (percent: number) =>
  `${(Math.max(-EDGE, Math.min(EDGE, percent)) / EDGE) * 50 + 50}%`

/** Shows how far a salary is from the middle one. The text next to it says the same. */
export function GapStrip({
  gapPercent,
  limitPercent,
}: {
  gapPercent: number
  limitPercent: number
}) {
  return (
    <span className="gap-strip" aria-hidden="true">
      <span
        className="gap-allowed"
        style={{ left: position(-limitPercent), right: position(-limitPercent) }}
      />
      <span className="gap-middle" />
      <span
        className={gapPercent < 0 ? 'gap-dot below' : 'gap-dot above'}
        style={{ left: position(gapPercent) }}
      />
    </span>
  )
}
