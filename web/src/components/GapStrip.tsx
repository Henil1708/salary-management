/** Shows how far a salary is from the middle one. The text next to it says the same. */
export function GapStrip({
  gapPercent,
  limitPercent,
}: {
  gapPercent: number
  limitPercent: number
}) {
  // The strip ends well outside the limit, so everyone on the list is outside the band.
  const edge = Math.max(60, limitPercent * 1.5)
  const position = (percent: number) =>
    `${(Math.max(-edge, Math.min(edge, percent)) / edge) * 50 + 50}%`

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
