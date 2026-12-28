import { Pressable, Text } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { TABULAR } from '@/components/widgets/Widget'
import { colors, newTabsType } from '@/constants/theme'

interface SectionTitleProps {
  title: string
  /** What the section adds up to, before the arrow. */
  value?: string
  accessibilityLabel?: string
  onPress: () => void
}

/** A section's name on Home's sheet, at the head of its card, with the arrow to its page. */
export function SectionTitle({ title, value, accessibilityLabel, onPress }: SectionTitleProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      hitSlop={16}
      className="flex-row items-center gap-1.5 active:opacity-60"
      style={{ minHeight: 32 }}
    >
      <Text className="flex-1" style={[newTabsType.small, { color: colors.textPrimary }]} numberOfLines={1}>
        {title}
      </Text>
      {value ? (
        <Text className="font-sansSemi text-base text-textPrimary" style={TABULAR}>
          {value}
        </Text>
      ) : null}
      <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
    </Pressable>
  )
}
