import { useState } from 'react'
import { Text, TextInput, View, type TextInputProps } from 'react-native'
import { colors, fontFamily, fontSize } from '@/constants/theme'

interface TextFieldProps extends TextInputProps {
  label: string
  error?: string
  mono?: boolean
}

/** A labelled field: a soft grey fill with round ends, as choice chips have, and an edge only while it's typed in or wrong. */
export function TextField({ label, error, mono, ...inputProps }: TextFieldProps) {
  const [isFocused, setIsFocused] = useState(false)

  const borderColor = error ? colors.expense : isFocused ? colors.primary : colors.surfaceRaised

  return (
    <View className="gap-2">
      <Text className="font-sansSemi text-sm text-textPrimary">{label}</Text>
      <TextInput
        {...inputProps}
        onFocus={(event) => {
          setIsFocused(true)
          inputProps.onFocus?.(event)
        }}
        onBlur={(event) => {
          setIsFocused(false)
          inputProps.onBlur?.(event)
        }}
        textContentType="none"
        autoComplete="off"
        placeholderTextColor={colors.textSecondary}
        style={{
          height: 48,
          borderRadius: 24,
          borderWidth: 1,
          borderColor,
          backgroundColor: colors.surfaceRaised,
          paddingHorizontal: 16,
          fontSize: fontSize.base,
          color: colors.textPrimary,
          fontFamily: mono ? fontFamily.mono : fontFamily.sans,
        }}
      />
      {error ? <Text className="font-sans text-sm text-expense">{error}</Text> : null}
    </View>
  )
}
