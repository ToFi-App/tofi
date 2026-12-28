import type { ComponentProps } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { IconTile } from '@/components/widgets/IconTile'
import { TABULAR, Widget } from '@/components/widgets/Widget'
import { colors, newTabs, type NewTabsGradient } from '@/constants/theme'

export interface WidgetLink {
  icon: ComponentProps<typeof Ionicons>['name']
  gradient: NewTabsGradient
  label: string
  /** What it's set to, or adds up to. */
  value?: string
  /** For something that can't be undone. */
  isDanger?: boolean
  onPress: () => void
}

/** Ways to other pages, a line each, with a bright icon. */
export function LinksWidget({ links }: { links: WidgetLink[] }) {
  return (
    <Widget style={{ paddingVertical: 4, paddingRight: 0, paddingLeft: 0 }}>
      {links.map(({ icon, gradient, label, value, isDanger, onPress }, i) => (
        <Pressable key={label} onPress={onPress} accessibilityRole="button" className="flex-row items-center gap-3 pl-4 active:opacity-60">
          <IconTile icon={icon} gradient={gradient} />
          <View
            className="flex-1 flex-row items-center gap-2 pr-4"
            style={{ minHeight: 52, borderBottomWidth: i < links.length - 1 ? 1 : 0, borderColor: newTabs.rule }}
          >
            <Text className="flex-1 font-sansMed text-base" style={{ color: isDanger ? colors.expense : colors.textPrimary }}>
              {label}
            </Text>
            {value ? (
              <Text className="font-sans text-base text-textSecondary" style={TABULAR}>
                {value}
              </Text>
            ) : null}
            {isDanger ? null : <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />}
          </View>
        </Pressable>
      ))}
    </Widget>
  )
}
