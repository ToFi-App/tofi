import { Pressable, Text } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors } from '@/constants/theme'
import { haptics } from '@/lib/ui/haptics'

/**
 * The last row of a list that opens on its latest entries — a position's trades, an account's
 * transfers: "Show all …" in the brand teal with a chevron, under a hairline, that opens the rest in
 * place. One component, so every such list reads and taps the same. The caller hides it once
 * everything is showing.
 */
export function ShowAllRow({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        haptics.tap()
        onPress()
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="flex-row items-center justify-center gap-1 py-3"
      style={{ borderTopWidth: 1, borderColor: colors.primaryHairline }}
    >
      <Text className="font-sansSemi text-sm text-primary">{label}</Text>
      <Ionicons name="chevron-down" size={14} color={colors.primary} />
    </Pressable>
  )
}
