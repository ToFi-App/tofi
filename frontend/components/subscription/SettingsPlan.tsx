import { router } from 'expo-router'
import { PlanCard } from '@/components/subscription/PlanCard'
import { PlanBenefits, PlanCardFrame, PlanCardHead } from '@/components/subscription/PlanCardFrame'
import { PlanEndedCard } from '@/components/subscription/PlanEndedCard'
import { Button } from '@/components/ui/Button'
import { useSubscription } from '@/hooks/useSubscription'

/**
 * The plan at the top of Settings. A running one is shown and managed right here; without one, the
 * card leads to the paywall. Nothing for someone on their own Plaid keys, or until the plan loads.
 */
export function SettingsPlan() {
  const { access, overview } = useSubscription()
  if (access === 'own-keys' || !overview) return null

  const { plan } = overview
  const openPaywall = () => router.push('/(tabs)/settings/plan')
  if (plan?.active) return <PlanCard overview={overview} plan={plan} />
  if (plan) return <PlanEndedCard plan={plan} onSubscribe={openPaywall} showBenefits />

  return (
    <PlanCardFrame>
      <PlanCardHead badge="paid" title="ToFi plan" detail="Connect your banks and investments" />
      <PlanBenefits />
      <Button label="See the Plan" onPress={openPaywall} />
    </PlanCardFrame>
  )
}
