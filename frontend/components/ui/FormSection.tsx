import type { ReactNode } from 'react'
import { Switch, Text, View } from 'react-native'

/**
 * One section of a form in a sheet: its name over what it sets, on the sheet itself. Space tells sections apart rather
 * than boxes, in steps of 8: 24 between sections, 8 from the name to its field and from the field to its choices.
 */
export function FormSection({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      {label ? <Text className="font-sansSemi text-sm text-textPrimary">{label}</Text> : null}
      {children}
    </View>
  )
}

/** A yes or no in a form. */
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
