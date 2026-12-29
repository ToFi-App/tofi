import { WINTER_UI_FLAG } from '@/lib/featureFlags/flags'
import { useFeatureFlag } from '@/lib/featureFlags/useFeatureFlag'
import { isWinter } from '@/lib/seasonal/winter'
import { useSession } from '@/lib/supabase/auth'

/**
 * Whether the app is dressed for winter: snow falling, and snow on the hills under it. Only once signed in,
 * and only in season: left on, the flag still stops doing anything at the end of February.
 */
export function useWinterUi(): boolean {
  const enabled = useFeatureFlag(WINTER_UI_FLAG)
  const { session } = useSession()
  return enabled && session != null && isWinter(new Date())
}
