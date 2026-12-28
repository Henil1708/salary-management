import { NativeSelect, TextInput } from '@mantine/core'
import type { Details } from '../api.ts'
import { useLists } from '../queries.ts'

type Props = { value: Details; onChange: (changes: Partial<Details>) => void }

/** Name, department, role and level, for adding and editing a person. */
export function DetailsFields({ value, onChange }: Props) {
  const lists = useLists().data
  const roles = lists?.rolesByDepartment ?? {}
  return (
    <>
      <TextInput
        label="Name"
        required
        maxLength={100}
        value={value.name}
        onChange={(event) => onChange({ name: event.currentTarget.value })}
      />
      <NativeSelect
        label="Department"
        required
        data={withChoose(Object.keys(roles))}
        value={value.department}
        onChange={(event) => onChange({ department: event.currentTarget.value, role: '' })}
      />
      <NativeSelect
        label="Role"
        required
        disabled={!value.department}
        data={withChoose(roles[value.department] ?? [])}
        value={value.role}
        onChange={(event) => onChange({ role: event.currentTarget.value })}
      />
      <NativeSelect
        label="Level"
        required
        data={withChoose(lists?.levels ?? [])}
        value={value.level}
        onChange={(event) => onChange({ level: event.currentTarget.value })}
      />
    </>
  )
}

const withChoose = (options: string[]) => [{ value: '', label: 'Choose' }, ...options]
