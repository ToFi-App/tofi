import { Pressable } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors } from '@/constants/theme'

/** A round minus or plus beside a budget's amount. */
export function StepButton({
  icon,
  label,
  onPress,
  disabled = false,
  outlined = false,
}: {
  icon: 'add' | 'remove'
  label: string
  onPress: () => void
  disabled?: boolean
  /** With a rim, for a white page rather than a tinted panel. */
  outlined?: boolean
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      className="h-11 w-11 items-center justify-center rounded-full"
      style={{ backgroundColor: colors.surface, borderWidth: outlined ? 1 : 0, borderColor: colors.borderStrong, opacity: disabled ? 0.4 : 1 }}
    >
      <Ionicons name={icon} size={22} color={colors.textPrimary} />
    </Pressable>
  )
}
