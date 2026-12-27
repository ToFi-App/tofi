import { router } from 'expo-router'
import { PlanCard } from '@/components/subscription/PlanCard'
import { PlanEndedCard } from '@/components/subscription/PlanEndedCard'
import { PlanIntroCard } from '@/components/subscription/PlanIntroCard'
import { useSubscription } from '@/hooks/useSubscription'

/**
 * The plan at the top of Settings. A running one is shown and managed right here; without one, the
 * card leads to the paywall. Nothing for someone on their own Plaid keys, or until the plan loads.
 */
export function SettingsPlan() {
  const { access, overview } = useSubscription()
  if (access === 'own-keys' || !overview) return null

  const { plan } = overview
  const openPaywall = () => router.push('/plan')
  if (plan?.active) return <PlanCard overview={overview} plan={plan} />
  if (plan) return <PlanEndedCard plan={plan} onSubscribe={openPaywall} />

  return <PlanIntroCard onTour={() => router.push('/tour')} onSeePlan={openPaywall} />
}
