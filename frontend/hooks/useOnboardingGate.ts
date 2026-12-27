import { api } from '@/lib/api/client'
import { useSubscription } from '@/hooks/useSubscription'
import { RARELY_CHANGES_MS } from '@/lib/api/staleTime'
import { ACCOUNTS_INPUT } from '@/lib/accounts/logos'
import { onboardingGateStatus, type OnboardingGateStatus } from '@/lib/onboarding/gateStatus'
import { planGateStatus, type PlanGateStatus } from '@/lib/onboarding/planGateStatus'

// Derives onboarding progress from live backend state rather than a local flag, so
// the gate resumes at the correct step even if the app was killed mid-sequence
// (product.md: sign up → BYOK credentials → Plaid Link → category seeding, or with subscriptions on
// sign up → trial → Plaid Link → category seeding).
export function useOnboardingGate(): { status: OnboardingGateStatus | PlanGateStatus; retry: () => void } {
  const { access, isLoading: subscriptionLoading, isFailed: subscriptionFailed, retry: retrySubscription } = useSubscription()
  // Until the plan loads there is no telling, so it counts as the plan path and waits there.
  const isPlanPath = access !== 'own-keys'
  const hasPlan = access === 'plan'
  const credentials = api.plaidCredentials.get.useQuery(undefined, { staleTime: RARELY_CHANGES_MS })
  const hasCredentials = !!credentials.data

  const accounts = api.accounts.list.useQuery(ACCOUNTS_INPUT, { enabled: isPlanPath ? hasPlan : hasCredentials })
  const accountCount = accounts.data?.accounts.length ?? 0
  const itemErrorCount = accounts.data?.itemErrors.length ?? 0

  // An item that fails to load still proves the user linked a bank — see gateStatus.
  const hasLinkedAccount = accountCount > 0 || itemErrorCount > 0

  const categories = api.categories.list.useQuery(undefined, { enabled: isPlanPath || hasLinkedAccount, staleTime: RARELY_CHANGES_MS })

  const failed = (query: { isError: boolean; data: unknown }) => query.isError && query.data === undefined
  const retry = () => {
    if (subscriptionFailed) retrySubscription()
    for (const query of [credentials, accounts, categories]) if (failed(query)) void query.refetch()
  }

  if (isPlanPath) {
    const status = planGateStatus({
      subscriptionLoading,
      subscriptionFailed,
      hasPlan,
      categoriesLoading: categories.isLoading,
      categoriesFailed: failed(categories),
      categoryCount: categories.data?.length ?? 0,
      accountsLoading: accounts.isLoading,
      accountsFailed: failed(accounts),
      hasLinkedAccount,
    })
    return { status, retry }
  }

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
  return { status, retry }
}
