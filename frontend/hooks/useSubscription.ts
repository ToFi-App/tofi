import { useEffect } from 'react'
import { api } from '@/lib/api/client'
import { OWN_PLAID_KEYS_FLAG } from '@/lib/featureFlags/flags'
import { useSubscriptionModel } from '@/lib/featureFlags/subscriptionModel'
import { useFeatureFlag } from '@/lib/featureFlags/useFeatureFlag'
import { connectionAccess } from '@/lib/subscription/access'

/** The ended plans already asked about since the app opened, by when they ended. */
const checkedEnds = new Set<string>()

/** This user's plan and what it lets them connect. Asks the backend for nothing while the flag is off. */
export function useSubscription() {
  const isFlagOn = useSubscriptionModel()
  const canAddOwnKeys = useFeatureFlag(OWN_PLAID_KEYS_FLAG)
  const utils = api.useUtils()
  const query = api.plan.get.useQuery(undefined, { enabled: isFlagOn })
  const { mutate, mutateAsync } = api.plan.refresh.useMutation({
    onSuccess: async (overview) => {
      utils.plan.get.setData(undefined, overview)
      // A plan starting or ending changes which connections can be read.
      await Promise.all([utils.accounts.list.invalidate(), utils.accounts.listInstitutions.invalidate()])
    },
  })

  // A plan that just ran out may have renewed without the backend having heard yet.
  const endedAt = query.data?.plan && !query.data.plan.active ? query.data.plan.expiresAt : null
  useEffect(() => {
    if (!endedAt || checkedEnds.has(endedAt)) return
    checkedEnds.add(endedAt)
    mutate()
  }, [endedAt, mutate])

  return {
    isFlagOn,
    overview: query.data,
    access: connectionAccess(isFlagOn, query.data),
    /** May use their own Plaid keys instead of a plan. The backend checks the same flag when they're saved. */
    canAddOwnKeys,
    isLoading: isFlagOn && query.isLoading,
    /** Couldn't be loaded and nothing is saved, which says nothing about a plan. */
    isFailed: isFlagOn && query.isError && query.data === undefined,
    /** Tries again after a failed load, which leaves `overview` undefined and says nothing about a plan. */
    retry: () => void query.refetch(),
    /** Asks RevenueCat again, for right after buying or restoring. */
    refresh: mutateAsync,
  }
}
