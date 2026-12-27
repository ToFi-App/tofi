import { api } from '@/lib/api/client'
import { RARELY_CHANGES_MS } from '@/lib/api/staleTime'
import { categoryOutbox, forgetCategory } from '@/lib/outbox/outbox'
import type { Category } from '@/types/domain'
import { useQueued } from './useQueued'

/** Categories. Saved through a queue on the phone, like useManualTransactions. */
export function useCategories() {
  const categories = api.categories.list.useQuery(undefined, { staleTime: RARELY_CHANGES_MS })

  return {
    data: useQueued(categories.data, categoryOutbox),
    isLoading: categories.isLoading,
    error: categories.error,
    // Takes its id from the caller (newId), so it can be picked at once: whatever uses it is sent after it.
    create: async (input: Omit<Category, 'isDefault'>) => categoryOutbox.add({ ...input, isDefault: false }),
    /** Only the user's own: the built-in ones can't be changed. */
    update: async (input: Omit<Category, 'isDefault'>) => categoryOutbox.save({ ...input, isDefault: false }),
    delete: async (category: Category) => {
      categoryOutbox.remove(category)
      forgetCategory(category.id)
    },
  }
}
