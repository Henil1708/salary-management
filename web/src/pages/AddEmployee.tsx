import { Button, Group, NativeSelect, Stack, TextInput, Title } from '@mantine/core'
import { type FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { api } from '../api.ts'
import { DetailsFields } from '../components/DetailsFields.tsx'
import { ErrorMessage } from '../components/ErrorMessage.tsx'
import { MoneyInput, type TypedAmount } from '../components/MoneyInput.tsx'
import { toMinor } from '../money.ts'
import { useLists, useSaveEmployee } from '../queries.ts'

export function AddEmployee() {
  const navigate = useNavigate()
  const countries = useLists().data?.countries ?? []
  const [details, setDetails] = useState({ name: '', department: '', role: '', level: '' })
  const [countryCode, setCountryCode] = useState('')
  const [amount, setAmount] = useState<TypedAmount>('')
  const [joinedOn, setJoinedOn] = useState('')
  const currency = countries.find((country) => country.code === countryCode)?.currency

  const save = useSaveEmployee(api.addEmployee, (employee) =>
    navigate(`/employees/${employee.id}`, { replace: true }),
  )

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!currency || save.isPending) return
    save.mutate({
      ...details,
      countryCode,
      amountMinor: toMinor(Number(amount), currency),
      joinedOn,
    })
  }

  return (
    <form onSubmit={submit}>
      <Stack maw="28rem">
        <Title order={1}>Add employee</Title>
        <DetailsFields
          value={details}
          onChange={(changes) => setDetails({ ...details, ...changes })}
        />
        <NativeSelect
          label="Country"
          description="Decides the currency, and cannot be changed later."
          required
          data={[
            { value: '', label: 'Choose' },
            ...countries.map(({ code, name }) => ({ value: code, label: name })),
          ]}
          value={countryCode}
          onChange={(event) => setCountryCode(event.currentTarget.value)}
        />
        {currency && (
          <MoneyInput
            label="Salary per year"
            currency={currency}
            value={amount}
            onChange={setAmount}
          />
        )}
        <TextInput
          type="date"
          label="Joining date"
          required
          value={joinedOn}
          onChange={(event) => setJoinedOn(event.currentTarget.value)}
        />
        <ErrorMessage error={save.error} />
        <Group>
          <Button type="submit" loading={save.isPending}>
            Add employee
          </Button>
          <Button variant="default" component={Link} to="/employees">
            Back to employees
          </Button>
        </Group>
      </Stack>
    </form>
  )
}
