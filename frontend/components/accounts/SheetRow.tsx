import type { ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { borderRadius, colors, shadow } from '@/constants/theme'

/** A row's logo or glyph well. */
export const MARK_SIZE = 36

/** The round well a glyph sits in when there is no logo. */
export function MarkWell({ children, tint = colors.surfaceRaised }: { children: ReactNode; tint?: string }) {
  return (
    <View style={{ width: MARK_SIZE, height: MARK_SIZE, borderRadius: MARK_SIZE / 2, backgroundColor: tint }} className="items-center justify-center">
      {children}
    </View>
  )
}

/**
 * One choice, on a card of its own — white, rounded, lightly shadowed, as Home's categories and the
 * investment accounts are laid out — so on the white sheet each reads as something to tap rather
 * than a line of text.
 */
export function SheetRow({
  onPress,
  accessibilityLabel,
  mark,
  title,
  subtitle,
  disabled = false,
  children,
}: {
  onPress: () => void
  accessibilityLabel: string
  mark: ReactNode
  title: string
  subtitle?: string
  /** Not available now; `subtitle` should say why, so the text stays at full strength. */
  disabled?: boolean
  /** Under the text, in line with it. */
  children?: ReactNode
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      style={[shadow.sm, { borderRadius: borderRadius.xl, backgroundColor: colors.surface }]}
      className="flex-row items-center gap-3 px-4 py-3"
    >
      <View style={{ opacity: disabled ? 0.4 : 1 }}>{mark}</View>
      <View className="flex-1 gap-0.5">
        <Text className="font-sansSemi text-base text-textPrimary">{title}</Text>
        {subtitle ? <Text className="font-sans text-sm text-textPrimary">{subtitle}</Text> : null}
        {children}
      </View>
      {disabled ? null : <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />}
    </Pressable>
  )
}
