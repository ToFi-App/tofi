import { useState } from 'react'
import { Linking } from 'react-native'
import { useSubscription } from '@/hooks/useSubscription'
import { arePurchasesAvailable, showAppleSubscription } from '@/lib/subscription/purchases'
import { useSession } from '@/lib/supabase/auth'

const APPLE_SUBSCRIPTIONS_URL = 'https://apps.apple.com/account/subscriptions'

/** Opens Apple's own page for changing or cancelling, then picks up whatever changed there. */
export function useManageApplePlan() {
  const { refresh } = useSubscription()
  const userId = useSession().session?.user.id
  const [isOpening, setIsOpening] = useState(false)

  async function manage(): Promise<void> {
    setIsOpening(true)
    try {
      if (arePurchasesAvailable() && userId) {
        await showAppleSubscription(userId).catch(() => Linking.openURL(APPLE_SUBSCRIPTIONS_URL))
      } else {
        await Linking.openURL(APPLE_SUBSCRIPTIONS_URL)
      }
      await refresh()
    } catch {
      // The plan shown stays as it was; RevenueCat's own message to the backend will correct it.
    } finally {
      setIsOpening(false)
    }
  }

  return { manage, isOpening }
}
