import { api } from '@/lib/api/client'
import { optimisticId, writeOptimistically } from '@/lib/api/optimistic'

export function useBudgets() {
  const utils = api.useUtils()
  const budgets = api.budgets.list.useQuery()
  const setMutation = api.budgets.set.useMutation()
  const createMutation = api.budgets.create.useMutation({ onSuccess: () => utils.budgets.list.invalidate() })
  const updateMutation = api.budgets.update.useMutation({ onSuccess: () => utils.budgets.list.invalidate() })
  const deleteMutation = api.budgets.delete.useMutation({ onSuccess: () => utils.budgets.list.invalidate() })

  return {
    data: budgets.data,
    isLoading: budgets.isLoading,
    error: budgets.error,
    // One row per category and month, as the server's upsert has it.
    set: (input: Parameters<typeof setMutation.mutateAsync>[0]) =>
      writeOptimistically('budgets', utils.budgets.list, {
        apply: (list) => [
          ...list.filter((b) => b.categoryId !== input.categoryId || b.effectiveMonth !== input.effectiveMonth),
          { id: optimisticId(), period: 'monthly' as const, ...input },
        ],
        request: () => setMutation.mutateAsync(input),
      }),
    create: createMutation.mutateAsync,
    update: updateMutation.mutateAsync,
    delete: deleteMutation.mutateAsync,
  }
}
