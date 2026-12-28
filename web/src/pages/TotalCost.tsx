import { Loader, SegmentedControl, Stack, Table, Text, Title } from '@mantine/core'
import type { CostRow } from '../api.ts'
import { ErrorMessage } from '../components/ErrorMessage.tsx'
import { formatDate } from '../dates.ts'
import { formatTotal } from '../money.ts'
import { useCost, useSaveSettings } from '../queries.ts'

export function TotalCost() {
  const { data, error } = useCost()
  const save = useSaveSettings()
  if (!data) {
    return error ? <ErrorMessage error={error} /> : <Loader aria-label="Loading" />
  }

  const { currency, totalMinor } = data
  return (
    <Stack gap="xl">
      <Stack align="flex-start">
        <Title order={1}>Total cost</Title>
        <ErrorMessage error={error} />
        <SegmentedControl
          aria-label="Currency"
          data={['USD', 'EUR', 'INR']}
          value={save.isPending ? save.variables.totalsCurrency : currency}
          onChange={(totalsCurrency) => {
            // Not disabled while saving, because that would lose the keyboard focus.
            if (!save.isPending) save.mutate({ totalsCurrency })
          }}
        />
        <ErrorMessage error={save.error} />
        <div>
          <Text>All salaries for one year</Text>
          <Text fz={28} fw={650} lh={1.2}>
            {formatTotal(totalMinor, currency)}
          </Text>
          <Text>Converted with fixed rates from {formatDate(data.asOf)}.</Text>
        </div>
      </Stack>
      {data.byCountry.length === 0 ? (
        <Text>Nobody is paid today.</Text>
      ) : (
        <>
          <CostTable
            title="By country"
            rows={data.byCountry}
            total={totalMinor}
            currency={currency}
          />
          <CostTable
            title="By department"
            rows={data.byDepartment}
            total={totalMinor}
            currency={currency}
          />
        </>
      )}
    </Stack>
  )
}

type CostTableProps = { title: string; rows: CostRow[]; total: number; currency: string }

function CostTable({ title, rows, total, currency }: CostTableProps) {
  const largest = rows[0]?.totalMinor ?? 0
  return (
    <div>
      <Title order={2} mb="sm">
        {title}
      </Title>
      <Table.ScrollContainer minWidth={640}>
        <Table aria-label={title} className="cost">
          <Table.Thead>
            <Table.Tr>
              <Table.Th w="11rem">Name</Table.Th>
              <Table.Th w="6rem" ta="right">
                People
              </Table.Th>
              <Table.Th w="12rem" ta="right">
                Cost per year
              </Table.Th>
              <Table.Th w="5rem" ta="right">
                Share
              </Table.Th>
              <Table.Th>
                <span className="hidden-label">Bar</span>
              </Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {rows.map(({ name, people, totalMinor }) => (
              <Table.Tr key={name}>
                <Table.Td>{name}</Table.Td>
                <Table.Td ta="right">{people.toLocaleString('en')}</Table.Td>
                <Table.Td ta="right">{formatTotal(totalMinor, currency)}</Table.Td>
                <Table.Td ta="right">{share.format(totalMinor / total)}</Table.Td>
                <Table.Td>
                  <div className="cost-bar" style={{ width: `${(totalMinor / largest) * 100}%` }} />
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </div>
  )
}

const share = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 1 })
