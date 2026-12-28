import { Badge, Button, Group, Table, Text } from '@mantine/core'
import type { Employee, HistoryItem } from '../api.ts'
import { formatDate } from '../dates.ts'
import { formatMoney } from '../money.ts'

type Props = {
  employee: Employee
  onCorrect: (entry: HistoryItem) => void
  onCancel: (entry: HistoryItem, amountBefore: number) => void
}

/** Every salary, newest first. Corrected values stay visible. */
export function SalaryHistory({ employee, onCorrect, onCancel }: Props) {
  const steps = employee.history.map((entry, index) => ({
    entry,
    before: employee.history[index - 1]?.amountMinor,
  }))
  return (
    <Table.ScrollContainer minWidth={700}>
      <Table className="ledger">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>From</Table.Th>
            <Table.Th ta="right">Salary per year</Table.Th>
            <Table.Th ta="right">Change</Table.Th>
            <Table.Th>Reason</Table.Th>
            <Table.Th>
              <span className="hidden-label">Actions</span>
            </Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {steps.reverse().map(({ entry, before }) => {
            const date = formatDate(entry.effectiveOn)
            const cancelled = before === entry.amountMinor
            return (
              <Table.Tr key={entry.entryId}>
                <Table.Td>
                  {entry.effectiveOn > employee.today ? (
                    <Text size="sm" fw={650}>
                      Starts on {date}
                    </Text>
                  ) : (
                    date
                  )}
                </Table.Td>
                <Table.Td ta="right">{formatMoney(entry.amountMinor, entry.currency)}</Table.Td>
                <Table.Td ta="right">
                  {before !== undefined && !cancelled && changeInPercent(before, entry.amountMinor)}
                </Table.Td>
                <Table.Td>
                  <Group gap="xs">
                    <span>{entry.reason}</span>
                    {cancelled && (
                      <Badge color="gray" tt="none">
                        Cancelled
                      </Badge>
                    )}
                  </Group>
                  {entry.lowerThanBefore && (
                    <Text size="sm" c="red.9">
                      Lower than the salary before it. Please check.
                    </Text>
                  )}
                  {entry.replaced.map((old) => (
                    <Text key={old.id} size="sm">
                      {`Before the correction: ${formatMoney(old.amountMinor, old.currency)} from ${formatDate(old.effectiveOn)} (${old.reason})`}
                    </Text>
                  ))}
                </Table.Td>
                <Table.Td>
                  <Group gap="xs" justify="flex-end" wrap="nowrap">
                    <Button
                      variant="subtle"
                      size="compact-sm"
                      aria-label={`Correct ${date}`}
                      onClick={() => onCorrect(entry)}
                    >
                      Correct
                    </Button>
                    {before !== undefined && !cancelled && (
                      <Button
                        variant="subtle"
                        size="compact-sm"
                        aria-label={`Cancel raise of ${date}`}
                        onClick={() => onCancel(entry, before)}
                      >
                        Cancel raise
                      </Button>
                    )}
                  </Group>
                </Table.Td>
              </Table.Tr>
            )
          })}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  )
}

const percent = new Intl.NumberFormat('en', {
  style: 'percent',
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
})
const changeInPercent = (before: number, after: number) => percent.format((after - before) / before)
