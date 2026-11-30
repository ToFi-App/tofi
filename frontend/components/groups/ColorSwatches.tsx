import { Pressable, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors } from '@/constants/theme'
import { GROUP_PALETTE } from '@/lib/groups/groups'
import { haptics } from '@/lib/ui/haptics'

const SWATCH = 32

/**
 * The row of group colours: on the New group sheet, and behind the group menu's "Change colour".
 * A colour outside the palette (a group made before violet left it) simply shows none selected.
 */
export function ColorSwatches({ value, onChange, disabled = false }: { value: string; onChange: (color: string) => void; disabled?: boolean }) {
  return (
    <View className="flex-row justify-between" accessibilityRole="radiogroup">
      {GROUP_PALETTE.map((swatch, index) => {
        const selected = swatch.toUpperCase() === value.toUpperCase()
        return (
          <Pressable
            key={swatch}
            onPress={() => {
              if (selected) return
              haptics.select()
              onChange(swatch)
            }}
            disabled={disabled}
            hitSlop={4}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled }}
            accessibilityLabel={`Colour ${index + 1} of ${GROUP_PALETTE.length}`}
            // A ring in the swatch's own colour around a white gap: reads as "this one" without a
            // second colour competing with the choice. The ring is always laid out (clear when
            // unselected), so picking one never shifts its neighbours.
            className="items-center justify-center rounded-full"
            style={{
              width: SWATCH + 6,
              height: SWATCH + 6,
              borderWidth: 2,
              borderColor: selected ? swatch : 'transparent',
              opacity: disabled ? 0.5 : 1,
            }}
          >
            <View className="items-center justify-center rounded-full" style={{ width: SWATCH - 2, height: SWATCH - 2, backgroundColor: swatch }}>
              {selected ? <Ionicons name="checkmark" size={16} color={colors.textInverse} /> : null}
            </View>
          </Pressable>
        )
      })}
    </View>
  )
}
