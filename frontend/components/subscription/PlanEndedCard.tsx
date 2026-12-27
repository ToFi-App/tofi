import { PlanCardFrame, PlanCardHead, PlanCardIconButton } from '@/components/subscription/PlanCardFrame'
import { Button } from '@/components/ui/Button'
import { accountsBackBy, planDate, type Plan } from '@/lib/subscription/access'

interface PlanEndedCardProps {
  plan: Plan
  onSubscribe: () => void
  /** Adds an X, for a page the card is only visiting. */
  onDismiss?: () => void
}

/** Why connected accounts are missing, and how long there is to get them back as they were. */
export function PlanEndedCard({ plan, onSubscribe, onDismiss }: PlanEndedCardProps) {
  const isTrial = plan.period === 'trial'

  return (
    <PlanCardFrame>
      <PlanCardHead
        badge={isTrial ? 'trial' : 'paid'}
        title={`Your ${isTrial ? 'trial' : 'plan'} ended`}
        // While the accounts can still be had back, the deadline matters more than when it ended.
        detail={plan.connectionsRemovedAt ? accountsBackBy(plan.connectionsRemovedAt) : planDate(plan.expiresAt)}
        accessory={onDismiss ? <PlanCardIconButton label="Dismiss" icon="close" onPress={onDismiss} /> : null}
      />
      <Button label="Subscribe" onPress={onSubscribe} />
    </PlanCardFrame>
  )
}
