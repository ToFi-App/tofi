import { ScrollView, Switch, View } from 'react-native'
import { colors } from '@/constants/theme'
import { SettingsBody, SettingsCard, SettingsTitle } from '@/components/settings/SettingsBlocks'
import { TabBarSpacer } from '@/components/navigation/FloatingTabs'
import { useCalendarShade } from '@/hooks/useCalendarShade'

/**
 * How the Calendar colors its days. The navigation bar names the screen, so the page opens on the
 * card itself. The line under the switch says what turning it on does, whichever way it's set.
 */
export default function CalendarSettingsScreen() {
  const [shade, setShade] = useCalendarShade()

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" className="flex-1" contentContainerClassName="gap-4 px-5 py-4">
      <SettingsCard>
        <View className="flex-row items-center justify-between gap-3">
          <SettingsTitle>Color days by net</SettingsTitle>
          <Switch
            value={shade === 'net'}
            onValueChange={(next) => setShade(next ? 'net' : 'category')}
            trackColor={{ true: colors.primary }}
            accessibilityLabel="Color days by net"
          />
        </View>
        <SettingsBody>Color days by amount of income / expense</SettingsBody>
      </SettingsCard>
      <TabBarSpacer />
    </ScrollView>
  )
}
