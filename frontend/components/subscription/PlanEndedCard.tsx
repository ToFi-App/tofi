import { SettingsBody, SettingsCard, SettingsTitle } from '@/components/settings/SettingsBlocks'
import { Button } from '@/components/ui/Button'
import { planDate, type Plan } from '@/lib/subscription/access'

/** Why connected accounts are missing, and how long there is to get them back as they were. */
export function PlanEndedCard({ plan, onSubscribe }: { plan: Plan; onSubscribe?: () => void }) {
  return (
    <SettingsCard>
      <SettingsTitle>Your {plan.period === 'trial' ? 'trial' : 'plan'} ended on {planDate(plan.expiresAt)}</SettingsTitle>
      <SettingsBody>
        {plan.connectionsRemovedAt
          ? `Subscribe by ${planDate(plan.connectionsRemovedAt)} to get your connected accounts back. After that they’re disconnected and you’d link them again.`
          : 'Subscribe to connect your accounts again.'}
      </SettingsBody>
      {onSubscribe ? <Button label="Subscribe" onPress={onSubscribe} /> : null}
    </SettingsCard>
  )
}
