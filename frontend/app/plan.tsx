import { useEffect } from 'react'
import { Redirect, router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Paywall } from '@/components/subscription/Paywall'
import { EmptyState } from '@/components/ui/EmptyState'
import { LoadingScreen } from '@/components/ui/LoadingScreen'
import { useSubscription } from '@/hooks/useSubscription'
import { useSession } from '@/lib/supabase/auth'

/** iOS's own navigation bar height, below the status bar. */
const NAV_BAR_HEIGHT = 44

/**
 * The paywall, reached from Settings, Net Worth and anywhere an account can be added. Outside the tabs, so
 * the tab bar doesn't sit over the offer. A running plan has nothing to sell: it goes back to where the
 * user came from, which is also how a purchase ends. The plan itself is shown in Settings (SettingsPlan).
 */
export default function PlanScreen() {
  const insets = useSafeAreaInsets()
  const { session, isLoading: isSessionLoading } = useSession()
  const { overview, isLoading, retry } = useSubscription()
  const plan = overview?.plan ?? null
  const isActive = plan?.active === true

  useEffect(() => {
    if (!isActive) return
    if (router.canGoBack()) router.back()
    else router.replace('/settings')
  }, [isActive])

  if (isSessionLoading || isLoading) return <LoadingScreen />
  if (!session) return <Redirect href="/(auth)/login" />
  // Never sell a plan on a guess: someone with their own keys, or already paying, looks the same here.
  if (!overview) return <EmptyState message="Couldn’t load your plan." actionLabel="Try Again" onAction={retry} />
  if (overview.ownKeys) return <EmptyState message="You connect with your own Plaid keys, so you don’t need a plan." />

  // Still drawn once a plan is running, so the page isn't blank while it slides away.
  return <Paywall insets={{ top: insets.top + NAV_BAR_HEIGHT, bottom: insets.bottom }} endedPlan={plan && !isActive ? plan : null} />
}
