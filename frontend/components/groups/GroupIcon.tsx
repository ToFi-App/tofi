import { View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { hexToRgba } from '@/constants/theme'
import { CategoryIcon } from '@/components/categories/CategoryIcon'
import { groupIonicon } from '@/lib/groups/icons'

/**
 * A group's badge: its colour as a tinted rounded square (rounded, not round, so a group never
 * reads as a category's circle in the same list) holding its icon. Groups pick from their own
 * Ionicon set (lib/groups/icons.ts); a category slug, should one be stored, still draws as that
 * category's icon, and a group with no icon shows the generic group glyph.
 */
export function GroupIcon({ color, icon, size = 40 }: { color: string; icon: string | null; size?: number }) {
  const glyph = Math.round(size * 0.45)
  const ionicon = groupIonicon(icon)
  return (
    <View
      className="items-center justify-center"
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.3), backgroundColor: hexToRgba(color, 0.18) }}
    >
      {ionicon ? (
        <Ionicons name={ionicon} size={glyph} color={color} />
      ) : icon && !icon.startsWith('ion:') ? (
        <CategoryIcon icon={icon} size={glyph} color={color} />
      ) : (
        <Ionicons name="albums-outline" size={glyph} color={color} />
      )}
    </View>
  )
}
