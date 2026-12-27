import { Stack } from 'expo-router'
import { PAGE_HEADER, TabStack } from '@/components/layout/TabStack'

/**
 * Home, and its category and chart pages. Pushed screens in this stack still sit under the tab
 * layout's feed and editor providers, and get the native swipe back.
 */
export default function HomeLayout() {
  return (
    <TabStack>
      <Stack.Screen name="charts" options={{ ...PAGE_HEADER, title: 'Charts' }} />
    </TabStack>
  )
}
