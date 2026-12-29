import { Loader, Stack, Text, Title } from '@mantine/core'
import { ErrorMessage } from '../components/ErrorMessage.tsx'
import { GapStrip } from '../components/GapStrip.tsx'
import { PeopleTable } from '../components/PeopleTable.tsx'
import { SettingForm } from '../components/SettingForm.tsx'
import { formatMoney } from '../money.ts'
import { countPeople, formatGap } from '../numbers.ts'
import { useFairPay } from '../queries.ts'

export function FairPay() {
  const { data, error } = useFairPay()
  if (!data) {
    return error ? <ErrorMessage error={error} /> : <Loader aria-label="Loading" />
  }

  const { flagged, limitPercent, compared, notCompared } = data
  return (
    <Stack>
      <Title order={1}>Fair pay</Title>
      <ErrorMessage error={error} />
      <Text maw="42rem">
        We compare people with the same role, level and country. This page lists everyone who is
        paid more than {limitPercent}% above or below the middle salary of their group.
      </Text>
      <SettingForm
        setting="fairPayLimitPercent"
        label="Limit in percent"
        submitLabel="Save limit"
        max={100}
        current={limitPercent}
      />
      <Text>
        <strong>{countPeople(flagged.length)}</strong> outside the limit, out of{' '}
        {countPeople(compared)} compared.
      </Text>
      {notCompared > 0 && (
        <Text>
          {countPeople(notCompared)} {notCompared === 1 ? 'was' : 'were'} not compared, because
          their group has fewer than 5 people.
        </Text>
      )}
      {flagged.length === 0 ? (
        <Text>Nobody is outside this limit.</Text>
      ) : (
        <PeopleTable
          people={flagged}
          columns={[
            {
              title: 'Middle salary',
              right: true,
              show: (person) => formatMoney(person.medianMinor, person.currency),
            },
            { title: 'Gap', right: true, show: (person) => formatGap(person.gapPercent) },
            {
              title: 'Below or above the middle',
              show: (person) => (
                <GapStrip gapPercent={person.gapPercent} limitPercent={limitPercent} />
              ),
            },
          ]}
        />
      )}
    </Stack>
  )
}
