import { Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors } from '@/constants/theme'
import { perCycle, type PlanCycle, type PlanOffer } from '@/lib/subscription/purchases'
import { haptics } from '@/lib/ui/haptics'

const NAMES: Record<PlanCycle, string> = { monthly: 'Monthly', annual: 'Annual' }

interface PlanChoiceProps {
  offers: PlanOffer[]
  selected: PlanCycle
  onSelect: (cycle: PlanCycle) => void
  disabled?: boolean
}

/** Monthly or annual. What Apple charges is the largest price on each, as App Review requires. */
export function PlanChoice({ offers, selected, onSelect, disabled }: PlanChoiceProps) {
  return (
    <View className="gap-3" accessibilityRole="radiogroup">
      {offers.map((offer) => {
        const { cycle, savings, pricePerMonth } = offer
        const isSelected = cycle === selected
        const details = [pricePerMonth && `${pricePerMonth} a month`, savings && `Save ${savings}%`].filter(Boolean).join(' · ')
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
            accessibilityLabel={[NAMES[cycle], perCycle(offer), details].filter(Boolean).join(', ')}
            className={`flex-row items-center gap-3 rounded-lg border-2 bg-surface px-4 py-3 ${isSelected ? 'border-primary' : 'border-border'}`}
          >
            <Ionicons
              name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
              size={22}
              color={isSelected ? colors.primary : colors.borderStrong}
            />
            <Text className="flex-1 font-sansSemi text-base text-textPrimary">{NAMES[cycle]}</Text>
            <View className="items-end">
              <Text className="font-sansSemi text-base text-textPrimary">{perCycle(offer)}</Text>
              {details ? <Text className="font-sans text-sm text-textPrimary">{details}</Text> : null}
            </View>
          </Pressable>
        )
      })}
    </View>
  )
}
