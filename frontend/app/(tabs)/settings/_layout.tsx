import { Stack } from 'expo-router'
import { PAGE_HEADER, TabStack } from '@/components/layout/TabStack'

/** Settings and its pages, with the category editor pushed over them. */
export default function SettingsLayout() {
  return (
    <TabStack>
      <Stack.Screen name="category-form" options={{ ...PAGE_HEADER, title: 'Category' }} />
    </TabStack>
  )
}
