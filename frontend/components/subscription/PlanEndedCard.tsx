import { SettingsBody, SettingsCard, SettingsTitle } from '@/components/settings/SettingsBlocks'
import { PlanBenefits, PlanCardFrame, PlanCardHead, PlanCardIconButton } from '@/components/subscription/PlanCardFrame'
import { Button } from '@/components/ui/Button'
import { planDate, type Plan } from '@/lib/subscription/access'

interface PlanEndedCardProps {
  plan: Plan
  /** Left out on the paywall, which is where it would lead. */
  onSubscribe?: () => void
  /** Adds an X, for a page the card is only visiting. */
  onDismiss?: () => void
  /** What a plan gives, where there's room for it. */
  showBenefits?: boolean
}

/** Why connected accounts are missing, and how long there is to get them back as they were. */
export function PlanEndedCard({ plan, onSubscribe, onDismiss, showBenefits = false }: PlanEndedCardProps) {
  const name = plan.period === 'trial' ? 'trial' : 'plan'

  // Over the paywall's own gradient, so a plain card there.
  if (!onSubscribe) {
    return (
      <SettingsCard>
        <SettingsTitle>Your {name} ended on {planDate(plan.expiresAt)}</SettingsTitle>
        <SettingsBody>
          {plan.connectionsRemovedAt
            ? `Subscribe by ${planDate(plan.connectionsRemovedAt)} to get your connected accounts back. After that they’re disconnected and you’d link them again.`
            : 'Subscribe to connect your accounts again.'}
        </SettingsBody>
      </SettingsCard>
    )
  }

  return (
    <PlanCardFrame>
      <PlanCardHead
        badge={plan.period === 'trial' ? 'trial' : 'paid'}
        title={`Your ${name} ended`}
        // While the accounts can still be had back, the deadline matters more than when it ended.
        detail={plan.connectionsRemovedAt ? `Get your accounts back by ${planDate(plan.connectionsRemovedAt)}` : planDate(plan.expiresAt)}
        accessory={onDismiss ? <PlanCardIconButton label="Dismiss" icon="close" onPress={onDismiss} /> : null}
      />
      {showBenefits ? <PlanBenefits /> : null}
      <Button label="Subscribe" onPress={onSubscribe} />
    </PlanCardFrame>
  )
}
