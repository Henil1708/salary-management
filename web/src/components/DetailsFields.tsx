import type { Details } from '../api.ts'
import { useLists } from '../queries.ts'
import { SelectField } from './SelectField.tsx'
import { TextField } from './TextField.tsx'

type Props = { value: Details; onChange: (changes: Partial<Details>) => void }

/** Name, department, role and level, for adding and editing a person. */
export function DetailsFields({ value, onChange }: Props) {
  const lists = useLists().data
  const roles = lists?.rolesByDepartment ?? {}
  return (
    <>
      <TextField
        label="Name"
        required
        maxLength={100}
        value={value.name}
        onChange={(name) => onChange({ name })}
      />
      <SelectField
        label="Department"
        required
        empty="Choose"
        options={Object.keys(roles)}
        value={value.department}
        onChange={(department) => onChange({ department, role: '' })}
      />
      <SelectField
        label="Role"
        required
        empty="Choose"
        disabled={!value.department}
        options={roles[value.department] ?? []}
        value={value.role}
        onChange={(role) => onChange({ role })}
      />
      <SelectField
        label="Level"
        required
        empty="Choose"
        options={lists?.levels ?? []}
        value={value.level}
        onChange={(level) => onChange({ level })}
      />
    </>
  )
}
