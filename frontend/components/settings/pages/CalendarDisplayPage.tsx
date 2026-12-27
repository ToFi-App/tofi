import { Switch, View } from 'react-native'
import { colors } from '@/constants/theme'
import { SettingsBody, SettingsCard, SettingsTitle } from '@/components/settings/SettingsBlocks'
import { SettingsPage } from '@/components/settings/SettingsPage'
import { useCalendarShade } from '@/hooks/useCalendarShade'

/**
 * How the Calendar colors its days. The line under the switch says what turning it on does, whichever way it's set.
 */
export function CalendarDisplayPage() {
  const [shade, setShade] = useCalendarShade()

  return (
    <SettingsPage title="Calendar">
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
    </SettingsPage>
  )
}
