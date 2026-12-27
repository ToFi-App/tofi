import { router } from 'expo-router'
import { Tour } from '@/components/tour/Tour'

/** The same tour new users see before signing in, from Settings. Outside the tabs, so it fills the screen. */
export default function TourScreen() {
  const close = () => (router.canGoBack() ? router.back() : router.replace('/settings'))
  return <Tour doneLabel="Done" onDone={close} exits={[{ label: 'Close', onPress: close }]} />
}
