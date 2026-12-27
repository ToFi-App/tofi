import { api } from '@/lib/api/client'
import { newId } from '@/lib/api/newId'
import { RARELY_CHANGES_MS } from '@/lib/api/staleTime'
import { vendorOutbox } from '@/lib/outbox/outbox'
import type { VendorMapping } from '@/types/domain'
import { useQueued } from './useQueued'

export function useVendorMappings() {
  const utils = api.useUtils()
  const vendorMappings = api.vendorMappings.list.useQuery(undefined, { staleTime: RARELY_CHANGES_MS })
  const bulkRecategorizeMutation = api.vendorMappings.bulkRecategorize.useMutation({
    onSuccess: () => utils.vendorMappings.list.invalidate(),
  })

  return {
    data: useQueued(vendorMappings.data, vendorOutbox),
    isLoading: vendorMappings.isLoading,
    error: vendorMappings.error,
    // Saved through a queue, like useManualTransactions. Replaces any mapping this vendor already has: the
    // server's upsert is keyed on the vendor name.
    upsert: async (input: Omit<VendorMapping, 'id' | 'source'>) => vendorOutbox.save({ id: newId(), source: 'user_defined', ...input }),
    bulkRecategorize: bulkRecategorizeMutation.mutateAsync,
  }
}
