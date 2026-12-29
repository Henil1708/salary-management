import { type FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { api } from '../api.ts'
import { DetailsFields } from '../components/DetailsFields.tsx'
import { ErrorMessage } from '../components/ErrorMessage.tsx'
import { MoneyInput, type TypedAmount } from '../components/MoneyInput.tsx'
import { PageTitle } from '../components/Page.tsx'
import { SaveButton } from '../components/SaveButton.tsx'
import { SelectField } from '../components/SelectField.tsx'
import { TextField } from '../components/TextField.tsx'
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
    <form onSubmit={submit} className="max-w-3xl space-y-4">
      <PageTitle title="Add employee" />
      <Card>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <DetailsFields
            value={details}
            onChange={(changes) => setDetails({ ...details, ...changes })}
          />
          <SelectField
            label="Country"
            description="Decides the currency, and cannot be changed later."
            required
            empty="Choose"
            options={countries.map(({ code, name }) => ({ value: code, label: name }))}
            value={countryCode}
            onChange={setCountryCode}
          />
          <TextField
            type="date"
            label="Joining date"
            required
            value={joinedOn}
            onChange={setJoinedOn}
          />
          {currency && (
            <MoneyInput
              label="Salary per year"
              currency={currency}
              value={amount}
              onChange={setAmount}
            />
          )}
        </CardContent>
      </Card>
      <ErrorMessage error={save.error} />
      <div className="flex gap-2">
        <SaveButton saving={save.isPending}>Add employee</SaveButton>
        <Button variant="outline" asChild>
          <Link to="/employees">Back to employees</Link>
        </Button>
      </div>
    </form>
  )
}
