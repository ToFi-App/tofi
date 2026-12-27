import type { AuthChangeEvent, Session } from '@supabase/supabase-js'

interface AuthEvents {
  onAuthStateChange(listener: (event: AuthChangeEvent, session: Session | null) => void): {
    data: { subscription: { unsubscribe: () => void } }
  }
}

/** The session as saved on the device, however old, or null if there is none worth having. */
export function parseStoredSession(stored: string | null): Session | null {
  if (!stored) return null
  try {
    const session = JSON.parse(stored) as Session | null
    return session?.refresh_token && session.user?.id ? session : null
  } catch {
    return null
  }
}

/**
 * Reports who is signed in, now and on every change, going by the session saved on the device.
 *
 * Supabase alone says "no session" when it has one but can't refresh it: an access token lasts about
 * an hour, so opening the app offline after that looked exactly like being signed out, and that sent
 * people to the login page. The saved session is what tells the two apart. It is erased by signing out
 * and when the server rejects it, and only then.
 *
 * So the first report comes straight from the device, without waiting on the network. The access token
 * in it may have expired: use it to know who this is, never to send a request.
 */
export function watchSession(
  auth: AuthEvents,
  readStored: () => Promise<Session | null>,
  listener: (session: Session | null) => void,
): () => void {
  // Counts events, so a slow read can't overrule something that happened since it began.
  let latest = 0

  async function reportStored(fallback?: Session | null) {
    const mine = ++latest
    let stored: Session | null
    try {
      stored = await readStored()
    } catch {
      // The Keychain can't be read before the phone's first unlock. Supabase's own answer follows.
      if (fallback === undefined) return
      stored = fallback
    }
    if (mine === latest) listener(stored)
  }

  void reportStored()
  const { data } = auth.onAuthStateChange((event, session) => {
    if (session || event === 'SIGNED_OUT') {
      latest += 1
      listener(session)
    } else {
      void reportStored(null)
    }
  })
  return () => {
    latest += 1
    data.subscription.unsubscribe()
  }
}
