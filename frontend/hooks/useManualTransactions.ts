import { api } from '@/lib/api/client'
import { optimisticId, writeOptimistically } from '@/lib/api/optimistic'

export function useManualTransactions() {
  const utils = api.useUtils()
  const manualTransactions = api.manualTransactions.list.useQuery()
  const createMutation = api.manualTransactions.create.useMutation()
  const updateMutation = api.manualTransactions.update.useMutation()
  const deleteMutation = api.manualTransactions.delete.useMutation()

  return {
    data: manualTransactions.data,
    isLoading: manualTransactions.isLoading,
    error: manualTransactions.error,
    create: (input: Parameters<typeof createMutation.mutateAsync>[0]) =>
      writeOptimistically('manualTransactions', utils.manualTransactions.list, {
        apply: (list) => [{ id: optimisticId(), ...input }, ...list],
        applySaved: (list, saved) => [saved, ...list],
        request: () => createMutation.mutateAsync(input),
      }),
    update: (input: Parameters<typeof updateMutation.mutateAsync>[0]) =>
      writeOptimistically('manualTransactions', utils.manualTransactions.list, {
        apply: (list) => list.map((t) => (t.id === input.id ? { ...t, ...input } : t)),
        request: () => updateMutation.mutateAsync(input),
      }),
    delete: (input: { id: string }) =>
      writeOptimistically('manualTransactions', utils.manualTransactions.list, {
        apply: (list) => list.filter((t) => t.id !== input.id),
        request: () => deleteMutation.mutateAsync(input),
      }),
  }
}
