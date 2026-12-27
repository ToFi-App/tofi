import { Text, View } from 'react-native'
import { SettingsBody, SettingsCard, SettingsHeading, SettingsTitle, StatusPill } from '@/components/settings/SettingsBlocks'
import { UsageBar } from '@/components/subscription/UsageBar'
import { Button } from '@/components/ui/Button'
import { useManageApplePlan } from '@/hooks/useManageApplePlan'
import { planNextStep, usageLabel, type ConnectionKind, type Plan, type SubscriptionOverview } from '@/lib/subscription/access'

const KINDS: ConnectionKind[] = ['bank', 'brokerage']

/** A running plan: what happens next, what it's used on, and where to change it. */
export function PlanStatus({ overview, plan }: { overview: SubscriptionOverview; plan: Plan }) {
  const { manage, isOpening } = useManageApplePlan()
  const isTrial = plan.period === 'trial'

  return (
    <View className="gap-6">
      <SettingsCard>
        <View className="flex-row items-center justify-between">
          <SettingsTitle>{isTrial ? 'Free trial' : 'Monthly plan'}</SettingsTitle>
          <StatusPill isOn={plan.willRenew} label={plan.willRenew ? 'Active' : 'Ending'} />
        </View>
        <SettingsBody>{planNextStep(plan)}</SettingsBody>
      </SettingsCard>

      {isTrial ? (
        <View className="gap-2">
          <SettingsHeading>Connections in your trial</SettingsHeading>
          <SettingsCard>
            {KINDS.map((kind) => {
              const usage = overview.connections[kind]
              return usage.limit === null ? null : (
                <View key={kind} className="gap-2 py-1">
                  <Text className="font-sansMed text-sm text-textPrimary">{usageLabel(kind, usage)}</Text>
                  <UsageBar used={usage.used} limit={usage.limit} />
                </View>
              )
            })}
            <SettingsBody>Unlinking one doesn’t give it back. Fixing a connection doesn’t use one.</SettingsBody>
          </SettingsCard>
        </View>
      ) : null}

      <Button label="Manage Subscription" variant="secondary" onPress={() => void manage()} loading={isOpening} />
    </View>
  )
}
