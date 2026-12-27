import { api } from '@/lib/api/client'
import { newId } from '@/lib/api/newId'
import { budgetOutbox } from '@/lib/outbox/outbox'
import type { Budget } from '@/types/domain'
import { useQueued } from './useQueued'

/** Monthly budgets. Saved through a queue on the phone, like useManualTransactions. */
export function useBudgets() {
  const budgets = api.budgets.list.useQuery()

  return {
    data: useQueued(budgets.data, budgetOutbox),
    isLoading: budgets.isLoading,
    error: budgets.error,
    // One row per category and month, as the server's upsert has it.
    set: async (input: Omit<Budget, 'id' | 'period'>) => budgetOutbox.save({ id: newId(), period: 'monthly', ...input }),
  }
}
