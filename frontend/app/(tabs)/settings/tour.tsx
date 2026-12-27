import { router } from 'expo-router'
import { View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { TabBarSpacer } from '@/components/navigation/FloatingTabs'
import { Tour } from '@/components/tour/Tour'

/** The same tour new users see before signing in. */
export default function SettingsTourScreen() {
  return (
    <SafeAreaView style={{ flex: 1 }} edges={['bottom']}>
      <View className="flex-1">
        <Tour doneLabel="Done" onDone={() => router.back()} />
      </View>
      <TabBarSpacer />
    </SafeAreaView>
  )
}
