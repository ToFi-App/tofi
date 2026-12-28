import type { ReactNode } from 'react'
import { Switch, Text, View } from 'react-native'
import { colors, shadow } from '@/constants/theme'

/**
 * One section of a form in a sheet: a white card with the section's name over what it sets. Laid out in steps of 8: 16 in
 * from the card's edge and between cards, 8 from the name to its field and from the field to its choices.
 */
export function FormCard({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <View className="gap-2 bg-surface p-4" style={[shadow.sm, { borderRadius: 24, borderWidth: 1, borderColor: colors.border }]}>
      {label ? <Text className="font-sansSemi text-sm text-textPrimary">{label}</Text> : null}
      {children}
    </View>
  )
}

/** A yes or no in a FormCard. */
export function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (next: boolean) => void }) {
  return (
    <View className="min-h-[40px] flex-row items-center justify-between gap-4">
      <Text className="flex-1 font-sansMed text-base text-textPrimary" numberOfLines={2}>
        {label}
      </Text>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={label} />
    </View>
  )
}
