import type { AuthChangeEvent, Session, SupabaseClient } from '@supabase/supabase-js'

type Listener = (event: AuthChangeEvent, session: Session | null) => void

const DEMO_SESSION = {
  access_token: 'demo',
  refresh_token: 'demo',
  token_type: 'bearer',
  expires_in: 3600,
  user: {
    id: 'demo-user',
    email: 'alex@example.com',
    aud: 'authenticated',
    created_at: '2024-06-01T00:00:00Z',
    app_metadata: {},
    user_metadata: {},
  },
} as Session

/**
 * Supabase auth with nobody to ask: signed in from the start, and either sign-in button signs in
 * again after a sign-out. It holds only what the app calls, and never touches the Keychain, so a
 * real session on the same phone is still there when demo mode ends.
 */
export function createDemoAuth(): SupabaseClient {
  let session: Session | null = DEMO_SESSION
  const listeners = new Set<Listener>()
  const change = (event: AuthChangeEvent, next: Session | null) => {
    session = next
    for (const listener of listeners) listener(event, next)
  }

  const auth = {
    getSession: async () => ({ data: { session }, error: null }),
    onAuthStateChange: (listener: Listener) => {
      listeners.add(listener)
      // Supabase reports the restored session as every listener's first event, a tick later.
      void Promise.resolve().then(() => {
        if (listeners.has(listener)) listener('INITIAL_SESSION', session)
      })
      return { data: { subscription: { unsubscribe: () => void listeners.delete(listener) } } }
    },
    signInWithIdToken: async () => {
      change('SIGNED_IN', DEMO_SESSION)
      return { data: { session: DEMO_SESSION, user: DEMO_SESSION.user }, error: null }
    },
    signOut: async () => {
      change('SIGNED_OUT', null)
      return { error: null }
    },
  }
  return { auth } as unknown as SupabaseClient
}
