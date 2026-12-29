import { Button, Text, TextInput } from '@mantine/core'
import { useState } from 'react'
import { api, type Employee, type HistoryItem } from '../api.ts'
import { formatDate } from '../dates.ts'
import { formatMoney, toMajor, toMinor } from '../money.ts'
import { useSaveEmployee } from '../queries.ts'
import { DetailsFields } from './DetailsFields.tsx'
import { FormModal } from './FormModal.tsx'
import { MoneyInput, type TypedAmount } from './MoneyInput.tsx'

type FormProps = { employee: Employee; onClose: () => void }

/** Records a raise, or corrects an entry when one is given. */
export function SalaryForm({
  employee,
  entry,
  onClose,
}: FormProps & { entry?: HistoryItem | undefined }) {
  const currency = employee.history[0]?.currency ?? 'USD'
  const [amount, setAmount] = useState<TypedAmount>(
    entry ? toMajor(entry.amountMinor, currency) : '',
  )
  const [effectiveOn, setEffectiveOn] = useState(entry?.effectiveOn ?? '')
  const [reason, setReason] = useState('')
  const save = useSaveEmployee(() => {
    const change = { amountMinor: toMinor(Number(amount), currency), effectiveOn, reason }
    return entry ? api.correctEntry(entry.entryId, change) : api.recordRaise(employee.id, change)
  }, onClose)

  return (
    <FormModal
      title={entry ? 'Correct this entry' : 'Record a raise'}
      submitLabel={entry ? 'Save correction' : 'Save raise'}
      error={save.error}
      saving={save.isPending}
      onSubmit={() => save.mutate(undefined)}
      onClose={onClose}
    >
      {entry && <Text>The old values stay in the history.</Text>}
      <MoneyInput
        label="New salary per year"
        currency={currency}
        value={amount}
        onChange={setAmount}
      />
      <TextInput
        type="date"
        label="From"
        required
        value={effectiveOn}
        onChange={(event) => setEffectiveOn(event.currentTarget.value)}
      />
      <ReasonInput value={reason} onChange={setReason} />
    </FormModal>
  )
}

/** Sets a raise back to the salary before it. */
export function CancelRaiseForm({
  employee,
  entry,
  amountBefore,
  onClose,
}: FormProps & { entry: HistoryItem; amountBefore: number }) {
  const [reason, setReason] = useState('')
  const save = useSaveEmployee(
    () =>
      api.correctEntry(entry.entryId, {
        amountMinor: amountBefore,
        effectiveOn: entry.effectiveOn,
        reason,
      }),
    onClose,
  )
  return (
    <FormModal
      title="Cancel a raise"
      submitLabel="Cancel this raise"
      error={save.error}
      saving={save.isPending}
      onSubmit={() => save.mutate(undefined)}
      onClose={onClose}
    >
      <Text>
        {employee.name} goes back to {formatMoney(amountBefore, entry.currency)} from{' '}
        {formatDate(entry.effectiveOn)}. The raise stays in the history as cancelled.
      </Text>
      <ReasonInput value={reason} onChange={setReason} />
    </FormModal>
  )
}

export function LeavingDateForm({ employee, onClose }: FormProps) {
  const [leftOn, setLeftOn] = useState(employee.leftOn ?? '')
  const save = useSaveEmployee(
    (date: string | null) => api.changeEmployee(employee.id, { leftOn: date }),
    onClose,
  )
  return (
    <FormModal
      title="Leaving date"
      submitLabel="Save leaving date"
      error={save.error}
      saving={save.isPending}
      onSubmit={() => save.mutate(leftOn)}
      onClose={onClose}
    >
      <TextInput
        type="date"
        label="Last day"
        description="After this day, the person is not counted any more."
        required
        value={leftOn}
        onChange={(event) => setLeftOn(event.currentTarget.value)}
      />
      {employee.leftOn && (
        <Button
          variant="light"
          color="red"
          loading={save.isPending}
          onClick={() => save.mutate(null)}
        >
          Remove leaving date
        </Button>
      )}
    </FormModal>
  )
}

export function DetailsForm({ employee, onClose }: FormProps) {
  const { name, department, role, level } = employee
  const [details, setDetails] = useState({ name, department, role, level })
  const save = useSaveEmployee(() => api.changeEmployee(employee.id, details), onClose)
  return (
    <FormModal
      title="Edit details"
      submitLabel="Save details"
      error={save.error}
      saving={save.isPending}
      onSubmit={() => save.mutate(undefined)}
      onClose={onClose}
    >
      <DetailsFields
        value={details}
        onChange={(changes) => setDetails({ ...details, ...changes })}
      />
    </FormModal>
  )
}

function ReasonInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <TextInput
      label="Reason"
      required
      maxLength={200}
      value={value}
      onChange={(event) => onChange(event.currentTarget.value)}
    />
  )
}
