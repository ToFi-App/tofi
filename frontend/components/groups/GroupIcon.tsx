import { Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { hexToRgba } from '@/constants/theme'
import { CategoryIcon } from '@/components/categories/CategoryIcon'
import { isEmojiIcon } from '@/lib/groups/emoji'

/**
 * A group's badge: its colour as a tinted rounded square (rounded, not round, so a group never
 * reads as a category's circle in the same list) holding its emoji. The colour frames the emoji
 * rather than tinting it, as emoji carry their own colours. A group with no emoji shows the generic
 * group glyph in its colour; a category slug, should one be stored, still draws as that icon.
 */
export function GroupIcon({ color, icon, size = 40 }: { color: string; icon: string | null; size?: number }) {
  const glyph = Math.round(size * 0.45)
  return (
    <View
      className="items-center justify-center"
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.3), backgroundColor: hexToRgba(color, 0.18) }}
    >
      {isEmojiIcon(icon) ? (
        <Text style={{ fontSize: Math.round(size * 0.5), lineHeight: Math.round(size * 0.62) }} allowFontScaling={false}>{icon}</Text>
      ) : icon ? (
        <CategoryIcon icon={icon} size={glyph} color={color} />
      ) : (
        <Ionicons name="albums-outline" size={glyph} color={color} />
      )}
    </View>
  )
}
