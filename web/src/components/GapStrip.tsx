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
    <span className="relative block h-5 w-56" aria-hidden="true">
      <span className="absolute inset-x-0 top-1/2 h-px bg-input" />
      <span
        className="absolute inset-y-1 rounded-sm bg-chart-5"
        style={{ left: position(-limitPercent), right: position(-limitPercent) }}
      />
      <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-foreground" />
      <span
        data-testid="gap-dot"
        className={`absolute top-1/2 size-3.5 -translate-1/2 rounded-full border-2 border-card ${gapPercent < 0 ? 'bg-chart-2' : 'bg-chart-3'}`}
        style={{ left: position(gapPercent) }}
      />
    </span>
  )
}
