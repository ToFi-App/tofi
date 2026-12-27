import { View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors } from '@/constants/theme'
import { MarkWell, SheetRow } from '@/components/accounts/SheetRow'
import { UsageBar } from '@/components/subscription/UsageBar'
import { lockedReason, usageLabel, type ConnectionKind, type SubscriptionOverview } from '@/lib/subscription/access'

const ROWS: Array<{ kind: ConnectionKind; title: string; detail: string; icon: 'business' | 'trending-up' }> = [
  { kind: 'bank', title: 'Connect a bank', detail: 'Checking, savings and credit cards', icon: 'business' },
  { kind: 'brokerage', title: 'Connect investments', detail: 'Brokerage and retirement accounts', icon: 'trending-up' },
]

/** The two things a ToFi plan connects, each with how much of the trial's share is used. */
export function PlanConnectRows({
  overview,
  onConnect,
  disabled = false,
}: {
  overview: SubscriptionOverview
  onConnect: (kind: ConnectionKind) => void
  disabled?: boolean
}) {
  return (
    <View className="gap-2.5">
      {ROWS.map(({ kind, title, detail, icon }) => {
        const usage = overview.connections[kind]
        const locked = overview.plan ? lockedReason(usage, overview.plan) : null
        const label = usageLabel(kind, usage)
        return (
          <SheetRow
            key={kind}
            onPress={() => onConnect(kind)}
            disabled={disabled || locked !== null}
            accessibilityLabel={[title, label, locked].filter(Boolean).join('. ')}
            mark={
              <MarkWell tint={colors.primaryMuted}>
                <Ionicons name={icon} size={18} color={colors.primary} />
              </MarkWell>
            }
            title={title}
            subtitle={locked ?? label ?? detail}
          >
            {usage.limit !== null ? (
              <View className="pb-0.5 pt-1.5">
                <UsageBar used={usage.used} limit={usage.limit} />
              </View>
            ) : null}
          </SheetRow>
        )
      })}
    </View>
  )
}
