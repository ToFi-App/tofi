import { router } from 'expo-router'
import { Tour } from '@/components/tour/Tour'

/** What someone new to ToFi sees before signing in; every page has a way straight to sign-in. */
export default function WelcomeScreen() {
  const signIn = () => router.replace('/(auth)/login')

  return (
    <Tour
      doneLabel="Get Started"
      onDone={signIn}
      exits={[
        { label: 'Sign In', onPress: signIn },
        { label: 'Skip', onPress: signIn },
      ]}
    />
  )
}
