import { api } from '@/lib/api/client'
import { RARELY_CHANGES_MS } from '@/lib/api/staleTime'
import { ACCOUNTS_INPUT } from '@/lib/accounts/logos'
import { onboardingGateStatus, type OnboardingGateStatus } from '@/lib/onboarding/gateStatus'

export type { OnboardingGateStatus }

// Derives onboarding progress from live backend state rather than a local flag, so
// the gate resumes at the correct step even if the app was killed mid-sequence
// (product.md: sign up → BYOK credentials → Plaid Link → category seeding).
export function useOnboardingGate(): { status: OnboardingGateStatus; retry: () => void } {
  const credentials = api.plaidCredentials.get.useQuery(undefined, { staleTime: RARELY_CHANGES_MS })
  const hasCredentials = !!credentials.data

  const accounts = api.accounts.list.useQuery(ACCOUNTS_INPUT, { enabled: hasCredentials })
  const accountCount = accounts.data?.accounts.length ?? 0
  const itemErrorCount = accounts.data?.itemErrors.length ?? 0

  // An item that fails to load still proves the user linked a bank — see gateStatus.
  const hasLinkedAccount = accountCount > 0 || itemErrorCount > 0

  const categories = api.categories.list.useQuery(undefined, { enabled: hasLinkedAccount, staleTime: RARELY_CHANGES_MS })

  const failed = (query: { isError: boolean; data: unknown }) => query.isError && query.data === undefined

  const status = onboardingGateStatus({
    credentialsLoading: credentials.isLoading,
    credentialsFailed: failed(credentials),
    hasCredentials,
    accountsLoading: accounts.isLoading,
    accountsFailed: failed(accounts),
    accountCount,
    itemErrorCount,
    categoriesLoading: categories.isLoading,
    categoriesFailed: failed(categories),
    categoryCount: categories.data?.length ?? 0,
  })
  const retry = () => {
    for (const query of [credentials, accounts, categories]) if (failed(query)) void query.refetch()
  }
  return { status, retry }
}
