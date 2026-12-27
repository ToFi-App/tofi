import { useCallback, useMemo, useState } from 'react'
import { RefreshControl } from 'react-native'
import { api } from '@/lib/api/client'
import { colors } from '@/constants/theme'
import { useSubscriptionModel } from '@/lib/featureFlags/subscriptionModel'
import { shouldReloadInvestments } from '@/lib/investments/availability'
import { haptics } from '@/lib/ui/haptics'

// Shared by every screen, so pulling on one and then another still counts as a repeat.
let investmentsReloadedAt: number | null = null

/**
 * Wires a pull-down gesture to a full data refresh: re-runs the Plaid transaction sync
 * (via the feed's `refresh`, which coalesces overlapping syncs into one in-flight promise)
 * and refetches accounts — balances live on accounts.list, which the sync doesn't touch.
 * With the subscription-model flag on, holdings, trades and deposits reload too, from what Plaid has already collected: never
 * /investments/refresh, which bills every call.
 *
 * Returns a ready-to-mount element for the scrollable's `refreshControl` prop; the spinner
 * stays up until both the sync round and the accounts refetch have settled.
 */
export function usePullToRefresh(refresh: () => Promise<void>) {
  const utils = api.useUtils()
  const isFlagOn = useSubscriptionModel()
  const [refreshing, setRefreshing] = useState(false)

  const onRefresh = useCallback(async () => {
    // The pull has passed the point where it refreshes: a tap marks the catch, as in Mail.
    haptics.tap()
    setRefreshing(true)
    try {
      const now = Date.now()
      if (isFlagOn && shouldReloadInvestments(investmentsReloadedAt, now)) {
        investmentsReloadedAt = now
        // Not waited for: Plaid can take a minute over two years of trades, and the page already says
        // when they're loading. One that fails keeps what it had.
        void utils.investments.holdings.invalidate()
        void utils.investments.activity.invalidate()
        void utils.investments.transactions.invalidate()
        void utils.investments.syncedAt.invalidate()
      }
      // Lists that are otherwise reused for an hour, in case another device changed them. Not waited
      // for: the pull is about balances and transactions.
      void utils.categories.list.invalidate()
      void utils.subcategories.list.invalidate()
      void utils.plaidCategoryMappings.list.invalidate()
      void utils.vendorMappings.list.invalidate()
      void utils.accountOrders.list.invalidate()
      void utils.accounts.listInstitutions.invalidate()
      await Promise.all([refresh(), utils.accounts.list.invalidate()])
    } finally {
      setRefreshing(false)
    }
  }, [refresh, utils, isFlagOn])

  return useMemo(
    () => <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />,
    [refreshing, onRefresh],
  )
}
