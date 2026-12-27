import { api } from '@/lib/api/client'
import { optimisticId, writeOptimistically } from '@/lib/api/optimistic'
import { RARELY_CHANGES_MS } from '@/lib/api/staleTime'

export function useVendorMappings() {
  const utils = api.useUtils()
  const vendorMappings = api.vendorMappings.list.useQuery(undefined, { staleTime: RARELY_CHANGES_MS })
  const upsertMutation = api.vendorMappings.upsert.useMutation()
  const bulkRecategorizeMutation = api.vendorMappings.bulkRecategorize.useMutation({
    onSuccess: () => utils.vendorMappings.list.invalidate(),
  })

  return {
    data: vendorMappings.data,
    isLoading: vendorMappings.isLoading,
    error: vendorMappings.error,
    // Replaces any mapping this vendor already has: the server's upsert is keyed on the vendor name.
    upsert: (input: Parameters<typeof upsertMutation.mutateAsync>[0]) =>
      writeOptimistically('vendorMappings', utils.vendorMappings.list, {
        apply: (list) => [
          ...list.filter((v) => v.vendorName !== input.vendorName),
          { id: optimisticId(), source: 'user_defined' as const, ...input },
        ],
        request: () => upsertMutation.mutateAsync(input),
      }),
    bulkRecategorize: bulkRecategorizeMutation.mutateAsync,
  }
}
