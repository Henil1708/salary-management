import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useParams } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { api, type Employee } from '../api.ts'
import {
  CancelRaiseForm,
  DetailsForm,
  LeavingDateForm,
  SalaryForm,
} from '../components/EmployeeForms.tsx'
import { ErrorMessage } from '../components/ErrorMessage.tsx'
import { NoAnswerYet, PageTitle } from '../components/Page.tsx'
import { SalaryChart } from '../components/SalaryChart.tsx'
import { SalaryHistory } from '../components/SalaryHistory.tsx'
import { formatDate } from '../dates.ts'
import { formatMoney } from '../money.ts'
import { useLists } from '../queries.ts'

type OpenForm = { name: 'raise' | 'details' | 'leaving' | 'correct' | 'cancel'; entryId?: number }

export function EmployeePage() {
  const { id = '' } = useParams()
  const [form, setForm] = useState<OpenForm | null>(null)
  const countries = useLists().data?.countries
  const { data: employee, error } = useQuery({
    queryKey: ['employee', id],
    queryFn: () => api.employee(id),
  })
  if (!employee) return <NoAnswerYet error={error} />

  const { currentSalary, leftOn } = employee
  const country = countries?.find(({ code }) => code === employee.countryCode)?.name

  return (
    <div className="space-y-6">
      <ErrorMessage error={error} />
      <div className="space-y-1.5">
        <PageTitle title={employee.name}>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setForm({ name: 'details' })}>
              Edit details
            </Button>
            <Button variant="outline" onClick={() => setForm({ name: 'leaving' })}>
              {leftOn ? 'Change leaving date' : 'Set leaving date'}
            </Button>
            <Button onClick={() => setForm({ name: 'raise' })}>Record a raise</Button>
          </div>
        </PageTitle>
        <p className="text-muted-foreground">
          {employee.level} {employee.role} in {employee.department}, {country}
        </p>
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary">Joined on {formatDate(employee.joinedOn)}</Badge>
          {leftOn && <Badge variant="destructive">Last day is {formatDate(leftOn)}</Badge>}
        </div>
      </div>

      <Card>
        <CardContent className="space-y-4">
          <div data-testid="current-salary">
            <p className="text-sm text-muted-foreground">
              {leftOn && leftOn < employee.today ? 'Last salary' : 'Salary today'}
            </p>
            <p className="text-2xl sm:text-3xl font-semibold tracking-tight">
              {currentSalary
                ? `${formatMoney(currentSalary.amountMinor, currentSalary.currency)} per year`
                : 'Not started yet'}
            </p>
          </div>
          <SalaryChart employee={employee} />
        </CardContent>
      </Card>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Salary history</h2>
        <SalaryHistory
          employee={employee}
          onCorrect={({ entryId }) => setForm({ name: 'correct', entryId })}
          onCancel={({ entryId }) => setForm({ name: 'cancel', entryId })}
        />
      </section>
      {form && <Form form={form} employee={employee} onClose={() => setForm(null)} />}
    </div>
  )
}

type FormProps = { form: OpenForm; employee: Employee; onClose: () => void }

/** Gets the newest employee on every render, so an open form never saves old values. */
function Form({ form, employee, onClose }: FormProps) {
  const props = { employee, onClose }
  if (form.name === 'raise') return <SalaryForm {...props} />
  if (form.name === 'details') return <DetailsForm {...props} />
  if (form.name === 'leaving') return <LeavingDateForm {...props} />

  const index = employee.history.findIndex(({ entryId }) => entryId === form.entryId)
  const entry = employee.history[index]
  const before = employee.history[index - 1]
  if (entry && form.name === 'correct') return <SalaryForm {...props} entry={entry} />
  if (entry && before) {
    return <CancelRaiseForm {...props} entry={entry} amountBefore={before.amountMinor} />
  }
  return (
    <ErrorMessage
      error={new Error('This entry was changed somewhere else. Please open it again.')}
    />
  )
}
