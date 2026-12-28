import type { ReactElement, ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { SettingsCard } from '@/components/settings/SettingsBlocks'
import { PlanBadge, type PlanBadgeKind } from '@/components/subscription/PlanBadge'
import { usePageTint } from '@/components/widgets/PageTint'
import { colors, newTabsType } from '@/constants/theme'

/** The card every state of the plan is shown on: a Settings card, so it sits with the ones around it. */
export function PlanCardFrame({ children }: { children: ReactNode }) {
  return (
    <SettingsCard>
      <View className="gap-4">{children}</View>
    </SettingsCard>
  )
}

interface PlanCardHeadProps {
  /** Its own artwork, or something to stand in its place. */
  badge: PlanBadgeKind | ReactElement
  title: string
  /** Read out instead of the title, where the title leans on the badge. */
  titleLabel?: string
  detail?: string
  /** A small control on the title's line. */
  accessory?: ReactNode
}

/** The badge, the plan's name and, where there's something to say, one line about it. */
export function PlanCardHead({ badge, title, titleLabel, detail, accessory }: PlanCardHeadProps) {
  const isNew = usePageTint() != null
  return (
    <View className="flex-row items-center gap-3">
      {typeof badge === 'string' ? <PlanBadge kind={badge} /> : badge}
      <View className="flex-1">
        {/* The control shares the name's line, so it centres on the name rather than on both lines. */}
        <View className="min-h-7 flex-row items-center justify-between gap-3">
          <Text
            className={isNew ? 'shrink' : 'shrink font-display text-lg text-textPrimary'}
            style={isNew ? [newTabsType.small, { color: colors.textPrimary }] : undefined}
            accessibilityLabel={titleLabel}
          >
            {title}
          </Text>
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
