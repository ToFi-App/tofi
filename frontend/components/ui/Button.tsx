import { ActivityIndicator, Pressable, Text, type StyleProp, type TextStyle } from 'react-native'
import { colors } from '@/constants/theme'
import { haptics } from '@/lib/ui/haptics'

interface ButtonProps {
  label: string
  onPress: () => void
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'ink'
  disabled?: boolean
  loading?: boolean
  /** 'large' is a 56pt capsule, for the one action a whole screen leads to. */
  size?: 'regular' | 'large'
  /** The label's type, on a screen with its own type scale. */
  labelStyle?: StyleProp<TextStyle>
}

export function Button({ label, onPress, variant = 'primary', disabled, loading, size = 'regular', labelStyle }: ButtonProps) {
  const isDisabled = disabled || loading

  // Secondary is iOS's neutral fill: a grey outline vanished on the app's white cards, and a teal
  // tint competed with the primary and danger buttons it sits beside.
  const containerClass = {
    primary: 'bg-primary',
    secondary: 'bg-controlFill',
    ghost: 'bg-transparent',
    danger: 'bg-expense',
    ink: 'bg-textPrimary',
  }[variant]

  const textClass = {
    primary: 'text-textInverse',
    secondary: 'text-textPrimary',
    ghost: 'text-primary',
    danger: 'text-textInverse',
    ink: 'text-textInverse',
  }[variant]

  return (
    <Pressable
      onPress={() => {
        haptics.tap()
        onPress()
      }}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      className={`${size === 'large' ? 'h-[56px] rounded-full' : 'h-[52px] rounded-lg'} flex-row items-center justify-center px-5 active:opacity-80 ${containerClass} ${
        isDisabled ? 'opacity-40' : ''
      }`}
    >
      {loading ? (
        <ActivityIndicator
          color={variant === 'primary' || variant === 'danger' || variant === 'ink' ? colors.textInverse : colors.primary}
        />
      ) : (
        <Text className={`font-sansSemi text-base ${textClass}`} style={labelStyle}>{label}</Text>
      )}
    </Pressable>
  )
}
