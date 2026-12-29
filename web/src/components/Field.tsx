import { type ReactNode, useId } from 'react'

type Control = {
  id: string
  required: boolean
  'aria-describedby': string | undefined
  'aria-invalid': boolean
}
type Props = {
  label: string
  required?: boolean
  description?: string
  problem?: string
  className?: string
  children: (control: Control) => ReactNode
}

/** A label, its input, and the help or problem below it. */
export function Field({
  label,
  required = false,
  description,
  problem,
  className,
  children,
}: Props) {
  const id = useId()
  const help = problem || description
  return (
    <div className={`grid content-start gap-1.5 text-sm ${className ?? ''}`}>
      <label htmlFor={id} className="font-medium">
        {label}
        {required && <span className="text-destructive"> *</span>}
      </label>
      {children({
        id,
        required,
        'aria-describedby': help ? `${id}-help` : undefined,
        'aria-invalid': Boolean(problem),
      })}
      {help && (
        <p
          id={`${id}-help`}
          className={problem ? 'font-medium text-destructive' : 'text-muted-foreground'}
        >
          {help}
        </p>
      )}
    </div>
  )
}
