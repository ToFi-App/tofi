import type { QueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { resetOptimisticWrites } from '@/lib/api/optimistic'
import { shouldResetCache } from '@/lib/auth/shouldResetCache'
import { clearTransactionCache } from '@/lib/storage/mmkv'
import { clearPersistedQueryCache } from '@/lib/storage/queryPersister'
import { outboxes } from '@/lib/outbox/outbox'
import { cancelTrialReminder } from '@/lib/subscription/trialReminder'
import { syncDriver } from '@/lib/transactions/syncDriver'
import { onSessionChange } from '@/lib/supabase/auth'

/**
 * Empties both on-device caches whenever the signed-in user changes.
 *
 * Listens at the auth layer rather than in the sign-out handler so it covers every way a
 * session can end — the Sign Out row, or the server rejecting the refresh token — not just
 * the one the user taps. Being offline isn't one of them (watchSession).
 *
 * Clearing the query cache alone was not enough: the transaction feed reads its rows from
 * MMKV, not from React Query, so signing out and back in kept serving the old cache.
 *
 * Takes the client as an argument instead of calling `useQueryClient`, because it runs in
 * the same component that creates the `QueryClientProvider` and so sits above the context.
 */
export function useResetCacheOnUserChange(queryClient: QueryClient): void {
  // The user whose data the cache currently holds. A ref, not state: this drives an
  // imperative cache reset and must never itself trigger a re-render.
  const cachedUserId = useRef<string | null | undefined>(undefined)

  useEffect(() => {
    return onSessionChange((session) => {
      const nextUserId = session?.user.id ?? null
      if (shouldResetCache(cachedUserId.current, nextUserId)) {
        // First, so a write still in flight can't put the previous user's list back.
        resetOptimisticWrites()
        queryClient.clear()
        clearTransactionCache()
        // The persisted snapshot too, not just the live cache: the persister writes on a
        // throttle, so an app killed right after this clear could otherwise hand the previous
        // user's queries to the next launch.
        clearPersistedQueryCache()
        // The driver keeps its cooldown and in-flight state in module scope, which outlives
        // any session. Left alone, the returning user's first sync would be suppressed as a
        // duplicate of one run for the user who just signed out.
        syncDriver.reset()
        // Let go of, not erased: see close(). Signing out by choice erases it (lib/supabase/auth.ts).
        outboxes.close()
        // About the plan of whoever just left; the next person's is scheduled once theirs loads.
        void cancelTrialReminder()
      }
      cachedUserId.current = nextUserId

      // Opened offline, the screens show saved data over requests that failed. A new token means the
      // connection is back, so ask again. Mostly there is nothing to do: tokens refresh every hour.
      void queryClient.refetchQueries({ type: 'active', predicate: (query) => query.state.status === 'error' })
    })
  }, [queryClient])
}
