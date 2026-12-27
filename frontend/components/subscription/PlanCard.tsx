import { ActivityIndicator, Text, View } from 'react-native'
import { PlanCardFrame, PlanCardHead, PlanCardIconButton } from '@/components/subscription/PlanCardFrame'
import { UsageBar } from '@/components/subscription/UsageBar'
import { colors } from '@/constants/theme'
import { useManageApplePlan } from '@/hooks/useManageApplePlan'
import { haptics } from '@/lib/ui/haptics'
import { planNextStep, usageLabel, type ConnectionKind, type ConnectionUsage, type Plan, type SubscriptionOverview } from '@/lib/subscription/access'

const STATS: Array<{ kind: ConnectionKind; label: string }> = [
  { kind: 'bank', label: 'Banks' },
  { kind: 'brokerage', label: 'Investments' },
]

/** How many of one kind are connected, or on a trial, how many of its share are used. */
function ConnectionStat({ kind, label, usage }: { kind: ConnectionKind; label: string; usage: ConnectionUsage }) {
  const { used, limit } = usage
  return (
    <View className="flex-1 gap-2" accessible accessibilityLabel={usageLabel(kind, usage) ?? `${label} connected: ${used}`}>
      <View>
        <Text className="font-display text-lg text-textPrimary">{limit === null ? used : `${used} of ${limit}`}</Text>
        <Text className="font-sansMed text-sm text-textPrimary">{limit === null ? label : `${label} used`}</Text>
      </View>
      {limit === null ? null : <UsageBar used={used} limit={limit} onGradient />}
    </View>
  )
}

/**
 * A running plan, all on one card: how long is left, what it's used on, and where to change it. What
 * unlinking costs is said when someone goes to unlink (unlinkWarning), not here.
 */
export function PlanCard({ overview, plan }: { overview: SubscriptionOverview; plan: Plan }) {
  const { manage, isOpening } = useManageApplePlan()
  const isTrial = plan.period === 'trial'

  return (
    <PlanCardFrame>
      <PlanCardHead
        badge={isTrial ? 'trial' : 'paid'}
        title={isTrial ? 'Free trial' : 'Paid plan'}
        detail={planNextStep(plan)}
        accessory={
          <PlanCardIconButton
            label="Manage Subscription"
            icon="settings-sharp"
            onPress={() => {
              haptics.tap()
              void manage()
            }}
            disabled={isOpening}
          >
            {isOpening ? <ActivityIndicator size="small" color={colors.textPrimary} /> : null}
          </PlanCardIconButton>
        }
      />
      <View className="flex-row gap-5">
        {STATS.map(({ kind, label }) => (
          <ConnectionStat key={kind} kind={kind} label={label} usage={overview.connections[kind]} />
        ))}
      </View>
    </PlanCardFrame>
  )
}
