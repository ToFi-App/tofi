import type { ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { AuroraBackdrop } from '@/components/subscription/AuroraBackdrop'
import { PlanBadge, type PlanBadgeKind } from '@/components/subscription/PlanBadge'
import { borderRadius, colors, shadow } from '@/constants/theme'

/** The gradient card every state of the plan is shown on, so having none looks as finished as having one. */
export function PlanCardFrame({ children }: { children: ReactNode }) {
  return (
    <View style={[shadow.sm, { borderRadius: borderRadius.xl, backgroundColor: colors.surface }]}>
      <View className="gap-5 overflow-hidden rounded-xl p-5">
        <AuroraBackdrop tone="card" />
        {children}
      </View>
    </View>
  )
}

interface PlanCardHeadProps {
  badge: PlanBadgeKind
  title: string
  detail?: string
  /** A small control on the title's line. */
  accessory?: ReactNode
}

/** The badge, the plan's name and, where there's something to say, one line about it. */
export function PlanCardHead({ badge, title, detail, accessory }: PlanCardHeadProps) {
  return (
    <View className="flex-row items-center gap-3">
      <PlanBadge kind={badge} />
      <View className="flex-1">
        {/* The control shares the name's line, so it centres on the name rather than on both lines. */}
        <View className="min-h-7 flex-row items-center justify-between gap-3">
          <Text className="shrink font-display text-lg text-textPrimary">{title}</Text>
          {accessory}
        </View>
        {detail ? <Text className="font-sansMed text-sm text-textPrimary">{detail}</Text> : null}
      </View>
    </View>
  )
}

/** The head's accessory: a plain glyph, small to look at but still a 44pt target. */
export function PlanCardIconButton({
  label,
  icon,
  onPress,
  disabled,
  children,
}: {
  label: string
  icon: 'settings-sharp' | 'close'
  onPress: () => void
  disabled?: boolean
  /** Shown instead of the icon, such as a spinner. */
  children?: ReactNode
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      className="h-7 w-7 items-end justify-center active:opacity-60"
    >
      {children ?? <Ionicons name={icon} size={20} color={colors.textPrimary} />}
    </Pressable>
  )
}

const BENEFITS = [
  { icon: 'wallet', label: 'Every account' },
  { icon: 'refresh', label: 'Always current' },
  { icon: 'checkmark-circle', label: 'Cancel anytime' },
] as const

/** What a plan gives, at a glance: the paywall's three points without their sentences. */
export function PlanBenefits() {
  return (
    <View className="flex-row gap-1">
      {BENEFITS.map(({ icon, label }) => (
        <View key={label} className="flex-1 items-center gap-2">
          <View className="h-10 w-10 items-center justify-center rounded-full bg-surface">
            <Ionicons name={icon} size={19} color={colors.primary} />
          </View>
          <Text className="text-center font-sansMed text-sm text-textPrimary">{label}</Text>
        </View>
      ))}
    </View>
  )
}
