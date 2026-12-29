import { Card, CardContent } from '@/components/ui/card'
import { ErrorMessage } from '../components/ErrorMessage.tsx'
import { NoAnswerYet, PageTitle } from '../components/Page.tsx'
import { PeopleTable } from '../components/PeopleTable.tsx'
import { SettingForm } from '../components/SettingForm.tsx'
import { WaitChart } from '../components/WaitChart.tsx'
import { formatDate } from '../dates.ts'
import { countMonths, countPeople } from '../numbers.ts'
import { useNoRaise } from '../queries.ts'

export function NoRaise() {
  const { data, error } = useNoRaise()
  if (!data) return <NoAnswerYet error={error} />

  const { months, people } = data
  return (
    <div className="space-y-4">
      <PageTitle title="No raise">
        <SettingForm
          setting="noRaiseMonths"
          label="Months without a raise"
          submitLabel="Save months"
          max={120}
          current={months}
        />
      </PageTitle>
      <ErrorMessage error={error} />
      {people.length === 0 ? (
        <p className="rounded-xl border border-dashed p-12 text-center">
          Nobody has waited {countMonths(months)} or more.
        </p>
      ) : (
        <>
          <Card>
            <CardContent className="space-y-4">
              <p>
                <strong className="text-3xl font-semibold tracking-tight">
                  {countPeople(people.length)}
                </strong>{' '}
                without a raise for {countMonths(months)} or more
              </p>
              <WaitChart waits={people.map(({ monthsWaited }) => monthsWaited)} from={months} />
              <p className="text-sm text-muted-foreground">
                People by months since the last raise, or since joining when there was none.
              </p>
            </CardContent>
          </Card>
          <PeopleTable
            people={people}
            columns={[
              {
                title: 'Waiting since',
                right: true,
                show: (person) => formatDate(person.waitingSince),
              },
              {
                title: 'Waited',
                right: true,
                show: (person) => (
                  <span className="font-medium">{countMonths(person.monthsWaited)}</span>
                ),
              },
            ]}
          />
        </>
      )}
    </div>
  )
}
