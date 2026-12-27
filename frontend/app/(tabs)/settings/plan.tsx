import { Stack } from 'expo-router'
import { ScrollView } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { TabBarSpacer, useTabBarOverlap } from '@/components/navigation/FloatingTabs'
import { Paywall } from '@/components/subscription/Paywall'
import { PlanEndedCard } from '@/components/subscription/PlanEndedCard'
import { PlanStatus } from '@/components/subscription/PlanStatus'
import { EmptyState } from '@/components/ui/EmptyState'
import { LoadingScreen } from '@/components/ui/LoadingScreen'
import { useSubscription } from '@/hooks/useSubscription'

/** iOS's own navigation bar height, below the status bar. */
const NAV_BAR_HEIGHT = 44

export default function PlanScreen() {
  const insets = useSafeAreaInsets()
  const tabBarOverlap = useTabBarOverlap()
  const { overview, isLoading, retry } = useSubscription()
  if (isLoading) return <LoadingScreen />
  // Never sell a plan on a guess: someone with their own keys, or already paying, looks the same here.
  if (!overview) return <EmptyState message="Couldn’t load your plan." actionLabel="Try Again" onAction={retry} />
  if (overview.ownKeys) return <EmptyState message="You connect with your own Plaid keys, so you don’t need a plan." />
  const { plan } = overview

  if (plan?.active) {
    return (
      <ScrollView contentInsetAdjustmentBehavior="automatic" className="flex-1" contentContainerClassName="gap-6 px-5 py-6">
        <Stack.Screen options={{ title: 'Plan', headerTransparent: false }} />
        <PlanStatus overview={overview} plan={plan} />
        <TabBarSpacer />
      </ScrollView>
    )
  }

  return (
    <>
      {/* The backdrop runs up behind the bar, leaving only its back button. */}
      <Stack.Screen options={{ title: '', headerTransparent: true, headerStyle: { backgroundColor: 'transparent' } }} />
      <Paywall
        insets={{ top: insets.top + NAV_BAR_HEIGHT, bottom: insets.bottom + tabBarOverlap }}
        notice={plan ? <PlanEndedCard plan={plan} /> : null}
      />
    </>
  )
}
