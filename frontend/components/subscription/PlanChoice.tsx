import { Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { borderRadius, colors, glassPane, shadow } from '@/constants/theme'
import { perCycle, type PlanCycle, type PlanOffer } from '@/lib/subscription/purchases'
import { haptics } from '@/lib/ui/haptics'

const NAMES: Record<PlanCycle, string> = { monthly: 'Monthly', annual: 'Annual' }

interface PlanChoiceProps {
  offers: PlanOffer[]
  selected: PlanCycle
  onSelect: (cycle: PlanCycle) => void
  disabled?: boolean
}

/** Monthly or annual, side by side on the paywall's glass. What Apple charges is the largest price on each, as App Review requires. */
export function PlanChoice({ offers, selected, onSelect, disabled }: PlanChoiceProps) {
  return (
    <View className="flex-row gap-3 pt-1" accessibilityRole="radiogroup">
      {offers.map((offer) => {
        const { cycle, savings, pricePerMonth } = offer
        const isSelected = cycle === selected
        return (
          <Pressable
            key={cycle}
            onPress={() => {
              haptics.select()
              onSelect(cycle)
            }}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityState={{ checked: isSelected, disabled }}
            accessibilityLabel={[
              NAMES[cycle],
              perCycle(offer),
              pricePerMonth && `${pricePerMonth} a month`,
              savings && `Save ${savings}%`,
            ]
              .filter(Boolean)
              .join(', ')}
            className="flex-1 gap-1 border-2 p-3"
            style={[
              { borderRadius: borderRadius.lg },
              isSelected
                ? { borderColor: colors.primary, backgroundColor: colors.surface, ...shadow.card }
                : { borderColor: colors.primaryHairline, backgroundColor: glassPane.inset },
            ]}
          >
            {savings ? (
              // Over the tile's top edge: beside the name there's no room for both.
              <View className="absolute -top-3 right-3 rounded-full bg-primary px-2 py-0.5">
                <Text className="font-sansSemi text-xs text-textInverse">Save {savings}%</Text>
              </View>
            ) : null}
            <View className="flex-row items-center gap-1.5">
              <Ionicons
                name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                size={20}
                color={isSelected ? colors.primary : colors.textSecondary}
              />
              <Text className="font-sansSemi text-base text-textPrimary">{NAMES[cycle]}</Text>
            </View>
            {/* However long the currency makes it, it never shrinks below the monthly breakdown under it. */}
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} className="font-display text-lg text-textPrimary">
              {offer.price}
            </Text>
            <Text className="font-sans text-sm text-textPrimary">
              {pricePerMonth ? `a year (${pricePerMonth} / mo)` : cycle === 'annual' ? 'a year' : 'a month'}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}
