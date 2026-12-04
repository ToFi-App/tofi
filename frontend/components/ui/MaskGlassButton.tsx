import { Eye, EyeOff } from 'lucide-react-native'
import { GlassButton } from '@/components/ui/GlassButton'
import { useHeroInk } from '@/components/ui/HeroGlass'
import { useAmountsMasked } from '@/hooks/useAmountsMasked'
import { colors } from '@/constants/theme'

/**
 * The hide toggle as a header glass button, for a screen with no headline figure to put MaskToggle's
 * eye beside (the Calendar). Flips the same app-wide setting, so hiding amounts here hides them on
 * Home and Net Worth too. While amounts are hidden it's filled teal (GlassButton's `active`), so it's
 * plain the screen is in hidden mode.
 */
export function MaskGlassButton() {
  const ink = useHeroInk()
  const { isMasked, toggleMask } = useAmountsMasked()
  const Icon = isMasked ? EyeOff : Eye
  return (
    <GlassButton active={isMasked} onPress={toggleMask} accessibilityLabel={isMasked ? 'Show amounts' : 'Hide amounts'}>
      <Icon size={18} strokeWidth={2} color={isMasked ? colors.textInverse : ink} />
    </GlassButton>
  )
}
