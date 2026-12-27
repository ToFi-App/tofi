import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { AppState, Keyboard, type AppStateStatus } from 'react-native'
import { authenticate } from '@/lib/appLock/authenticate'
import { isSystemPromptOpen } from '@/lib/appLock/systemPrompt'
import { initialLockState, nextLockState, type LockContext, type LockEvent, type LockState } from '@/lib/appLock/lockState'
import { hasStoredSession, supabaseAuth } from '@/lib/supabase/auth'
import { useAppLockEnabled } from '@/hooks/useAppLockEnabled'
import { useLockAvailability } from '@/hooks/useLockAvailability'
import { setAppSwitcherProtection } from '@/lib/appLock/appSwitcherProtection'

export interface AppLock {
  isLocked: boolean
  isObscured: boolean
  /** Raises the Face ID sheet again — the cover's Unlock button, after a cancel. */
  unlock: () => void
}

type Action = { event: LockEvent; ctx: LockContext }

function reducer(state: LockState, { event, ctx }: Action): LockState {
  return nextLockState(state, event, ctx)
}

/**
 * Whether anyone is signed in on this device, for the lock's purposes: a stored session counts even
 * before it refreshes (see hasStoredSession). Re-checked on every auth event, so signing out — which
 * clears the stored session before announcing SIGNED_OUT — reads as signed out.
 */
function useStoredSession(): { signedIn: boolean; isLoading: boolean } {
  const [state, setState] = useState({ signedIn: false, isLoading: true })

  useEffect(() => {
    let active = true
    const check = () => {
      void hasStoredSession().then((signedIn) => {
        if (active) setState({ signedIn, isLoading: false })
      })
    }
    check()
    const { data: listener } = supabaseAuth.auth.onAuthStateChange(() => check())
    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [])

  return state
}

/** The app's state right now. React Native has none until iOS reports the first one. */
function currentAppState(): AppStateStatus {
  return (AppState.currentState as AppStateStatus | null | undefined) ?? 'unknown'
}

/**
 * Connects the lock rules (lib/appLock/lockState) to the app: iOS app-state changes, the session,
 * and the setting. Mount it once — AppLockProvider does — so there is only ever one prompt.
 */
export function useAppLock(): AppLock {
  const [storedEnabled] = useAppLockEnabled()
  const availability = useLockAvailability()
  // With no passcode on the device there is nothing to unlock with, so the lock stands down rather
  // than flashing a cover that authenticate() would wave straight through. It comes back by itself
  // when a passcode is set again. Assumed available until the check returns, so a cold start still
  // opens locked.
  const enabled = storedEnabled && (availability.isLoading || availability.canLock)
  const { signedIn, isLoading } = useStoredSession()

  // MMKV reads synchronously, so the very first render is already locked when the setting is on.
  const [state, dispatch] = useReducer(reducer, enabled, initialLockState)
  const [appState, setAppState] = useState<AppStateStatus>(currentAppState)

  // The listener is subscribed once, so it reads the latest values through a ref.
  const ctxRef = useRef({ enabled, signedIn })
  ctxRef.current = { enabled, signedIn }

  const send = useCallback((event: LockEvent) => {
    dispatch({ event, ctx: { ...ctxRef.current, isPromptOpen: isSystemPromptOpen() } })
  }, [])

  // Counts trips to the background, so an unlock that resolves after a newer one can tell it is stale.
  const backgroundCount = useRef(0)

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      setAppState(next)
      if (next === 'background') {
        backgroundCount.current += 1
        // The keyboard is its own system window above every cover; put it away with the app.
        if (ctxRef.current.enabled && ctxRef.current.signedIn) Keyboard.dismiss()
      }
      if (next === 'active' || next === 'background' || next === 'inactive') {
        send({ type: 'appState', next })
      }
    })
    // The state was read at first render; a change between then and this subscription would
    // otherwise be missed, and with it the prompt that waits for 'active'.
    setAppState(currentAppState())
    return () => subscription.remove()
  }, [send])

  // Held until the session has loaded: a cold start is locked before anyone knows who is signed
  // in, and only a known signed-out state may drop that lock.
  useEffect(() => {
    if (!isLoading) send({ type: 'contextChanged' })
  }, [enabled, signedIn, isLoading, send])

  // The native blur backs up the cover in the app switcher. Until the session is known the cover
  // alone does the job: a cold start opens locked anyway.
  useEffect(() => {
    if (!isLoading) void setAppSwitcherProtection(enabled && signedIn)
  }, [enabled, signedIn, isLoading])

  const prompt = useCallback(async () => {
    const startedAt = backgroundCount.current
    const success = await authenticate('Unlock ToFi')
    // Unlocked for this visit only: if ToFi went to the background between the check passing and
    // now, that trip locked it again and queued a prompt, and this result must not undo either.
    if (success && backgroundCount.current === startedAt) send({ type: 'unlocked' })
  }, [send])

  // `enabled && signedIn` is checked here too, not left to contextChanged: both effects run in the
  // commit where the session finishes loading, before that dispatch has landed.
  const shouldPrompt = state.pendingPrompt && appState === 'active' && !isLoading && enabled && signedIn
  useEffect(() => {
    if (!shouldPrompt) return
    send({ type: 'promptStarted' })
    void prompt()
  }, [shouldPrompt, prompt, send])

  return {
    isLocked: state.isLocked,
    isObscured: state.isObscured,
    unlock: () => void prompt(),
  }
}
