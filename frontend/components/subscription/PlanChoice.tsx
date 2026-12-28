import { Pressable, Text, useWindowDimensions, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { FitText } from '@/components/ui/FitText'
import { borderRadius, colors, paywallType, shadow } from '@/constants/theme'
import { perCycle, type PlanCycle, type PlanOffer } from '@/lib/subscription/purchases'
import { haptics } from '@/lib/ui/haptics'

const NAMES: Record<PlanCycle, string> = { monthly: 'Monthly', annual: 'Annual' }

/** The page's sides and the glass's, outside the tiles. */
const AROUND = (16 + 16) * 2
const GAP = 8
/** A tile's sides, its border counted in. */
const TILE_SIDES = 16 * 2

interface PlanChoiceProps {
  offers: PlanOffer[]
  selected: PlanCycle
  onSelect: (cycle: PlanCycle) => void
  disabled?: boolean
}

/** Monthly or annual, side by side on the paywall's glass. What Apple charges is the largest price on each, as App Review requires. */
export function PlanChoice({ offers, selected, onSelect, disabled }: PlanChoiceProps) {
  const { width } = useWindowDimensions()
  const priceRoom = (width - AROUND - GAP * (offers.length - 1)) / offers.length - TILE_SIDES
  return (
    <View className="flex-row" style={{ gap: GAP }} accessibilityRole="radiogroup">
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
              { borderRadius: borderRadius.lg, padding: 14 },
              isSelected
                ? { borderColor: colors.primary, backgroundColor: colors.surface, ...shadow.card }
                : { borderColor: colors.primaryHairline, backgroundColor: colors.frostCard },
            ]}
          >
            {savings ? (
              // Over the tile's top edge: beside the name there's no room for both.
              <View className="absolute -top-3 right-2 h-6 justify-center rounded-full bg-primary px-2">
                <Text className="font-sansSemi text-xs text-textInverse">Save {savings}%</Text>
              </View>
            ) : null}
            <View className="flex-row items-center gap-2">
              <Ionicons
                name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                size={24}
                color={isSelected ? colors.primary : colors.textSecondary}
                style={{ lineHeight: 24 }}
              />
              <Text className="font-sansSemi text-base leading-[24px] text-textPrimary">{NAMES[cycle]}</Text>
            </View>
            <FitText text={offer.price} type={paywallType.price} room={priceRoom} className="mt-2 text-textPrimary" />
            <View className="flex-row flex-wrap justify-between">
              <Text className="font-sans text-sm leading-[16px] text-textPrimary">{cycle === 'annual' ? 'a year' : 'a month'}</Text>
              {pricePerMonth ? <Text className="font-sans text-sm leading-[16px] text-textPrimary">{pricePerMonth} / mo</Text> : null}
            </View>
          </Pressable>
        )
      })}
    </View>
  )
}
