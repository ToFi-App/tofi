import { Stack } from 'expo-router'
import { PAGE_HEADER, TabStack } from '@/components/layout/TabStack'

/** The month's transactions, with the calendar pushed over them. */
export default function DetailsLayout() {
  return (
    <TabStack>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="calendar" options={{ ...PAGE_HEADER, title: 'Calendar' }} />
    </TabStack>
  )
}
