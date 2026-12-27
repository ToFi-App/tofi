import { api } from '@/lib/api/client'
import { isOptimisticId, optimisticId, writeOptimistically } from '@/lib/api/optimistic'
import { useTransferDismissals } from './useTransferDismissals'

export function useTransfers() {
  const utils = api.useUtils()
  const transfers = api.transfers.list.useQuery()
  const dismissals = useTransferDismissals()
  const createMutation = api.transfers.create.useMutation()
  const createManyMutation = api.transfers.createMany.useMutation({ onSuccess: () => utils.transfers.list.invalidate() })
  const deleteMutation = api.transfers.delete.useMutation({ onSuccess: () => utils.transfers.list.invalidate() })

  const create = (input: Parameters<typeof createMutation.mutateAsync>[0]) =>
    writeOptimistically('transfers', utils.transfers.list, {
      apply: (list) => [...list, { id: optimisticId(), source: 'manual' as const, ...input }],
      applySaved: (list, saved) => [...list, saved],
      request: () => createMutation.mutateAsync(input),
    })

  // The one unmark path for every screen. Sends the dismissal BEFORE the delete — in that
  // order, a failure leaves the transfer marked (harmless); the reverse order has a window
  // where auto-detection could re-create the pair the user just removed. Dismissing on
  // every unmark (not only source 'auto') is deliberate: a manually created transfer whose
  // pair is auto-detectable would otherwise bounce straight back after the user removes it.
  //
  // The cache follows the same order, in one tick: the dismissal is in before the transfer is out,
  // so no detection pass can see the legs unlinked without it.
  const unmark = async ({ id }: { id: string }) => {
    if (isOptimisticId(id)) throw new Error('This link is still being saved. Try again in a moment.')
    const transfer = transfers.data?.find((t) => t.id === id)
    const dismissed = transfer?.expensePlaidTransactionId
      ? dismissals.create({ expensePlaidTransactionId: transfer.expensePlaidTransactionId })
      : null
    await writeOptimistically('transfers', utils.transfers.list, {
      apply: (list) => list.filter((t) => t.id !== id),
      request: async () => {
        await dismissed
        await deleteMutation.mutateAsync({ id })
      },
    })
  }

  return {
    data: transfers.data,
    isLoading: transfers.isLoading,
    error: transfers.error,
    create,
    // Auto-apply's bulk path (source 'auto' server-side); conflicts are skipped, not errors.
    createMany: createManyMutation.mutateAsync,
    // Not optimistic, for the orphan sweep: it takes a transfer leaving the list as proof the server
    // deleted it, and forgets the retry it would need if that failed.
    delete: deleteMutation.mutateAsync,
    unmark,
  }
}
