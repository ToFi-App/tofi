import { api } from '@/lib/api/client'
import { optimisticId, writeOptimistically } from '@/lib/api/optimistic'

export function useTransactionOverrides() {
  const utils = api.useUtils()
  const overrides = api.transactionOverrides.list.useQuery()
  const upsertMutation = api.transactionOverrides.upsert.useMutation()
  const deleteMutation = api.transactionOverrides.delete.useMutation({ onSuccess: () => utils.transactionOverrides.list.invalidate() })

  return {
    data: overrides.data,
    isLoading: overrides.isLoading,
    error: overrides.error,
    // Replaces any override this transaction already has: the server's upsert is keyed on it.
    upsert: (input: Parameters<typeof upsertMutation.mutateAsync>[0]) =>
      writeOptimistically('transactionOverrides', utils.transactionOverrides.list, {
        apply: (list) => [
          ...list.filter((o) => o.plaidTransactionId !== input.plaidTransactionId),
          { id: optimisticId(), ...input },
        ],
        request: () => upsertMutation.mutateAsync(input),
      }),
    delete: deleteMutation.mutateAsync,
  }
}
