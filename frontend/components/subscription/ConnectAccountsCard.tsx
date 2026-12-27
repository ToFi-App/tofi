import { router } from 'expo-router'
import { PlanEndedCard } from '@/components/subscription/PlanEndedCard'
import { SettingsBody, SettingsCard, SettingsTitle } from '@/components/settings/SettingsBlocks'
import { Button } from '@/components/ui/Button'
import { useSubscription } from '@/hooks/useSubscription'

/**
 * Shown above the accounts when no bank is connected or the plan that connected them ended, in place
 * of a page that says to connect one: without a bank there is still cash and Apple Card to see.
 */
export function ConnectAccountsCard({ hasConnections, onConnect }: { hasConnections: boolean; onConnect: () => void }) {
  const { access, overview } = useSubscription()
  if (access === 'own-keys' || !overview) return null

  const openPlan = () => router.push('/(tabs)/settings/plan')
  if (overview.plan && !overview.plan.active) return <PlanEndedCard plan={overview.plan} onSubscribe={openPlan} />
  if (hasConnections) return null

  return (
    <SettingsCard>
      <SettingsTitle>Connect your accounts</SettingsTitle>
      <SettingsBody>See your balances and spending update on their own.</SettingsBody>
      <Button label={access === 'plan' ? 'Connect' : 'See the Plan'} onPress={access === 'plan' ? onConnect : openPlan} />
    </SettingsCard>
  )
}
