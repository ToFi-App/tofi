import { useEffect } from 'react'
import { rememberSignIn } from '@/lib/auth/signedInBefore'
import { useSession } from '@/lib/supabase/auth'

/** Notes on this phone that someone has signed in, however they did, so the previews aren't shown again. */
export function useRememberSignIn(): void {
  const userId = useSession().session?.user.id
  useEffect(() => {
    if (userId) void rememberSignIn()
  }, [userId])
}
