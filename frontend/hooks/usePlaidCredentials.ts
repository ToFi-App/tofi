import { api } from '@/lib/api/client'
import { RARELY_CHANGES_MS } from '@/lib/api/staleTime'

export type PlaidEnvironment = 'sandbox' | 'production'

export function usePlaidCredentials() {
  const utils = api.useUtils()
  const credentials = api.plaidCredentials.get.useQuery(undefined, { staleTime: RARELY_CHANGES_MS })
  const capabilities = api.plaidCredentials.capabilities.useQuery(undefined, { staleTime: RARELY_CHANGES_MS })
  const testMutation = api.plaidCredentials.test.useMutation()
  const saveMutation = api.plaidCredentials.save.useMutation({
    // The plan's answer says whether they connect with their own keys, which the next screen goes by.
    onSuccess: () => Promise.all([utils.plaidCredentials.get.invalidate(), utils.plan.get.invalidate()]),
  })

  return {
    data: credentials.data,
    // Production-only until the server says otherwise, so a slow or failed capabilities
    // query can never widen the choice — the server re-checks on save regardless.
    allowedEnvironments: capabilities.data?.allowedEnvironments ?? (['production'] as PlaidEnvironment[]),
    isLoading: credentials.isLoading || capabilities.isLoading,
    error: credentials.error,
    test: testMutation.mutateAsync,
    isTesting: testMutation.isLoading,
    save: saveMutation.mutateAsync,
    isSaving: saveMutation.isLoading,
  }
}
