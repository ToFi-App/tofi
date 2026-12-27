import { Pressable, Text } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors } from '@/constants/theme'

/** The way into the tour beside an offer: a link, so the plan's button stays the only solid one. */
export function TourLink({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={12}
      accessibilityRole="button"
      className="flex-row items-center gap-1.5 self-center py-1 active:opacity-60"
    >
      <Ionicons name="play-circle" size={22} color={colors.primary} />
      <Text className="font-sansSemi text-base text-primary">Take the Tour</Text>
    </Pressable>
  )
}
