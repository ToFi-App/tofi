import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'
import { colors, fieldFill, fontFamily, fontSize } from '@/constants/theme'

interface SecretInputProps {
  value: string
  onChangeText: (value: string) => void
  error?: string
  placeholder?: string
}

// Default state: fully masked, monospaced dots. Reveal toggle shows plaintext only
// while focused, and re-masks on blur — see design.md's SecretInput spec.
export function SecretInput({ value, onChangeText, error, placeholder }: SecretInputProps) {
  const [isFocused, setIsFocused] = useState(false)
  const [isRevealed, setIsRevealed] = useState(false)

  const showPlaintext = isRevealed && isFocused
  const borderColor = error ? colors.expense : isFocused ? colors.primary : 'transparent'

  return (
    <View className="gap-2">
      <Text className="font-sansSemi text-sm text-textPrimary">Secret</Text>
      <View
        style={{ borderColor, backgroundColor: fieldFill }}
        className="h-[48px] flex-row items-center rounded-full border px-4"
      >
        <TextInput
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setIsFocused(true)}
          onBlur={() => {
            setIsFocused(false)
            setIsRevealed(false)
          }}
          secureTextEntry={!showPlaintext && value.length > 0}
          textContentType="none"
          autoComplete="off"
          placeholder={placeholder}
          placeholderTextColor={colors.textSecondary}
          autoCapitalize="none"
          autoCorrect={false}
          style={{
            flex: 1,
            fontFamily: fontFamily.mono,
            fontSize: fontSize.base,
            color: colors.textPrimary,
          }}
        />
        <Pressable
          onPress={() => setIsRevealed((prev) => !prev)}
          accessibilityRole="button"
          accessibilityLabel={showPlaintext ? 'Hide secret' : 'Show secret'}
          hitSlop={8}
        >
          <Ionicons
            name={showPlaintext ? 'eye-off' : 'eye'}
            size={20}
            color={colors.textSecondary}
          />
        </Pressable>
      </View>
      {error ? <Text className="font-sans text-sm text-expense">{error}</Text> : null}
    </View>
  )
}

// Shown once a credential has been saved: the real secret is never pre-filled.
export function SavedSecretPlaceholder({ onReplace }: { onReplace: () => void }) {
  return (
    <View className="gap-2">
      <Text className="font-sansSemi text-sm text-textPrimary">Secret</Text>
      <View className="h-[48px] flex-row items-center justify-between rounded-full px-4" style={{ backgroundColor: fieldFill }}>
        <Text className="font-mono text-base text-textMuted">••••••••••••••••••••••••••••</Text>
        <Pressable onPress={onReplace} hitSlop={8}>
          <Text className="font-sansMed text-sm text-primary">Replace</Text>
        </Pressable>
      </View>
    </View>
  )
}
