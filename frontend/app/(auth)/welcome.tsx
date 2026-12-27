import { router } from 'expo-router'
import { Pressable, Text, View } from 'react-native'
import { Tour } from '@/components/tour/Tour'

function HeaderLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={12} accessibilityRole="button">
      <Text className="font-sansMed text-base text-primary">{label}</Text>
    </Pressable>
  )
}

/** What someone new to ToFi sees before signing in; every page has a way straight to sign-in. */
export default function WelcomeScreen() {
  const signIn = () => router.replace('/(auth)/login')

  return (
    <View className="flex-1 bg-background">
      <View className="flex-row items-center justify-between px-5 py-3">
        <HeaderLink label="Sign In" onPress={signIn} />
        <HeaderLink label="Skip" onPress={signIn} />
      </View>
      <Tour doneLabel="Get Started" onDone={signIn} />
    </View>
  )
}
