import { Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { UsageBar } from '@/components/subscription/UsageBar'
import { Button } from '@/components/ui/Button'
import { colors } from '@/constants/theme'
import { useManageApplePlan } from '@/hooks/useManageApplePlan'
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
      {limit === null ? null : <UsageBar used={used} limit={limit} />}
    </View>
  )
}

/**
 * A running plan, all on one card: how long is left, what it's used on, and where to change it. What
 * unlinking costs is said when someone goes to unlink (unlinkWarning), not here.
 */
export function PlanCard({ overview, plan }: { overview: SubscriptionOverview; plan: Plan }) {
  const { manage, isOpening } = useManageApplePlan()

  return (
    <View className="gap-5 rounded-xl bg-planCard p-5">
      <View className="flex-row items-center gap-3">
        <View className="h-10 w-10 items-center justify-center rounded-full bg-primary">
          <Ionicons name="star" size={19} color={colors.textInverse} />
        </View>
        <View className="flex-1">
          <Text className="font-display text-lg text-textPrimary">{plan.period === 'trial' ? 'Free trial' : 'Paid plan'}</Text>
          <Text className="font-sansMed text-sm text-textPrimary">{planNextStep(plan)}</Text>
        </View>
      </View>

      <View className="flex-row gap-5">
        {STATS.map(({ kind, label }) => (
          <ConnectionStat key={kind} kind={kind} label={label} usage={overview.connections[kind]} />
        ))}
      </View>

      <Button label="Manage Subscription" variant="secondary" onPress={() => void manage()} loading={isOpening} />
    </View>
  )
}
