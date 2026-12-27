import { Stack } from 'expo-router'
import { PAGE_HEADER, TabStack } from '@/components/layout/TabStack'

/** The accounts, with Investments and each holding's page pushed over them. */
export default function AccountsLayout() {
  return (
    <TabStack>
      <Stack.Screen name="investments" options={{ ...PAGE_HEADER, title: 'Investments' }} />
      <Stack.Screen name="holding" options={PAGE_HEADER} />
    </TabStack>
  )
}
