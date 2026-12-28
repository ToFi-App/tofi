import type { ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { TABULAR } from '@/components/widgets/Widget'
import { colors, newTabsType } from '@/constants/theme'

interface SectionTitleProps {
  title: string
  /** What the section adds up to, before the arrow. */
  value?: string
  accessibilityLabel?: string
  onPress: () => void
  /** A control of its own at the end of the line; the arrow then follows the title. */
  trailing?: ReactNode
}

/** A section's name on Home's sheet, with the arrow to its page. */
export function SectionTitle({ title, value, accessibilityLabel, onPress, trailing }: SectionTitleProps) {
  return (
    <View className="flex-row items-center">
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        hitSlop={10}
        className={`flex-row items-center gap-1.5 active:opacity-60 ${trailing ? '' : 'flex-1'}`}
        style={{ minHeight: 32 }}
      >
        <Text className={trailing ? '' : 'flex-1'} style={[newTabsType.small, { color: colors.textPrimary }]} numberOfLines={1}>
          {title}
        </Text>
        {value ? (
          <Text className="font-sansSemi text-base text-textPrimary" style={TABULAR}>
            {value}
          </Text>
        ) : null}
        <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
      </Pressable>
      {trailing ? <View className="ml-auto">{trailing}</View> : null}
    </View>
  )
}
