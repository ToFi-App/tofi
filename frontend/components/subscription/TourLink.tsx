import { Pressable, Text, type StyleProp, type TextStyle } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors } from '@/constants/theme'

/** The way into the tour beside an offer: a link, so the plan's button stays the only solid one. */
export function TourLink({ onPress, labelStyle }: { onPress: () => void; labelStyle?: StyleProp<TextStyle> }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={12}
      accessibilityRole="button"
      className="flex-row items-center gap-2 self-center active:opacity-60"
    >
      <Ionicons name="play-circle" size={24} color={colors.primary} style={{ lineHeight: 24 }} />
      <Text className="font-sansSemi text-base text-primary" style={labelStyle}>Take the Tour</Text>
    </Pressable>
  )
}
