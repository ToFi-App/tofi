import { Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, glassPane, paywallType } from '@/constants/theme'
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
    <View className="flex-row gap-2" accessibilityRole="radiogroup">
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
            className="flex-1 border-2"
            style={[
              // The border counts towards the 16 inside each edge.
              { borderRadius: glassPane.radius.inset, padding: 14 },
              isSelected
                ? { borderColor: colors.textPrimary, backgroundColor: colors.surface }
                : { borderColor: 'transparent', backgroundColor: colors.controlFill },
            ]}
          >
            {savings ? (
              // Over the tile's top edge: beside the name there's no room for both. The screen's one spot of brand colour.
              <View className="absolute -top-3 right-2 h-6 justify-center rounded-full bg-primary px-2">
                <Text className="text-textInverse" style={paywallType.caption}>Save {savings}%</Text>
              </View>
            ) : null}
            <View className="flex-row items-center gap-2">
              <Ionicons
                name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                size={24}
                color={isSelected ? colors.textPrimary : colors.textSecondary}
                style={{ lineHeight: 24 }}
              />
              <Text className="text-textPrimary" style={paywallType.title}>{NAMES[cycle]}</Text>
            </View>
            {/* However long the currency makes it, it never shrinks below the monthly breakdown under it. */}
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} className="mt-2 text-textPrimary" style={paywallType.price}>
              {offer.price}
            </Text>
            <View className="flex-row flex-wrap justify-between">
              <Text className="text-textPrimary" style={paywallType.caption}>{cycle === 'annual' ? 'a year' : 'a month'}</Text>
              {pricePerMonth ? <Text className="text-textPrimary" style={paywallType.caption}>{pricePerMonth} / mo</Text> : null}
            </View>
          </Pressable>
        )
      })}
    </View>
  )
}
