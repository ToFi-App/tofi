import type { ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'
import { colors, hexToRgba } from '@/constants/theme'

/** One of a few answers to pick between, filled like the fields it sits under and in `color` once picked. */
export function ChoiceChip({ label, selected, color = colors.primary, onPress }: { label: string; selected: boolean; color?: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      hitSlop={4}
      className="h-[32px] justify-center rounded-full px-3"
      style={{ backgroundColor: selected ? hexToRgba(color, 0.12) : colors.surfaceRaised }}
    >
      <Text className="font-sansMed text-sm" style={{ color: selected ? color : colors.textPrimary }}>
        {label}
      </Text>
    </Pressable>
  )
}

/** Chips in rows, wrapping as they need to. */
export function ChoiceChips({ children }: { children: ReactNode }) {
  return <View className="flex-row flex-wrap gap-2">{children}</View>
}
