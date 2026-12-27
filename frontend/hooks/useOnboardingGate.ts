import { api } from '@/lib/api/client'
import { useSubscription } from '@/hooks/useSubscription'
import { RARELY_CHANGES_MS } from '@/lib/api/staleTime'
import { onboardingGateStatus, type OnboardingGateStatus } from '@/lib/onboarding/gateStatus'
import { planGateStatus, type PlanGateStatus } from '@/lib/onboarding/planGateStatus'

// Derives onboarding progress from live backend state rather than a local flag, so
// the gate resumes at the correct step even if the app was killed mid-sequence
// (product.md: sign up → BYOK credentials → Plaid Link → category seeding, or with subscriptions on
// sign up → trial → Plaid Link → category seeding).
export function useOnboardingGate(): OnboardingGateStatus | PlanGateStatus {
  const { access, isLoading: subscriptionLoading } = useSubscription()
  // Until the plan loads there is no telling, so it counts as the plan path and waits there.
  const isPlanPath = access !== 'own-keys'
  const hasPlan = access === 'plan'
  const credentials = api.plaidCredentials.get.useQuery(undefined, { staleTime: RARELY_CHANGES_MS })
  const hasCredentials = !!credentials.data

  const accounts = api.accounts.list.useQuery(undefined, { enabled: isPlanPath ? hasPlan : hasCredentials })
  const accountCount = accounts.data?.accounts.length ?? 0
  const itemErrorCount = accounts.data?.itemErrors.length ?? 0

  // An item that fails to load still proves the user linked a bank — see gateStatus.
  const hasLinkedAccount = accountCount > 0 || itemErrorCount > 0

  const categories = api.categories.list.useQuery(undefined, { enabled: isPlanPath || hasLinkedAccount, staleTime: RARELY_CHANGES_MS })

  if (isPlanPath) {
    return planGateStatus({
      subscriptionLoading,
      hasPlan,
      categoriesLoading: categories.isLoading,
      categoryCount: categories.data?.length ?? 0,
      accountsLoading: accounts.isLoading,
      hasLinkedAccount,
    })
  }

  return onboardingGateStatus({
    credentialsLoading: credentials.isLoading,
    hasCredentials,
    accountsLoading: accounts.isLoading,
    accountCount,
    itemErrorCount,
    categoriesLoading: categories.isLoading,
    categoryCount: categories.data?.length ?? 0,
  })
}
