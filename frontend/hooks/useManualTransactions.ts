import { api } from '@/lib/api/client'
import { newId } from '@/lib/api/newId'
import { forgetManualTransaction, manualOutbox } from '@/lib/outbox/outbox'
import type { ManualTransaction } from '@/types/domain'
import { useQueued } from './useQueued'

/**
 * Transactions the user typed in. Every change goes through a queue saved on the phone, so it is done
 * once it is there, connection or not. The queue sends it, and says so if the server refuses it
 * (useOutboxSync).
 */
export function useManualTransactions() {
  const manualTransactions = api.manualTransactions.list.useQuery()

  return {
    data: useQueued(manualTransactions.data, manualOutbox),
    isLoading: manualTransactions.isLoading,
    error: manualTransactions.error,
    create: async (input: Omit<ManualTransaction, 'id'>) => manualOutbox.add({ ...input, id: newId() }),
    update: async (input: ManualTransaction) => manualOutbox.save(input),
    delete: async (input: ManualTransaction) => {
      manualOutbox.remove(input)
      forgetManualTransaction(input.id)
    },
  }
}
