import { Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, pageBackdrop } from '@/constants/theme'

/** A small frosted pill with a chevron, leading off the sheet to another page — the cards' material. */
export function PillButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={6}>
      {({ pressed }) => (
        <View
          className="flex-row items-center gap-0.5 rounded-full pl-3 pr-2"
          style={{
            height: 30,
            // The cards' material: frosted on the tinted sheet, solid white with a grey rim on a white one.
            backgroundColor: pageBackdrop.frostedCards ? colors.frostCard : colors.surface,
            borderWidth: 1,
            borderColor: pageBackdrop.frostedCards ? colors.frostCardBorder : colors.borderCard,
            opacity: pressed ? 0.7 : 1,
          }}
        >
          <Text className="font-sansMed text-sm text-textPrimary">{label}</Text>
          <Ionicons name="chevron-forward" size={14} color={colors.textPrimary} />
        </View>
      )}
    </Pressable>
  )
}
