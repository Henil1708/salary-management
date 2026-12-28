import { Button, Group, Loader, Stack, Text, Title } from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { useParams } from 'react-router'
import { api } from '../api.ts'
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

export function EmployeePage() {
  const { id = '' } = useParams()
  const [form, setForm] = useState<ReactNode>(null)
  const countries = useLists().data?.countries
  const { data: employee, error } = useQuery({
    queryKey: ['employee', id],
    queryFn: () => api.employee(id),
  })
  if (error) return <ErrorMessage error={error} />
  if (!employee) return <Loader aria-label="Loading" />

  const { currentSalary, leftOn } = employee
  const props = { employee, onClose: () => setForm(null) }
  const country = countries?.find(({ code }) => code === employee.countryCode)?.name

  return (
    <Stack gap="xl">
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
        <Button onClick={() => setForm(<SalaryForm {...props} />)}>Record a raise</Button>
        <Button variant="default" onClick={() => setForm(<DetailsForm {...props} />)}>
          Edit details
        </Button>
        <Button variant="default" onClick={() => setForm(<LeavingDateForm {...props} />)}>
          {leftOn ? 'Change leaving date' : 'Set leaving date'}
        </Button>
      </Group>

      <div>
        <Title order={2} mb="sm">
          Salary history
        </Title>
        <SalaryHistory
          employee={employee}
          onCorrect={(entry) => setForm(<SalaryForm {...props} entry={entry} />)}
          onCancel={(entry, amountBefore) =>
            setForm(<CancelRaiseForm {...props} entry={entry} amountBefore={amountBefore} />)
          }
        />
      </div>
      {form}
    </Stack>
  )
}
