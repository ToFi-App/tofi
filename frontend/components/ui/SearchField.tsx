import { TextInput, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { borderRadius, colors, fontFamily, fontSize } from '@/constants/theme'

/** A search box, with the system's own clear button while there's text in it. */
export function SearchField({
  value,
  onChangeText,
  placeholder,
}: {
  value: string
  onChangeText: (text: string) => void
  placeholder: string
}) {
  return (
    <View
      className="flex-row items-center gap-2 px-4"
      style={{ height: 48, borderRadius: borderRadius.sm, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border }}
    >
      <Ionicons name="search" size={18} color={colors.textSecondary} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        accessibilityLabel={placeholder}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        clearButtonMode="while-editing"
        style={{ flex: 1, minWidth: 0, fontSize: fontSize.base, fontFamily: fontFamily.sans, color: colors.textPrimary }}
      />
    </View>
  )
}
