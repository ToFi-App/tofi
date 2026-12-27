import { ActivityIndicator, Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { AuroraBackdrop } from '@/components/subscription/AuroraBackdrop'
import { UsageBar } from '@/components/subscription/UsageBar'
import { borderRadius, colors, shadow } from '@/constants/theme'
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

  return (
    <View style={[shadow.sm, { borderRadius: borderRadius.xl, backgroundColor: colors.surface }]}>
      <View className="gap-5 overflow-hidden rounded-xl p-5">
        <AuroraBackdrop tone="card" />
        <View className="flex-row items-center gap-3">
          <View className="h-10 w-10 items-center justify-center rounded-full bg-surface">
            <Ionicons name="star" size={19} color={colors.primary} />
          </View>
          <View className="flex-1">
            {/* The gear shares the name's line, so it centres on the name rather than on both lines. */}
            <View className="flex-row items-center justify-between gap-3">
              <Text className="font-display text-lg text-textPrimary">{plan.period === 'trial' ? 'Free trial' : 'Paid plan'}</Text>
              <Pressable
                onPress={() => {
                  haptics.tap()
                  void manage()
                }}
                disabled={isOpening}
                // Small to look at, but still a 44pt target.
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Manage Subscription"
                accessibilityState={{ disabled: isOpening }}
                className="h-7 w-7 items-center justify-center rounded-full bg-primary active:opacity-80"
              >
                {isOpening ? (
                  <ActivityIndicator size="small" color={colors.textInverse} />
                ) : (
                  <Ionicons name="settings-sharp" size={14} color={colors.textInverse} />
                )}
              </Pressable>
            </View>
            <Text className="font-sansMed text-sm text-textPrimary">{planNextStep(plan)}</Text>
          </View>
        </View>

        <View className="flex-row gap-5">
          {STATS.map(({ kind, label }) => (
            <ConnectionStat key={kind} kind={kind} label={label} usage={overview.connections[kind]} />
          ))}
        </View>
      </View>
    </View>
  )
}
