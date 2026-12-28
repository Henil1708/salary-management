import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type Employee } from './api.ts'

export const useLists = () =>
  useQuery({ queryKey: ['lists'], queryFn: api.lists, staleTime: Infinity })

/** Saves a change to one employee, and refreshes every page that could show it. */
export function useSaveEmployee<Input>(
  save: (input: Input) => Promise<Employee>,
  onSaved: (employee: Employee) => void,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: save,
    onSuccess: (employee) => {
      queryClient.invalidateQueries({ queryKey: ['employees'] })
      queryClient.invalidateQueries({ queryKey: ['insights'] })
      queryClient.setQueryData(['employee', String(employee.id)], employee)
      onSaved(employee)
    },
  })
}
