import { Pressable, Text, type StyleProp, type TextStyle } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors } from '@/constants/theme'

interface TourLinkProps {
  onPress: () => void
  /** Black, where the screen keeps its colour for something else. */
  tone?: 'brand' | 'ink'
  labelStyle?: StyleProp<TextStyle>
}

/** The way into the tour beside an offer: a link, so the plan's button stays the only solid one. */
export function TourLink({ onPress, tone = 'brand', labelStyle }: TourLinkProps) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={12}
      accessibilityRole="button"
      className="flex-row items-center gap-2 self-center active:opacity-60"
    >
      <Ionicons name="play-circle" size={24} color={tone === 'ink' ? colors.textPrimary : colors.primary} style={{ lineHeight: 24 }} />
      <Text className={`font-sansSemi text-base ${tone === 'ink' ? 'text-textPrimary' : 'text-primary'}`} style={labelStyle}>Take the Tour</Text>
    </Pressable>
  )
}
