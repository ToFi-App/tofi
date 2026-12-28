import type { ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'
import { colors, fieldFill } from '@/constants/theme'

/** One of a few answers to pick between, in the fields' pale teal and solid once picked. */
export function ChoiceChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      hitSlop={4}
      className="h-[32px] justify-center rounded-full px-3"
      style={{ backgroundColor: selected ? colors.primary : fieldFill }}
    >
      <Text className="font-sansMed text-sm" style={{ color: selected ? colors.textInverse : colors.primary }}>
        {label}
      </Text>
    </Pressable>
  )
}

/** Chips in rows, wrapping as they need to. */
export function ChoiceChips({ children }: { children: ReactNode }) {
  return <View className="flex-row flex-wrap gap-2">{children}</View>
}
