import { Button, Group, Loader, Stack, Text, Title } from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useParams } from 'react-router'
import { api, type Employee } from '../api.ts'
import {
  CancelRaiseForm,
  DetailsForm,
  LeavingDateForm,
  SalaryForm,
} from '../components/EmployeeForms.tsx'
import { ErrorMessage } from '../components/ErrorMessage.tsx'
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
  if (!employee) {
    return error ? <ErrorMessage error={error} /> : <Loader aria-label="Loading" />
  }

  const { currentSalary, leftOn } = employee
  const country = countries?.find(({ code }) => code === employee.countryCode)?.name

  return (
    <Stack gap="xl">
      <ErrorMessage error={error} />
      <div>
        <Title order={1}>{employee.name}</Title>
        <Text>
          {employee.level} {employee.role} in {employee.department}, {country}
        </Text>
        <Text>Joined on {formatDate(employee.joinedOn)}</Text>
        {leftOn && <Text fw={650}>Last day is {formatDate(leftOn)}</Text>}
      </div>

      <div data-testid="current-salary">
        <Text>{leftOn && leftOn < employee.today ? 'Last salary' : 'Salary today'}</Text>
        <Text fz={28} fw={650} lh={1.2}>
          {currentSalary
            ? `${formatMoney(currentSalary.amountMinor, currentSalary.currency)} per year`
            : 'Not started yet'}
        </Text>
      </div>

      <Group>
        <Button onClick={() => setForm({ name: 'raise' })}>Record a raise</Button>
        <Button variant="default" onClick={() => setForm({ name: 'details' })}>
          Edit details
        </Button>
        <Button variant="default" onClick={() => setForm({ name: 'leaving' })}>
          {leftOn ? 'Change leaving date' : 'Set leaving date'}
        </Button>
      </Group>

      <div>
        <Title order={2} mb="sm">
          Salary history
        </Title>
        <SalaryHistory
          employee={employee}
          onCorrect={({ entryId }) => setForm({ name: 'correct', entryId })}
          onCancel={({ entryId }) => setForm({ name: 'cancel', entryId })}
        />
      </div>
      {form && <Form form={form} employee={employee} onClose={() => setForm(null)} />}
    </Stack>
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
