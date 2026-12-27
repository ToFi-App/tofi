import { api } from '@/lib/api/client'
import { newId } from '@/lib/api/newId'
import { overrideOutbox } from '@/lib/outbox/outbox'
import type { TransactionOverride } from '@/types/domain'
import { useQueued } from './useQueued'

/** Categories and notes given to bank transactions. Saved through a queue, like useManualTransactions. */
export function useTransactionOverrides() {
  const overrides = api.transactionOverrides.list.useQuery()

  return {
    data: useQueued(overrides.data, overrideOutbox),
    isLoading: overrides.isLoading,
    error: overrides.error,
    // Replaces any override this transaction already has: the server's upsert is keyed on it, and
    // answers with the real id.
    upsert: async (input: Omit<TransactionOverride, 'id'>) => overrideOutbox.save({ id: newId(), ...input }),
  }
}
