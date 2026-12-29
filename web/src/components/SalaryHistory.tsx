import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { Employee, HistoryItem } from '../api.ts'
import { formatDate } from '../dates.ts'
import { formatMoney } from '../money.ts'

type Props = {
  employee: Employee
  onCorrect: (entry: HistoryItem) => void
  onCancel: (entry: HistoryItem) => void
}

/** Every salary, newest first. Corrected values stay visible. */
export function SalaryHistory({ employee, onCorrect, onCancel }: Props) {
  const steps = employee.history.map((entry, index) => ({
    entry,
    before: employee.history[index - 1]?.amountMinor,
  }))
  return (
    <div className="overflow-hidden rounded-xl border">
      <Table className="min-w-[700px]">
        <TableHeader className="bg-muted">
          <TableRow>
            <TableHead className="pl-4">From</TableHead>
            <TableHead className="text-right">Salary per year</TableHead>
            <TableHead className="text-right">Change</TableHead>
            <TableHead className="pl-8">Reason</TableHead>
            <TableHead>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {steps.reverse().map(({ entry, before }) => {
            const date = formatDate(entry.effectiveOn)
            const unchanged = before === entry.amountMinor
            const cancelled = unchanged && entry.replaced.length > 0
            return (
              <TableRow key={entry.entryId}>
                <TableCell className="py-3 pl-4 align-top">
                  <StartDate entry={entry} employee={employee} />
                </TableCell>
                <TableCell className="py-3 text-right align-top font-medium">
                  {formatMoney(entry.amountMinor, entry.currency)}
                </TableCell>
                <TableCell className="py-3 text-right align-top">
                  {before !== undefined && !cancelled && changeInPercent(before, entry.amountMinor)}
                </TableCell>
                <TableCell className="py-3 pl-8 align-top whitespace-normal">
                  <span className="flex items-center gap-2">
                    <span>{entry.reason}</span>
                    {cancelled && <Badge variant="outline">Cancelled</Badge>}
                  </span>
                  {entry.lowerThanBefore && (
                    <span className="block font-medium text-destructive">
                      Lower than the salary before it. Please check.
                    </span>
                  )}
                  {entry.replaced.map((old) => (
                    <span key={old.id} className="block text-muted-foreground">
                      {`Before the correction: ${formatMoney(old.amountMinor, old.currency)} from ${formatDate(old.effectiveOn)} (${old.reason})`}
                    </span>
                  ))}
                </TableCell>
                <TableCell className="space-x-1 py-2 pr-3 text-right align-top">
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Correct ${date}`}
                    onClick={() => onCorrect(entry)}
                  >
                    Correct
                  </Button>
                  {before !== undefined && !unchanged && (
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Cancel raise of ${date}`}
                      onClick={() => onCancel(entry)}
                    >
                      Cancel raise
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}

const percent = new Intl.NumberFormat('en', {
  style: 'percent',
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
})
const changeInPercent = (before: number, after: number) => percent.format((after - before) / before)

function StartDate({ entry, employee }: { entry: HistoryItem; employee: Employee }) {
  const date = formatDate(entry.effectiveOn)
  if (employee.leftOn && entry.effectiveOn > employee.leftOn) {
    return (
      <>
        {date}
        <span className="block whitespace-normal text-muted-foreground">
          Does not start, because the last day is earlier.
        </span>
      </>
    )
  }
  if (entry.effectiveOn <= employee.today) return date
  return <Badge variant="secondary">Starts on {date}</Badge>
}
