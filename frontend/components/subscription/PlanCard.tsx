import { Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { SettingsBody, StatusPill } from '@/components/settings/SettingsBlocks'
import { AuroraBackdrop } from '@/components/subscription/AuroraBackdrop'
import { UsageBar } from '@/components/subscription/UsageBar'
import { Button } from '@/components/ui/Button'
import { borderRadius, colors, shadow } from '@/constants/theme'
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
 * A running plan, all on one card: what happens next, what it's used on, and where to change it.
 * It heads the Settings screen, so it wears the paywall's colours to stand apart from the rows below.
 */
export function PlanCard({ overview, plan }: { overview: SubscriptionOverview; plan: Plan }) {
  const { manage, isOpening } = useManageApplePlan()
  const isTrial = plan.period === 'trial'

  return (
    <View style={[shadow.sm, { borderRadius: borderRadius.xl, backgroundColor: colors.surface }]}>
      <View className="gap-5 overflow-hidden rounded-xl p-5">
        <AuroraBackdrop size="card" />
        <View className="gap-3">
          <View className="flex-row items-center gap-3">
            <View className="h-10 w-10 items-center justify-center rounded-full bg-primary">
              <Ionicons name="star" size={19} color={colors.textInverse} />
            </View>
            <Text className="flex-1 font-display text-lg text-textPrimary">{isTrial ? 'Free trial' : 'Paid plan'}</Text>
            {/* On white, since the pill's own faint tint sinks into the card's mint. */}
            <View className="rounded-full bg-surface">
              <StatusPill isOn={plan.willRenew} label={plan.willRenew ? 'Active' : 'Ending'} />
            </View>
          </View>
          <SettingsBody>{planNextStep(plan)}</SettingsBody>
        </View>

        <View className="flex-row gap-5">
          {STATS.map(({ kind, label }) => (
            <ConnectionStat key={kind} kind={kind} label={label} usage={overview.connections[kind]} />
          ))}
        </View>

        {isTrial ? <SettingsBody>Unlinking one doesn’t give it back. Fixing a connection doesn’t use one.</SettingsBody> : null}

        <Button label="Manage Subscription" variant="secondary" onPress={() => void manage()} loading={isOpening} />
      </View>
    </View>
  )
}
