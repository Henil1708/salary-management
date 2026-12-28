import { Loader, Stack, Text, Title } from '@mantine/core'
import { ErrorMessage } from '../components/ErrorMessage.tsx'
import { PeopleTable } from '../components/PeopleTable.tsx'
import { SettingForm } from '../components/SettingForm.tsx'
import { formatDate } from '../dates.ts'
import { countPeople } from '../numbers.ts'
import { useNoRaise } from '../queries.ts'

export function NoRaise() {
  const { data, error } = useNoRaise()
  if (error) return <ErrorMessage error={error} />
  if (!data) return <Loader aria-label="Loading" />

  const { months, people } = data
  return (
    <Stack>
      <Title order={1}>No raise</Title>
      <Text maw="42rem">
        This page lists everyone whose last raise was {months} months ago or more. For people
        without a raise, we count from the day they joined.
      </Text>
      <SettingForm
        setting="noRaiseMonths"
        label="Months without a raise"
        submitLabel="Save months"
        max={120}
        current={months}
      />
      {people.length === 0 ? (
        <Text>Nobody has waited {months} months or more.</Text>
      ) : (
        <>
          <Text>
            <strong>{countPeople(people.length)}</strong> on this list, longest wait first.
          </Text>
          <PeopleTable
            people={people}
            columns={[
              { title: 'Waiting since', show: (person) => formatDate(person.waitingSince) },
              { title: 'Waited', right: true, show: (person) => `${person.monthsWaited} months` },
            ]}
          />
        </>
      )}
    </Stack>
  )
}
