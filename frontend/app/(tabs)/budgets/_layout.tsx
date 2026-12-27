import { Stack } from 'expo-router'
import { TabStack } from '@/components/layout/TabStack'

export default function BudgetsLayout() {
  return (
    <TabStack>
      <Stack.Screen name="index" options={{ headerShown: false }} />
    </TabStack>
  )
}
