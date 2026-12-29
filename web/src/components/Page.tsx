import type { ReactNode } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorMessage } from './ErrorMessage.tsx'

/** The title of a page, with its buttons or settings beside it. */
export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {children}
    </div>
  )
}

/** Before the first answer: the error, or grey boxes while waiting. */
export function NoAnswerYet({ error }: { error: Error | null }) {
  if (error) return <ErrorMessage error={error} />
  return (
    <div className="space-y-4" role="status" aria-label="Loading">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-48 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  )
}
