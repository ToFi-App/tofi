import type { ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'
import { colors, fieldFill, hexToRgba, readableInk } from '@/constants/theme'

/**
 * One of a few answers to pick between, in the fields' pale teal and solid once picked. One that stands for something
 * with a `color` of its own, such as a group, takes that instead, with its name in whichever ink reads best: the colours
 * run to lime and yellow, which can't be read as words.
 */
export function ChoiceChip({ label, selected, color, onPress }: { label: string; selected: boolean; color?: string; onPress: () => void }) {
  const fill = color ?? colors.primary
  const ink = selected ? readableInk(fill) : color ? colors.textPrimary : colors.primary
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      hitSlop={4}
      className="h-[32px] justify-center rounded-full px-3"
      style={{ backgroundColor: selected ? fill : color ? hexToRgba(color, 0.16) : fieldFill }}
    >
      <Text className="font-sansMed text-sm" style={{ color: ink }}>
        {label}
      </Text>
    </Pressable>
  )
}

/** Chips in rows, wrapping as they need to. */
export function ChoiceChips({ children }: { children: ReactNode }) {
  return <View className="flex-row flex-wrap gap-2">{children}</View>
}
