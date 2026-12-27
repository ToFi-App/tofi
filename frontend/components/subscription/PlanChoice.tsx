import { Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { borderRadius, colors, shadow } from '@/constants/theme'
import { perCycle, type PlanCycle, type PlanOffer } from '@/lib/subscription/purchases'
import { haptics } from '@/lib/ui/haptics'

const NAMES: Record<PlanCycle, string> = { monthly: 'Monthly', annual: 'Annual' }

interface PlanChoiceProps {
  offers: PlanOffer[]
  selected: PlanCycle
  onSelect: (cycle: PlanCycle) => void
  disabled?: boolean
}

/** Annual or monthly. What Apple charges is the largest price on each, as App Review requires. */
export function PlanChoice({ offers, selected, onSelect, disabled }: PlanChoiceProps) {
  return (
    <View className="gap-3" accessibilityRole="radiogroup">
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
            className="flex-row items-center gap-3 border-2 px-4 py-3"
            style={[
              { borderRadius: borderRadius.lg },
              isSelected
                ? { borderColor: colors.primary, backgroundColor: colors.surface, ...shadow.card }
                : { borderColor: colors.frostCardBorder, backgroundColor: colors.frostCard },
            ]}
          >
            <Ionicons
              name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
              size={24}
              color={isSelected ? colors.primary : colors.borderStrong}
            />
            <View className="flex-1 gap-0.5">
              <View className="flex-row items-center gap-2">
                <Text className="font-sansSemi text-md text-textPrimary">{NAMES[cycle]}</Text>
                {savings ? (
                  <View className="rounded-full bg-primary px-2 py-0.5">
                    <Text className="font-sansSemi text-xs text-textInverse">Save {savings}%</Text>
                  </View>
                ) : null}
              </View>
              <View className="flex-row items-baseline justify-between gap-3">
                <Text className="font-sansMed text-base text-textPrimary">{perCycle(offer)}</Text>
                {pricePerMonth ? <Text className="font-sans text-base text-textPrimary">{pricePerMonth} / mo</Text> : null}
              </View>
            </View>
          </Pressable>
        )
      })}
    </View>
  )
}
