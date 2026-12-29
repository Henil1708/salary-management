import { Card, CardContent } from '@/components/ui/card'
import { ErrorMessage } from '../components/ErrorMessage.tsx'
import { GapChart } from '../components/GapChart.tsx'
import { GapStrip } from '../components/GapStrip.tsx'
import { NoAnswerYet, PageTitle } from '../components/Page.tsx'
import { PeopleTable } from '../components/PeopleTable.tsx'
import { SettingForm } from '../components/SettingForm.tsx'
import { formatMoney } from '../money.ts'
import { countPeople, formatGap } from '../numbers.ts'
import { useFairPay } from '../queries.ts'

export function FairPay() {
  const { data, error } = useFairPay()
  if (!data) return <NoAnswerYet error={error} />

  const { flagged, limitPercent, compared, notCompared } = data
  return (
    <div className="space-y-4">
      <PageTitle title="Fair pay">
        <SettingForm
          setting="fairPayLimitPercent"
          label="Limit in percent"
          submitLabel="Save limit"
          max={100}
          current={limitPercent}
        />
      </PageTitle>
      <ErrorMessage error={error} />
      <Card>
        <CardContent className="space-y-4">
          <p>
            <strong className="text-3xl font-semibold tracking-tight">
              {countPeople(flagged.length)}
            </strong>{' '}
            outside the limit, out of {countPeople(compared)} compared
          </p>
          <GapChart data={data} />
          <p className="text-sm text-muted-foreground">
            Compared with the middle salary for the same role, level and country.
            {notCompared > 0 &&
              ` ${countPeople(notCompared)} ${notCompared === 1 ? 'was' : 'were'} not compared, because their group has fewer than 5 people.`}
          </p>
        </CardContent>
      </Card>
      {flagged.length === 0 ? (
        <p className="rounded-xl border border-dashed p-12 text-center">
          Nobody is outside this limit.
        </p>
      ) : (
        <PeopleTable
          people={flagged}
          columns={[
            {
              title: 'Middle salary',
              right: true,
              show: (person) => formatMoney(person.medianMinor, person.currency),
            },
            {
              title: 'Gap',
              right: true,
              show: (person) => <span className="font-medium">{formatGap(person.gapPercent)}</span>,
            },
            {
              title: 'Below or above the middle',
              show: (person) => (
                <GapStrip gapPercent={person.gapPercent} limitPercent={limitPercent} />
              ),
            },
          ]}
        />
      )}
    </div>
  )
}
