import type { ComponentProps } from 'react'
import { View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { hexToRgba } from '@/constants/theme'

/**
 * A glyph in its own colour on a round wash of that colour: the mark for a kind of money — the
 * Overview / Investments switcher's rows, the Overview's Cash / Investments / Credit groups — so the
 * same kind reads the same wherever it appears.
 */
export function TintedIcon({
  name,
  color,
  size = 36,
  background,
}: {
  name: ComponentProps<typeof Ionicons>['name']
  color: string
  /** The circle's diameter; the glyph scales with it. */
  size?: number
  /** In place of the wash: on a surface already tinted in `color`, a wash of it would vanish. */
  background?: string
}) {
  return (
    <View
      className="items-center justify-center rounded-full"
      style={{ width: size, height: size, backgroundColor: background ?? hexToRgba(color, 0.1) }}
    >
      <Ionicons name={name} size={Math.round(size * 0.47)} color={color} />
    </View>
  )
}
