import { api } from '@/lib/api/client'
import { optimisticId, writeOptimistically } from '@/lib/api/optimistic'

// "This outflow is NOT a transfer" memory. Auto-detection skips dismissed legs on both the
// driver and candidate side, so an unmarked pair is never resurrected by the next scan.
export function useTransferDismissals() {
  const utils = api.useUtils()
  const dismissals = api.transferDismissals.list.useQuery()
  const createMutation = api.transferDismissals.create.useMutation()

  return {
    data: dismissals.data,
    isLoading: dismissals.isLoading,
    error: dismissals.error,
    create: (input: { expensePlaidTransactionId: string }) =>
      writeOptimistically('transferDismissals', utils.transferDismissals.list, {
        apply: (list) =>
          list.some((d) => d.expensePlaidTransactionId === input.expensePlaidTransactionId)
            ? list
            : [...list, { id: optimisticId(), ...input }],
        request: () => createMutation.mutateAsync(input),
      }),
  }
}
