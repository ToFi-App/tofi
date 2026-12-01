import type { ComponentProps } from 'react'
import { Pressable, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, hexToRgba } from '@/constants/theme'
import { GROUP_ICONS } from '@/lib/groups/icons'
import { haptics } from '@/lib/ui/haptics'

const PER_ROW = 6
const TILE = 44

/**
 * The group icons as a grid, tinted in the group's colour so each choice previews as it will look:
 * on the New group sheet, and with the colours behind the group menu's "Colour & icon". The first
 * tile is no icon at all, the generic group symbol every group had before icons could be chosen.
 */
export function GroupIconPicker({ value, color, onChange, disabled = false }: { value: string | null; color: string; onChange: (icon: string | null) => void; disabled?: boolean }) {
  const options: { value: string | null; name: ComponentProps<typeof Ionicons>['name']; label: string }[] = [
    { value: null, name: 'albums-outline', label: 'No icon' },
    ...GROUP_ICONS,
  ]
  return (
    <View className="flex-row flex-wrap" style={{ rowGap: 10 }} accessibilityRole="radiogroup">
      {options.map((option) => {
        const selected = option.value === value
        return (
          <View key={option.value ?? 'none'} style={{ width: `${100 / PER_ROW}%`, alignItems: 'center' }}>
            <Pressable
              onPress={() => {
                if (selected) return
                haptics.select()
                onChange(option.value)
              }}
              disabled={disabled}
              hitSlop={3}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ selected, disabled }}
              className="items-center justify-center"
              style={{
                width: TILE,
                height: TILE,
                borderRadius: Math.round(TILE * 0.3),
                backgroundColor: hexToRgba(color, selected ? 0.24 : 0.1),
                borderWidth: 2,
                borderColor: selected ? color : 'transparent',
                opacity: disabled ? 0.5 : 1,
              }}
            >
              <Ionicons name={option.name} size={20} color={option.value === null && !selected ? colors.textMuted : color} />
            </Pressable>
          </View>
        )
      })}
    </View>
  )
}
