import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type Employee } from './api.ts'

export const useLists = () =>
  useQuery({ queryKey: ['lists'], queryFn: api.lists, staleTime: Infinity })

export const useFairPay = () =>
  useQuery({ queryKey: ['insights', 'fair-pay'], queryFn: api.fairPay })

export const useCost = () => useQuery({ queryKey: ['insights', 'cost'], queryFn: api.cost })

export const useCostHistory = () =>
  useQuery({ queryKey: ['insights', 'cost-history'], queryFn: api.costHistory })

export const useNoRaise = () =>
  useQuery({ queryKey: ['insights', 'no-raise'], queryFn: api.noRaise })

export function useSaveSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: api.changeSettings,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['insights'] }),
  })
}

/** Saves a change to one employee, and forgets every answer that could be old now. */
export function useSaveEmployee<Input>(
  save: (input: Input) => Promise<Employee>,
  onSaved: (employee: Employee) => void,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: save,
    onSuccess: async (employee) => {
      // An older answer that is still on its way must not replace what was just saved.
      await queryClient.cancelQueries({ queryKey: ['employee', String(employee.id)] })
      queryClient.removeQueries({ queryKey: ['employees'] })
      queryClient.removeQueries({ queryKey: ['insights'] })
      queryClient.setQueryData(['employee', String(employee.id)], employee)
      onSaved(employee)
    },
  })
}
