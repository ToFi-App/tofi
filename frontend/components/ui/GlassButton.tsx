import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { HeroGlass } from './HeroGlass'
import { haptics } from '@/lib/ui/haptics'
import { colors } from '@/constants/theme'

/** Matches the month pill between Home's two header buttons, so the row reads as one set. */
export const GLASS_BUTTON_SIZE = 40

/**
 * A round glass button for Home's mint top section: a deep-teal glyph on Liquid Glass (HeroGlass,
 * with its stand-in before iOS 26). Home's header puts its account filter and write button in these,
 * either side of the month.
 *
 * `active` is for a toggle that is on: the glass gives way to a solid brand-teal disc, so the state
 * reads at a glance. The caller draws its glyph in textInverse to match.
 */
export function GlassButton({
  onPress,
  accessibilityLabel,
  children,
  active = false,
  disabled = false,
}: {
  onPress: () => void
  accessibilityLabel: string
  children: ReactNode
  active?: boolean
  disabled?: boolean
}) {
  return (
    <Pressable
      onPress={() => {
        haptics.tap()
        onPress()
      }}
      disabled={disabled}
      hitSlop={4} accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={active || disabled ? { selected: active, disabled } : undefined}>
      {({ pressed }) => {
        const style = {
          width: GLASS_BUTTON_SIZE,
          height: GLASS_BUTTON_SIZE,
          borderRadius: GLASS_BUTTON_SIZE / 2,
          alignItems: 'center' as const,
          justifyContent: 'center' as const,
          opacity: pressed ? 0.7 : 1,
        }
        return active ? (
          <View style={[style, { backgroundColor: colors.primary }]}>{children}</View>
        ) : (
          <HeroGlass interactive style={style}>
            {children}
          </HeroGlass>
        )
      }}
    </Pressable>
  )
}
