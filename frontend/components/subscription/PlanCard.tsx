import { ActivityIndicator, Text, View } from 'react-native'
import { PlanCardFrame, PlanCardHead, PlanCardIconButton } from '@/components/subscription/PlanCardFrame'
import { TrialRing } from '@/components/subscription/TrialRing'
import { UsageBar } from '@/components/subscription/UsageBar'
import { TintedIcon } from '@/components/ui/TintedIcon'
import { usePageTint } from '@/components/widgets/PageTint'
import { colors, newTabsType } from '@/constants/theme'
import { useManageApplePlan } from '@/hooks/useManageApplePlan'
import { haptics } from '@/lib/ui/haptics'
import { daysUntil, planNextStep, usageLabel, type ConnectionKind, type ConnectionUsage, type Plan, type SubscriptionOverview } from '@/lib/subscription/access'

const KINDS: Array<{ kind: ConnectionKind; label: string; icon: 'business' | 'trending-up' }> = [
  { kind: 'bank', label: 'Banks', icon: 'business' },
  { kind: 'brokerage', label: 'Investments', icon: 'trending-up' },
]

/** How many of a trial's share of one kind are used. */
function TrialStat({ kind, label, usage }: { kind: ConnectionKind; label: string; usage: ConnectionUsage & { limit: number } }) {
  const isNew = usePageTint() != null
  return (
    <View className="flex-1 gap-2" accessible accessibilityLabel={usageLabel(kind, usage) ?? undefined}>
      <View>
        <Text className={isNew ? undefined : 'font-display text-lg text-textPrimary'} style={isNew ? [newTabsType.small, { color: colors.textPrimary }] : undefined}>
          {`${usage.used} of ${usage.limit}`}
        </Text>
        <Text className="font-sansMed text-sm text-textPrimary">{label} used</Text>
      </View>
      <UsageBar used={usage.used} limit={usage.limit} />
    </View>
  )
}

/** How many of one kind are connected, on a plan without limits. */
function ConnectedRow({ label, icon, used }: { label: string; icon: 'business' | 'trending-up'; used: number }) {
  return (
    <View className="flex-row items-center gap-3" accessible accessibilityLabel={`${label} connected: ${used}`}>
      <TintedIcon name={icon} color={colors.primary} size={32} />
      <Text className="flex-1 font-sansMed text-base text-textPrimary">{label}</Text>
      <Text className="font-sansSemi text-base text-textPrimary">{used}</Text>
    </View>
  )
}

/**
 * A running plan, all on one card: a trial leads with the days it has left and what they're used on, a paid plan
 * with when it renews and what's connected. What unlinking costs is said when someone goes to unlink
 * (unlinkWarning), not here.
 */
export function PlanCard({ overview, plan }: { overview: SubscriptionOverview; plan: Plan }) {
  const { manage, isOpening } = useManageApplePlan()
  const isTrial = plan.period === 'trial'
  // The redesigned Settings counts what's linked on its Banks card, right under this one.
  const isNew = usePageTint() != null
  const days = daysUntil(plan.expiresAt)

  return (
    <PlanCardFrame>
      <PlanCardHead
        badge={isTrial ? <TrialRing days={days} /> : 'paid'}
        title={!isTrial ? 'Paid plan' : days === 0 ? 'Trial ends today' : `${days === 1 ? 'day' : 'days'} left in trial`}
        titleLabel={isTrial && days > 0 ? `${days} ${days === 1 ? 'day' : 'days'} left in trial` : undefined}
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
      {isTrial ? (
        <View className="flex-row gap-5">
          {KINDS.map(({ kind, label }) => {
            const usage = overview.connections[kind]
            return usage.limit === null ? null : <TrialStat key={kind} kind={kind} label={label} usage={{ ...usage, limit: usage.limit }} />
          })}
        </View>
      ) : isNew ? null : (
        <>
          <View className="-mr-4 h-px bg-border" style={{ marginLeft: 56 }} />
          {KINDS.map(({ kind, label, icon }) => (
            <ConnectedRow key={kind} label={label} icon={icon} used={overview.connections[kind].used} />
          ))}
        </>
      )}
    </PlanCardFrame>
  )
}
