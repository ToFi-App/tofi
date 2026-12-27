import { api } from '@/lib/api/client'
import { writeOptimistically } from '@/lib/api/optimistic'
import { RARELY_CHANGES_MS } from '@/lib/api/staleTime'

export function useCategories() {
  const utils = api.useUtils()
  const categories = api.categories.list.useQuery(undefined, { staleTime: RARELY_CHANGES_MS })
  const createMutation = api.categories.create.useMutation()
  const updateMutation = api.categories.update.useMutation()
  const deleteMutation = api.categories.delete.useMutation()

  return {
    data: categories.data,
    isLoading: categories.isLoading,
    error: categories.error,
    isCreating: createMutation.isLoading,
    // Listed only once the server has answered: a category is offered for picking everywhere the moment
    // it is in the list, and nothing can be saved against one the server hasn't given an id.
    create: (input: Parameters<typeof createMutation.mutateAsync>[0]) =>
      writeOptimistically('categories', utils.categories.list, {
        apply: (list) => list,
        applySaved: (list, saved) => [...list, saved],
        request: () => createMutation.mutateAsync(input),
      }),
    update: (input: Parameters<typeof updateMutation.mutateAsync>[0]) =>
      writeOptimistically('categories', utils.categories.list, {
        apply: (list) => list.map((c) => (c.id === input.id ? { ...c, ...input } : c)),
        request: () => updateMutation.mutateAsync(input),
      }),
    delete: (input: { id: string }) =>
      writeOptimistically('categories', utils.categories.list, {
        apply: (list) => list.filter((c) => c.id !== input.id),
        request: async () => {
          await deleteMutation.mutateAsync(input)
          // The database cleared the category from these or deleted them with it (see `categories` in
          // the backend's schema.ts), and most of them are otherwise reused for an hour.
          void utils.transactionOverrides.list.invalidate()
          void utils.manualTransactions.list.invalidate()
          void utils.subcategories.list.invalidate()
          void utils.plaidCategoryMappings.list.invalidate()
          void utils.vendorMappings.list.invalidate()
          void utils.budgets.list.invalidate()
        },
      }),
  }
}
