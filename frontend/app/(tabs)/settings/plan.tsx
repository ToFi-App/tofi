import { ScrollView } from 'react-native'
import { TabBarSpacer } from '@/components/navigation/FloatingTabs'
import { PlanOffer } from '@/components/subscription/PlanOffer'
import { PlanEndedCard } from '@/components/subscription/PlanEndedCard'
import { PlanStatus } from '@/components/subscription/PlanStatus'
import { EmptyState } from '@/components/ui/EmptyState'
import { LoadingScreen } from '@/components/ui/LoadingScreen'
import { useSubscription } from '@/hooks/useSubscription'

export default function PlanScreen() {
  const { overview, isLoading, retry } = useSubscription()
  if (isLoading) return <LoadingScreen />
  // Never sell a plan on a guess: someone with their own keys, or already paying, looks the same here.
  if (!overview) return <EmptyState message="Couldn’t load your plan." actionLabel="Try Again" onAction={retry} />
  if (overview.ownKeys) return <EmptyState message="You connect with your own Plaid keys, so you don’t need a plan." />
  const { plan } = overview

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" className="flex-1" contentContainerClassName="gap-6 px-5 py-6">
      {plan?.active ? (
        <PlanStatus overview={overview} plan={plan} />
      ) : (
        <>
          {plan ? <PlanEndedCard plan={plan} /> : null}
          <PlanOffer />
        </>
      )}
      <TabBarSpacer />
    </ScrollView>
  )
}
