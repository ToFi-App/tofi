import { Redirect, Stack, usePathname } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useSession } from '@/lib/supabase/auth'
import { LoadingScreen } from '@/components/ui/LoadingScreen'
import { colors } from '@/constants/theme'

export default function AuthLayout() {
  const { session, isLoading } = useSession()
  // The tour's backdrop runs edge to edge, so that screen keeps clear of the bars itself.
  const isFullBleed = usePathname() === '/welcome'

  if (isLoading) return <LoadingScreen />
  if (session) return <Redirect href="/onboarding" />

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={isFullBleed ? [] : ['top', 'bottom']}>
      <Stack screenOptions={{ headerShown: false }} />
    </SafeAreaView>
  )
}
