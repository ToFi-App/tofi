import type { ComponentProps } from 'react'
import { View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, hexToRgba } from '@/constants/theme'

const SIZE = 32

/** A row's glyph on a rounded square washed in its colour: teal for every row, red for what can't be undone. */
export function IconTile({ icon, isDanger = false }: { icon: ComponentProps<typeof Ionicons>['name']; isDanger?: boolean }) {
  return (
    <View
      className="items-center justify-center"
      style={{ width: SIZE, height: SIZE, borderRadius: SIZE * 0.28, backgroundColor: isDanger ? hexToRgba(colors.expense, 0.1) : colors.primaryMuted }}
    >
      <Ionicons name={icon} size={18} color={isDanger ? colors.expense : colors.primary} />
    </View>
  )
}
