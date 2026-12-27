import { Pressable, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { SettingsBody, SettingsCard, SettingsTitle } from '@/components/settings/SettingsBlocks'
import { Button } from '@/components/ui/Button'
import { colors } from '@/constants/theme'
import { planDate, type Plan } from '@/lib/subscription/access'

interface PlanEndedCardProps {
  plan: Plan
  onSubscribe?: () => void
  /** Adds an X, for a page the card is only visiting. */
  onDismiss?: () => void
}

/** Why connected accounts are missing, and how long there is to get them back as they were. */
export function PlanEndedCard({ plan, onSubscribe, onDismiss }: PlanEndedCardProps) {
  return (
    <SettingsCard>
      <View className="flex-row items-center justify-between gap-3">
        <SettingsTitle>Your {plan.period === 'trial' ? 'trial' : 'plan'} ended on {planDate(plan.expiresAt)}</SettingsTitle>
        {onDismiss ? (
          <Pressable
            onPress={onDismiss}
            accessibilityRole="button"
            accessibilityLabel="Dismiss"
            className="-m-3 h-11 w-11 items-center justify-center active:opacity-60"
          >
            <Ionicons name="close" size={20} color={colors.textPrimary} />
          </Pressable>
        ) : null}
      </View>
      <SettingsBody>
        {plan.connectionsRemovedAt
          ? `Subscribe by ${planDate(plan.connectionsRemovedAt)} to get your connected accounts back. After that they’re disconnected and you’d link them again.`
          : 'Subscribe to connect your accounts again.'}
      </SettingsBody>
      {onSubscribe ? <Button label="Subscribe" onPress={onSubscribe} /> : null}
    </SettingsCard>
  )
}
